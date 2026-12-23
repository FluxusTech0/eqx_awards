-- Mural de Frases: a biblioteca continua só do admin; o público lê apenas
-- as frases de anos cuja edição já foi arquivada.
create function public.phrase_archive()
returns table (id uuid, text text, author_name text, year int)
language sql stable security definer set search_path = '' as $$
  select p.id, p.text, coalesce(a.display_name, p.author_name), p.year
  from public.phrases p
  left join public.participants a on a.id = p.author_participant_id
  where p.kind = 'phrase'
    and p.status = 'available'
    and exists (select 1 from public.events e where e.year = p.year and e.status = 'archived')
  order by p.year desc, 3, p.text;
$$;

revoke execute on function public.phrase_archive() from public;
grant execute on function public.phrase_archive() to anon, authenticated;
