-- Opções da apresentação, por edição
alter table public.events
  add column default_volume int not null default 80 check (default_volume between 0 and 100),
  add column suspense_seconds int not null default 6 check (suspense_seconds between 1 and 60),
  add column countdown_seconds int not null default 5 check (countdown_seconds between 0 and 30),
  add column confetti_enabled boolean not null default true,
  add column transition_audio_media_id uuid references public.media_assets (id) on delete restrict;
