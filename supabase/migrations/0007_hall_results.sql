-- Gráfico do Hall da Fama: contagem de votos apenas das categorias já reveladas.
-- Só totais por indicado; quem votou em quem continua secreto.
create function public.hall_results()
returns table (category_id uuid, nominee_id uuid, name text, description text, votes_count bigint)
language sql stable security definer set search_path = '' as $$
  select n.category_id, n.id, n.name, n.description, count(v.id)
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

revoke execute on function public.hall_results() from public;
grant execute on function public.hall_results() to anon, authenticated;
