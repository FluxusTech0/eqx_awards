-- Edições antigas, votadas fora do site: guarda só o total de cada indicado,
-- sem inventar votos em nome de ninguém.
alter table public.nominees add column imported_votes int check (imported_votes >= 0);

create or replace function public.hall_results()
returns table (category_id uuid, nominee_id uuid, name text, description text, votes_count bigint)
language sql stable security definer set search_path = '' as $$
  select n.category_id, n.id, n.name, n.description, count(v.id) + coalesce(n.imported_votes, 0)
  from public.categories c
  join public.events e on e.id = c.event_id
  join public.nominees n on n.category_id = c.id
  left join public.votes v on v.nominee_id = n.id
  -- "exists": com co-vencedores há mais de um resultado, e um join contaria em dobro
  where exists (
      select 1 from public.category_results r where r.category_id = c.id and r.revealed_at is not null
    )
    and c.is_active
    and e.status not in ('draft', 'voting_open')
  group by n.category_id, n.id
  order by n.display_order, n.name;
$$;

create or replace function public.get_tally(p_event_id uuid)
returns table (category_id uuid, nominee_id uuid, votes_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'NOT_ALLOWED';
  end if;

  if not exists (
    select 1 from public.events e
    where e.id = p_event_id and e.status in ('voting_closed', 'ceremony', 'archived')
  ) then
    raise exception 'VOTING_NOT_CLOSED';
  end if;

  return query
    select n.category_id, n.id, count(v.id) + coalesce(n.imported_votes, 0)
    from public.nominees n
    join public.categories c on c.id = n.category_id
    left join public.votes v on v.nominee_id = n.id
    where c.event_id = p_event_id
    group by n.category_id, n.id;
end;
$$;
