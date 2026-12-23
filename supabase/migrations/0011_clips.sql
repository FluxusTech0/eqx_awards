-- Cortes: os links dos vídeos ficam só no banco (nunca no código, que é público)
-- e só são entregues a quem entrou com o código de acesso, ou ao admin.
create table public.clips (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  game text not null,
  url text not null unique,
  display_order int not null default 0
);

alter table public.clips enable row level security;
revoke all on public.clips from anon, authenticated;
grant select, insert, update, delete on public.clips to authenticated;
create policy admin_all on public.clips for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create function public.list_clips()
returns table (id uuid, title text, game text, url text)
language sql stable security definer set search_path = '' as $$
  select c.id, c.title, c.game, c.url
  from public.clips c
  where public.current_participant() is not null or public.is_admin()
  order by c.display_order, c.title;
$$;

revoke execute on function public.list_clips() from public, anon;
grant execute on function public.list_clips() to authenticated;
