import { useState, type ChangeEvent } from 'react';
import { CrudSection } from '../components/ui/CrudSection';
import { INPUT_CLASS } from '../components/ui/EntityForm';
import { Message } from '../components/ui/feedback';
import type { Field, Values } from '../components/ui/fields';
import { PageShell } from '../components/ui/PageShell';
import { EventPicker, useSelectedEvent } from '../features/events/EventPicker';
import { publishMedia } from '../features/media/api';
import { mediaOptions, useMedia } from '../features/media/useMedia';
import { saveRow, useRefresh, useRows } from '../lib/crud';
import type { NomineesRow } from '../lib/database.types';
import { errorMessage } from '../lib/errors';

async function publishImage(values: Values): Promise<Values> {
  return { ...values, image_media_id: await publishMedia(values.image_media_id as string | null) };
}

function describe(nominee: NomineesRow) {
  return nominee.name;
}

export default function NomineesPage() {
  const events = useRows('events', 'year');
  const categories = useRows('categories', 'display_order');
  const nominees = useRows('nominees', 'display_order');
  const phrases = useRows('phrases');
  const participants = useRows('participants', 'display_name');
  const media = useMedia();
  const refresh = useRefresh();
  const { event, select } = useSelectedEvent(events.data);
  const [chosenCategory, setCategory] = useState('');
  const [error, setError] = useState('');

  const options = (categories.data ?? []).filter((c) => c.event_id === event?.id);
  const category = options.find((c) => c.id === chosenCategory) ?? options[0];
  const rows = (nominees.data ?? []).filter((n) => n.category_id === category?.id);
  const images = new Map(media.data?.map((m) => [m.id, m.url]));

  function renderItem(nominee: NomineesRow) {
    return (
      <div className="flex items-center gap-4">
        {nominee.image_media_id && (
          <img src={images.get(nominee.image_media_id)} alt="" className="size-16 rounded-lg object-cover" />
        )}
        <div>
          <p className="font-display text-lg">{nominee.name}</p>
          {nominee.description && <p className="text-sm text-muted">{nominee.description}</p>}
        </div>
      </div>
    );
  }

  function handleCategory(changed: ChangeEvent<HTMLSelectElement>) {
    setCategory(changed.target.value);
  }

  // Indica a partir de algo já cadastrado, copiando o conteúdo.
  async function handlePick(changed: ChangeEvent<HTMLSelectElement>) {
    const [kind, id] = changed.target.value.split(':');
    if (!category || !id) return;
    const phrase = kind === 'phrase' ? phrases.data?.find((p) => p.id === id) : undefined;
    const person = kind === 'person' ? participants.data?.find((p) => p.id === id) : undefined;
    setError('');
    try {
      await saveRow('nominees', {
        category_id: category.id,
        phrase_id: phrase?.id ?? null,
        participant_id: phrase?.author_participant_id ?? person?.id ?? null,
        name: (phrase ? (phrase.author_name ?? 'Anônimo') : (person?.display_name ?? '')).slice(0, 120),
        description: phrase?.text ?? null,
        image_media_id: await publishMedia(phrase?.media_id ?? person?.avatar_media_id ?? null),
        display_order: rows.length + 1,
      });
      await refresh('nominees');
      await refresh('media_assets');
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  const fields: Field[] = [
    { name: 'name', label: 'Nome', required: true, maxLength: 120 },
    { name: 'display_order', label: 'Ordem de apresentação', type: 'number', required: true, hint: '1 aparece primeiro.' },
    { name: 'description', label: 'Frase ou descrição', type: 'textarea' },
    { name: 'image_media_id', label: 'Imagem', type: 'image', options: mediaOptions(media.data ?? [], 'image'), hint: 'Foto ou print mostrado na votação.' },
  ];

  return (
    <PageShell title="Indicados" queries={[events, categories, nominees, phrases, participants, media]}>
      {() => {
        if (!event || !category) {
          return <Message>Crie uma edição e ao menos uma categoria primeiro.</Message>;
        }
        const locked = event.status !== 'draft';

        return (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <EventPicker events={events.data ?? []} value={event.id} onSelect={select} />
              <label>
                Categoria
                <select className={INPUT_CLASS} value={category.id} onChange={handleCategory}>
                  {options.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Indicar da biblioteca
                <select className={INPUT_CLASS} value="" onChange={handlePick} disabled={locked}>
                  <option value="">Escolher…</option>
                  <optgroup label="Frases e acontecimentos">
                    {phrases.data
                      ?.filter((p) => p.status === 'available' && !rows.some((n) => n.phrase_id === p.id))
                      .map((p) => (
                        <option key={p.id} value={`phrase:${p.id}`}>
                          {p.author_name ?? 'Anônimo'}: {p.text.slice(0, 60)}
                        </option>
                      ))}
                  </optgroup>
                  <optgroup label="Participantes">
                    {participants.data?.map((p) => (
                      <option key={p.id} value={`person:${p.id}`}>
                        {p.display_name}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </label>
            </div>
            {locked && <Message>Votação já aberta: os indicados estão travados.</Message>}
            {error && <Message tone="error">{error}</Message>}
            <CrudSection
              key={category.id}
              table="nominees"
              rows={rows}
              fields={fields}
              defaults={{ category_id: category.id, display_order: rows.length + 1 }}
              prepare={publishImage}
              newLabel="Indicado manual"
              emptyText="Nenhum indicado nesta categoria."
              describe={describe}
              renderItem={renderItem}
            />
          </>
        );
      }}
    </PageShell>
  );
}
