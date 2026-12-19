-- Como os indicados entram na tela da cerimônia: um de cada vez, depois todos juntos.
alter table public.events
  add column nominee_animation text not null default 'subir'
    check (nominee_animation in ('subir', 'deslizar', 'zoom', 'girar')),
  add column nominee_seconds int not null default 4 check (nominee_seconds between 2 and 20);
