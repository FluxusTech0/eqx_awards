-- Tabelas do Discord Awards

create type public.event_status as enum ('draft', 'voting_open', 'voting_closed', 'ceremony', 'archived');

create table public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  year int not null unique check (year between 2000 and 2100),
  status public.event_status not null default 'draft',
  voting_starts_at timestamptz,
  voting_ends_at timestamptz,
  ceremony_at timestamptz,
  allow_vote_change boolean not null default true,
  tie_rule text not null default 'admin_choice' check (tie_rule in ('admin_choice', 'co_winners')),
  opening_text text,
  closing_text text,
  created_at timestamptz not null default now(),
  check (voting_ends_at is null or voting_starts_at is null or voting_ends_at > voting_starts_at)
);

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  bucket text not null check (bucket in ('publico', 'biblioteca')),
  storage_path text not null,
  file_name text not null,
  mime_type text not null,
  size_bytes int not null check (size_bytes >= 0),
  description text,
  purpose text not null default 'geral'
    check (purpose in ('frases', 'categorias', 'indicados', 'vencedores', 'geral')),
  event_id uuid references public.events (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (bucket, storage_path)
);

-- Mídias padrão da cerimônia de cada edição
alter table public.events
  add column background_media_id uuid references public.media_assets (id) on delete restrict,
  add column opening_audio_media_id uuid references public.media_assets (id) on delete restrict,
  add column suspense_audio_media_id uuid references public.media_assets (id) on delete restrict,
  add column winner_audio_media_id uuid references public.media_assets (id) on delete restrict,
  add column applause_audio_media_id uuid references public.media_assets (id) on delete restrict;

-- Pessoas do servidor: autores, indicados e, se tiverem código, votantes.
create table public.participants (
  id uuid primary key default gen_random_uuid(),
  display_name text not null check (char_length(display_name) between 1 and 80),
  avatar_media_id uuid references public.media_assets (id) on delete restrict,
  can_vote boolean not null default true,
  has_code boolean not null default false,
  created_at timestamptz not null default now()
);

-- Somente o hash do código de acesso; ninguém lê esta tabela pela API.
create table public.participant_codes (
  participant_id uuid primary key references public.participants (id) on delete cascade,
  code_hash text not null
);

-- Qual participante está usando cada sessão (um mesmo participante pode ter várias).
create table public.voter_sessions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  participant_id uuid not null references public.participants (id) on delete cascade
);

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);

create table public.app_settings (
  id boolean primary key default true check (id),
  site_name text not null default 'Discord Awards' check (char_length(btrim(site_name)) between 1 and 60),
  tagline text not null default 'Os momentos mais memoráveis merecem ser reconhecidos.'
    check (char_length(tagline) <= 160),
  intro_text text check (char_length(intro_text) <= 1000),
  primary_color text not null default '#d4af37' check (primary_color ~ '^#[0-9a-fA-F]{6}$'),
  logo_media_id uuid references public.media_assets (id) on delete restrict,
  background_media_id uuid references public.media_assets (id) on delete restrict,
  active_event_id uuid references public.events (id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.app_settings (id) values (true);

create table public.phrases (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'phrase' check (kind in ('phrase', 'moment')),
  text text not null check (char_length(text) between 1 and 2000),
  author_participant_id uuid references public.participants (id) on delete restrict,
  author_name text,
  happened_on date,
  year int not null check (year between 2000 and 2100),
  context text,
  description text,
  discord_message_url text check (discord_message_url like 'https://discord.com/%'),
  tags text[] not null default '{}',
  is_favorite boolean not null default false,
  status text not null default 'available' check (status in ('available', 'archived')),
  media_id uuid references public.media_assets (id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete restrict,
  name text not null check (char_length(name) between 1 and 80),
  description text,
  icon text,
  display_order int not null default 0,
  is_active boolean not null default true,
  presentation_text text,
  image_media_id uuid references public.media_assets (id) on delete restrict,
  background_media_id uuid references public.media_assets (id) on delete restrict,
  suspense_audio_media_id uuid references public.media_assets (id) on delete restrict,
  winner_audio_media_id uuid references public.media_assets (id) on delete restrict,
  sfx_media_id uuid references public.media_assets (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (event_id, name)
);

-- Os campos de texto e imagem são uma cópia: editar a biblioteca não altera o histórico.
create table public.nominees (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete cascade,
  participant_id uuid references public.participants (id) on delete restrict,
  phrase_id uuid references public.phrases (id) on delete restrict,
  name text not null check (char_length(name) between 1 and 120),
  description text,
  image_media_id uuid references public.media_assets (id) on delete restrict,
  display_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (id, category_id)
);

create table public.votes (
  id uuid primary key default gen_random_uuid(),
  voter_id uuid not null references public.participants (id) on delete restrict,
  category_id uuid not null references public.categories (id) on delete restrict,
  nominee_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (voter_id, category_id),
  foreign key (nominee_id, category_id) references public.nominees (id, category_id) on delete restrict
);

-- Somente vencedores; mais de uma linha por categoria significa empate.
create table public.category_results (
  category_id uuid not null references public.categories (id) on delete restrict,
  nominee_id uuid not null,
  votes_count int not null,
  revealed_at timestamptz,
  primary key (category_id, nominee_id),
  foreign key (nominee_id, category_id) references public.nominees (id, category_id) on delete restrict
);

create index categories_event_idx on public.categories (event_id, display_order);
create index nominees_category_idx on public.nominees (category_id, display_order);
create index votes_nominee_idx on public.votes (category_id, nominee_id);
create index phrases_year_idx on public.phrases (year);
