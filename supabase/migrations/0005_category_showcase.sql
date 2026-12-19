-- Vitrine pública: quem concorre em cada categoria, para a página "Categorias".
-- Não expõe votos, apuração nem vencedores.
create function public.category_nominees(p_category_id uuid)
returns table (
  id uuid, name text, description text, image_media_id uuid,
  kind text, context text, happened_on date
)
language sql stable security definer set search_path = '' as $$
  select n.id, n.name, n.description, n.image_media_id, p.kind, p.context, p.happened_on
  from public.nominees n
  join public.categories c on c.id = n.category_id
  join public.events e on e.id = c.event_id
  left join public.phrases p on p.id = n.phrase_id
  where c.id = p_category_id
    and c.is_active
    and (e.status <> 'draft' or e.id = (select active_event_id from public.app_settings))
  order by n.display_order, n.name;
$$;

revoke execute on function public.category_nominees(uuid) from public;
grant execute on function public.category_nominees(uuid) to anon, authenticated;
