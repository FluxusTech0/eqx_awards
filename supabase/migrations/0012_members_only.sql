-- Hall da Fama, Mural e Estatísticas: só para quem entrou com o código de acesso, ou o admin.
create function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.current_participant() is not null or public.is_admin();
$$;

revoke execute on function public.is_member() from public;
grant execute on function public.is_member() to anon, authenticated;

drop policy read_revealed on public.category_results;
create policy read_revealed on public.category_results for select
  using ((revealed_at is not null and public.is_member()) or public.is_admin());

drop policy read_public_history on public.nominees;
create policy read_public_history on public.nominees for select
  using (
    public.is_member() and (
      exists (
        select 1 from public.categories c join public.events e on e.id = c.event_id
        where c.id = category_id and e.status = 'archived'
      )
      or exists (
        select 1 from public.category_results r
        where r.nominee_id = nominees.id and r.revealed_at is not null
      )
    )
  );

create or replace function public.hall_results()
returns table (category_id uuid, nominee_id uuid, name text, description text, votes_count bigint)
language sql stable security definer set search_path = '' as $$
  select n.category_id, n.id, n.name, n.description, count(v.id) + coalesce(n.imported_votes, 0)
  from public.categories c
  join public.events e on e.id = c.event_id
  join public.nominees n on n.category_id = c.id
  left join public.votes v on v.nominee_id = n.id
  -- "exists": com co-vencedores há mais de um resultado, e um join contaria em dobro
  where public.is_member()
    and exists (
      select 1 from public.category_results r where r.category_id = c.id and r.revealed_at is not null
    )
    and c.is_active
    and e.status not in ('draft', 'voting_open')
  group by n.category_id, n.id
  order by n.display_order, n.name;
$$;

create or replace function public.phrase_archive()
returns table (id uuid, text text, author_name text, year int)
language sql stable security definer set search_path = '' as $$
  select p.id, p.text, coalesce(a.display_name, p.author_name), p.year
  from public.phrases p
  left join public.participants a on a.id = p.author_participant_id
  where public.is_member()
    and p.kind = 'phrase'
    and p.status = 'available'
    and exists (select 1 from public.events e where e.year = p.year and e.status = 'archived')
  order by p.year desc, 3, p.text;
$$;

revoke execute on function public.hall_results(), public.phrase_archive() from anon;
