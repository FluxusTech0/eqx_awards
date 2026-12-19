import { CrudSection } from '../components/ui/CrudSection';
import { Message } from '../components/ui/feedback';
import type { Field, Values } from '../components/ui/fields';
import { PageShell } from '../components/ui/PageShell';
import { EventPicker, useSelectedEvent } from '../features/events/EventPicker';
import { publishMedia } from '../features/media/api';
import { mediaOptions, useMedia, type Media } from '../features/media/useMedia';
import { useRows } from '../lib/crud';
import type { CategoriesRow } from '../lib/database.types';

const MEDIA_FIELDS = [
  ['suspense_audio_media_id', 'Música de suspense', 'audio', 'Só nesta categoria, no lugar da música de suspense da edição.'],
  ['winner_audio_media_id', 'Música de vitória', 'audio', 'Só nesta categoria, no lugar da música de vitória da edição.'],
  ['sfx_media_id', 'Efeito sonoro', 'audio', 'Toca junto com a vitória desta categoria.'],
  ['background_media_id', 'Fundo na cerimônia', 'image', 'Imagem atrás da projeção só nesta categoria.'],
] as const;

function buildFields(media: Media[]): Field[] {
  return [
    { group: 'A categoria', name: 'name', label: 'Nome', required: true, maxLength: 80, hint: 'Ex.: Melhor frase' },
    { group: 'A categoria', name: 'icon', label: 'Ícone (emoji)', maxLength: 8, hint: 'Usado só se não houver imagem. Ex.: 🎤' },
    {
      group: 'A categoria',
      name: 'image_media_id',
      label: 'Imagem do ícone',
      type: 'image',
      options: mediaOptions(media, 'image'),
      hint: 'Aparece nos cards do site. Uma imagem quadrada fica melhor.',
    },
    { group: 'A categoria', name: 'description', label: 'Descrição', type: 'textarea', hint: 'Explica para quem vai votar.' },
    { group: 'A categoria', name: 'display_order', label: 'Ordem', type: 'number', required: true, hint: '1 é o primeiro prêmio da noite.' },
    { group: 'A categoria', name: 'is_active', label: 'Ativa', type: 'checkbox', hint: 'Desmarcada, não entra na votação.' },
    { group: 'Na cerimônia (opcional)', name: 'presentation_text', label: 'Texto de apresentação', type: 'textarea' },
    ...MEDIA_FIELDS.map(
      ([name, label, kind, when]): Field => ({
        group: 'Na cerimônia (opcional)',
        name,
        label,
        type: kind,
        when,
        options: mediaOptions(media, kind),
      }),
    ),
  ];
}

async function publishImages(values: Values): Promise<Values> {
  const ready = { ...values };
  ready.image_media_id = await publishMedia(ready.image_media_id as string | null);
  for (const [name] of MEDIA_FIELDS) {
    ready[name] = await publishMedia(ready[name] as string | null);
  }
  return ready;
}

function describe(category: CategoriesRow) {
  return category.name;
}

function renderItem(category: CategoriesRow) {
  return (
    <>
      <p>
        {category.display_order}. {category.icon} {category.name}
        {!category.is_active && <span className="text-muted"> (inativa)</span>}
      </p>
      {category.description && <p className="text-sm text-muted">{category.description}</p>}
    </>
  );
}

export default function CategoriesPage() {
  const events = useRows('events', 'year');
  const categories = useRows('categories', 'display_order');
  const media = useMedia();
  const { event, select } = useSelectedEvent(events.data);

  return (
    <PageShell title="Categorias" queries={[events, categories, media]}>
      {() => {
        if (!event) return <Message>Crie uma edição em Configurações antes das categorias.</Message>;
        const rows = (categories.data ?? []).filter((c) => c.event_id === event.id);

        return (
          <>
            <EventPicker events={events.data ?? []} value={event.id} onSelect={select} />
            {event.status !== 'draft' && (
              <Message>Votação já aberta: só textos, ordem e mídias podem mudar.</Message>
            )}
            <CrudSection
              key={event.id}
              table="categories"
              rows={rows}
              fields={buildFields(media.data ?? [])}
              defaults={{ event_id: event.id, is_active: true, display_order: rows.length + 1 }}
              prepare={publishImages}
              newLabel="Nova categoria"
              emptyText="Nenhuma categoria nesta edição."
              describe={describe}
              renderItem={renderItem}
            />
          </>
        );
      }}
    </PageShell>
  );
}
