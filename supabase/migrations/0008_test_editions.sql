-- Edição de teste: marcada pelo administrador, pode ser excluída com tudo o que é dela.
alter table public.events add column is_test boolean not null default false;

create function public.delete_test_event(p_event_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  -- só o que está marcado como teste: edições de verdade continuam protegidas
  if not exists (select 1 from public.events where id = p_event_id and is_test) then
    raise exception 'NOT_TEST_EVENT';
  end if;

  -- as travas impedem mexer em edição que já abriu votação (tudo volta se algo falhar)
  alter table public.categories disable trigger categories_guard;
  alter table public.nominees disable trigger nominees_guard;

  delete from public.votes where category_id in (select id from public.categories where event_id = p_event_id);
  delete from public.category_results where category_id in (select id from public.categories where event_id = p_event_id);
  delete from public.categories where event_id = p_event_id; -- os indicados saem junto
  update public.media_assets set event_id = null where event_id = p_event_id;
  delete from public.events where id = p_event_id;

  alter table public.categories enable trigger categories_guard;
  alter table public.nominees enable trigger nominees_guard;
end;
$$;

revoke execute on function public.delete_test_event(uuid) from public, anon;
grant execute on function public.delete_test_event(uuid) to authenticated;
