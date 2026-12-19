-- Funções, travas, permissões e RLS

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- Participante da sessão atual (null se não entrou com código ou foi bloqueado).
create function public.current_participant() returns uuid
language sql stable security definer set search_path = '' as $$
  select p.id from public.voter_sessions s
  join public.participants p on p.id = s.participant_id
  where s.user_id = auth.uid() and p.can_vote;
$$;

create function public.current_voter() returns table (id uuid, display_name text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.display_name from public.participants p where p.id = public.current_participant();
$$;

-- Nomes para a tela de entrada: só quem tem código e pode votar.
create function public.list_voters() returns table (id uuid, display_name text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.display_name from public.participants p
  where p.can_vote and p.has_code order by p.display_name;
$$;

-- Gera (ou troca) o código. Ele só é devolvido aqui; o banco guarda o hash.
create function public.generate_code(p_participant_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  -- 32 símbolos, sem 0/O e 1/I
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_random bytea := uuid_send(gen_random_uuid());
  v_code text := '';
  i int;
begin
  if not public.is_admin() then
    raise exception 'NOT_ALLOWED';
  end if;

  -- bytes 6 e 8 de um UUID têm bits fixos, por isso ficam de fora
  foreach i in array array[0, 1, 2, 3, 4, 5, 9, 10] loop
    v_code := v_code || substr(v_alphabet, get_byte(v_random, i) % 32 + 1, 1);
  end loop;

  update public.participants set has_code = true where id = p_participant_id;
  if not found then
    raise exception 'NOT_ALLOWED';
  end if;

  insert into public.participant_codes (participant_id, code_hash)
  values (p_participant_id, encode(sha256(convert_to(v_code, 'UTF8')), 'hex'))
  on conflict (participant_id) do update set code_hash = excluded.code_hash;

  -- um código novo derruba os aparelhos que entraram com o antigo
  delete from public.voter_sessions where participant_id = p_participant_id;

  return substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4);
end;
$$;

create function public.claim_code(p_participant_id uuid, p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_clean text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if auth.uid() is null or not exists (
    select 1 from public.participant_codes c
    join public.participants p on p.id = c.participant_id
    where c.participant_id = p_participant_id and p.can_vote
      and c.code_hash = encode(sha256(convert_to(v_clean, 'UTF8')), 'hex')
  ) then
    raise exception 'INVALID_CODE';
  end if;

  insert into public.voter_sessions (user_id, participant_id)
  values (auth.uid(), p_participant_id)
  on conflict (user_id) do update set participant_id = excluded.participant_id;
end;
$$;

-- Novo administrador: a conta precisa já existir (criada no painel do Supabase).
create function public.add_admin(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'NOT_ALLOWED';
  end if;

  insert into public.admins (user_id, email)
  select id, email from auth.users
  where lower(email) = lower(btrim(p_email)) and email_confirmed_at is not null
  on conflict (user_id) do nothing;

  if not found and not exists (select 1 from public.admins where lower(email) = lower(btrim(p_email))) then
    raise exception 'USER_NOT_FOUND';
  end if;
end;
$$;

-- Único caminho para registrar ou trocar um voto.
create function public.cast_vote(p_category_id uuid, p_nominee_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_event public.events;
  v_voter uuid := public.current_participant();
begin
  if v_voter is null then
    raise exception 'NOT_ALLOWED';
  end if;

  -- FOR SHARE: o encerramento espera os votos em andamento, e vice-versa.
  select e.* into v_event
  from public.categories c
  join public.events e on e.id = c.event_id
  where c.id = p_category_id and c.is_active
  for share of e;

  if not found then
    raise exception 'CATEGORY_UNAVAILABLE';
  end if;

  if v_event.status <> 'voting_open'
     or now() < coalesce(v_event.voting_starts_at, now())
     or now() > coalesce(v_event.voting_ends_at, now()) then
    raise exception 'VOTING_CLOSED';
  end if;

  if not exists (
    select 1 from public.nominees where id = p_nominee_id and category_id = p_category_id
  ) then
    raise exception 'INVALID_NOMINEE';
  end if;

  if v_event.allow_vote_change then
    insert into public.votes (voter_id, category_id, nominee_id)
    values (v_voter, p_category_id, p_nominee_id)
    on conflict (voter_id, category_id)
      do update set nominee_id = excluded.nominee_id, updated_at = now();
  else
    insert into public.votes (voter_id, category_id, nominee_id)
    values (v_voter, p_category_id, p_nominee_id)
    on conflict (voter_id, category_id) do nothing;

    if not found then
      raise exception 'ALREADY_VOTED';
    end if;
  end if;
end;
$$;

-- Totais gerais para o dashboard, sem revelar em quem votaram.
create function public.get_vote_stats(p_event_id uuid)
returns table (total_votes bigint, total_voters bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'NOT_ALLOWED';
  end if;

  return query
    select count(*), count(distinct v.voter_id)
    from public.votes v
    join public.categories c on c.id = v.category_id
    where c.event_id = p_event_id;
end;
$$;

-- Apuração: só admin e só depois do encerramento.
create function public.get_tally(p_event_id uuid)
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
    select n.category_id, n.id, count(v.id)
    from public.nominees n
    join public.categories c on c.id = n.category_id
    left join public.votes v on v.nominee_id = n.id
    where c.event_id = p_event_id
    group by n.category_id, n.id;
end;
$$;

-- Encerra a votação e grava os vencedores. Empate com regra "admin_choice" fica em aberto.
create function public.close_voting(p_event_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_event public.events;
begin
  if not public.is_admin() then
    raise exception 'NOT_ALLOWED';
  end if;

  select * into v_event from public.events where id = p_event_id for update;

  if not found or v_event.status not in ('voting_open', 'voting_closed') then
    raise exception 'INVALID_STATUS';
  end if;

  if exists (
    select 1 from public.category_results r
    join public.categories c on c.id = r.category_id
    where c.event_id = p_event_id and r.revealed_at is not null
  ) then
    raise exception 'ALREADY_REVEALED';
  end if;

  update public.events set status = 'voting_closed' where id = p_event_id;

  delete from public.category_results r
  using public.categories c
  where c.id = r.category_id and c.event_id = p_event_id;

  insert into public.category_results (category_id, nominee_id, votes_count)
  select ranked.category_id, ranked.nominee_id, ranked.total
  from (
    select t.category_id, t.nominee_id, t.total,
           count(*) over (partition by t.category_id) as tied
    from (
      select v.category_id, v.nominee_id, count(*)::int as total,
             rank() over (partition by v.category_id order by count(*) desc) as position
      from public.votes v
      join public.categories c on c.id = v.category_id
      where c.event_id = p_event_id and c.is_active
      group by v.category_id, v.nominee_id
    ) t
    where t.position = 1
  ) ranked
  where ranked.tied = 1 or v_event.tie_rule = 'co_winners';
end;
$$;

-- Desempate manual (ou escolha quando ninguém votou).
create function public.set_winner(p_category_id uuid, p_nominee_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_total int;
begin
  if not public.is_admin() then
    raise exception 'NOT_ALLOWED';
  end if;

  if not exists (
    select 1 from public.categories c join public.events e on e.id = c.event_id
    where c.id = p_category_id and e.status in ('voting_closed', 'ceremony')
  ) then
    raise exception 'INVALID_STATUS';
  end if;

  if exists (
    select 1 from public.category_results
    where category_id = p_category_id and revealed_at is not null
  ) then
    raise exception 'ALREADY_REVEALED';
  end if;

  select count(*) into v_total from public.votes where nominee_id = p_nominee_id;

  -- Só é possível escolher entre os mais votados.
  if v_total < coalesce((
    select max(total) from (
      select count(*) as total from public.votes where category_id = p_category_id group by nominee_id
    ) totals
  ), 0) then
    raise exception 'NOT_TOP_VOTED';
  end if;

  delete from public.category_results where category_id = p_category_id;
  insert into public.category_results (category_id, nominee_id, votes_count)
  values (p_category_id, p_nominee_id, v_total);
end;
$$;

create function public.reveal_category(p_category_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'NOT_ALLOWED';
  end if;

  update public.category_results
  set revealed_at = coalesce(revealed_at, now())
  where category_id = p_category_id;

  if not found then
    raise exception 'NO_WINNER';
  end if;
end;
$$;

-- Travas: depois que a votação abre, o que foi votado não muda.
-- security definer: o RLS esconde os votos alheios até do admin.
create function public.guard_event_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status in ('voting_closed', 'ceremony', 'archived')
     and new.status in ('draft', 'voting_open') then
    raise exception 'CANNOT_REOPEN_VOTING';
  end if;

  if old.status = 'voting_open' and new.status = 'draft' and exists (
    select 1 from public.votes v join public.categories c on c.id = v.category_id
    where c.event_id = old.id
  ) then
    raise exception 'EVENT_HAS_VOTES';
  end if;

  return new;
end;
$$;

create trigger events_guard before update of status on public.events
  for each row execute function public.guard_event_status();

create function public.guard_category() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE'
     and new.event_id = old.event_id
     and new.name = old.name
     and new.is_active = old.is_active then
    return new;
  end if;

  if exists (
    select 1 from public.events
    where status <> 'draft'
      and id in (
        case when tg_op <> 'INSERT' then old.event_id end,
        case when tg_op <> 'DELETE' then new.event_id end
      )
  ) then
    raise exception 'EVENT_LOCKED';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger categories_guard before insert or update or delete on public.categories
  for each row execute function public.guard_category();

create function public.guard_nominee() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE'
     and (to_jsonb(new) - 'display_order') = (to_jsonb(old) - 'display_order') then
    return new;
  end if;

  if exists (
    select 1 from public.categories c join public.events e on e.id = c.event_id
    where e.status <> 'draft'
      and c.id in (
        case when tg_op <> 'INSERT' then old.category_id end,
        case when tg_op <> 'DELETE' then new.category_id end
      )
  ) then
    raise exception 'EVENT_LOCKED';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger nominees_guard before insert or update or delete on public.nominees
  for each row execute function public.guard_nominee();

-- Permissões: tudo é negado e liberado explicitamente.
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

grant usage on schema public to anon, authenticated;
grant select on public.app_settings, public.events, public.categories, public.nominees,
  public.category_results to anon, authenticated;
grant select (id, bucket, storage_path, mime_type) on public.media_assets to anon;
grant select on public.media_assets, public.participants, public.phrases,
  public.admins, public.votes to authenticated;

grant update on public.app_settings to authenticated;
grant insert, update, delete on public.events, public.categories, public.nominees,
  public.media_assets, public.participants, public.phrases to authenticated;
grant delete on public.admins to authenticated;

grant execute on function public.is_admin(), public.current_participant(), public.list_voters()
  to anon, authenticated;
grant execute on function
  public.current_voter(),
  public.claim_code(uuid, text),
  public.generate_code(uuid),
  public.add_admin(text),
  public.cast_vote(uuid, uuid),
  public.get_vote_stats(uuid),
  public.get_tally(uuid),
  public.close_voting(uuid),
  public.set_winner(uuid, uuid),
  public.reveal_category(uuid)
  to authenticated;

alter table public.app_settings enable row level security;
alter table public.events enable row level security;
alter table public.categories enable row level security;
alter table public.nominees enable row level security;
alter table public.category_results enable row level security;
alter table public.media_assets enable row level security;
alter table public.participants enable row level security;
alter table public.phrases enable row level security;
alter table public.participant_codes enable row level security;
alter table public.voter_sessions enable row level security;
alter table public.admins enable row level security;
alter table public.votes enable row level security;

create policy read_all on public.app_settings for select using (true);
create policy admin_update on public.app_settings for update
  using (public.is_admin()) with check (public.is_admin());

create policy admin_all on public.events for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy read_published on public.events for select
  using (status <> 'draft' or id = (select active_event_id from public.app_settings));

-- A subconsulta em events respeita o RLS de events.
create policy admin_all on public.categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy read_active on public.categories for select
  using (is_active and exists (select 1 from public.events e where e.id = event_id));

create policy admin_all on public.nominees for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy read_member on public.nominees for select to authenticated
  using (
    public.current_participant() is not null and exists (
      select 1 from public.categories c join public.events e on e.id = c.event_id
      where c.id = category_id and c.is_active and e.status <> 'draft'
    )
  );
-- Visitantes veem indicados só no histórico ou quando já revelados como vencedores.
create policy read_public_history on public.nominees for select
  using (
    exists (
      select 1 from public.categories c join public.events e on e.id = c.event_id
      where c.id = category_id and e.status = 'archived'
    )
    or exists (
      select 1 from public.category_results r
      where r.nominee_id = nominees.id and r.revealed_at is not null
    )
  );

create policy read_revealed on public.category_results for select
  using (revealed_at is not null or public.is_admin());

create policy admin_all on public.media_assets for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy read_public on public.media_assets for select
  using (bucket = 'publico');

create policy admin_all on public.participants for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.phrases for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy admin_read on public.admins for select to authenticated using (public.is_admin());
create policy admin_remove on public.admins for delete to authenticated
  using (public.is_admin() and user_id <> auth.uid());

-- Nem o administrador lê o voto de outra pessoa.
create policy read_own on public.votes for select to authenticated using (voter_id = public.current_participant());

-- Storage. O bucket "publico" é servido por URL; listar e alterar é só para admin.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
select id, id, id = 'publico', 10485760,
  array['image/png', 'image/jpeg', 'image/webp', 'audio/mpeg', 'audio/ogg']
from unnest(array['publico', 'biblioteca']) as id;

create policy awards_admin_all on storage.objects for all to authenticated
  using (bucket_id in ('publico', 'biblioteca') and public.is_admin())
  with check (bucket_id in ('publico', 'biblioteca') and public.is_admin());
