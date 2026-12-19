import { useState, type ChangeEvent } from 'react';
import { CrudSection } from '../components/ui/CrudSection';
import { INPUT_CLASS } from '../components/ui/EntityForm';
import type { Field, Values } from '../components/ui/fields';
import { PageShell } from '../components/ui/PageShell';
import { EMPTY_FILTER, filterPhrases } from '../features/library/filterPhrases';
import { mediaOptions, useMedia, type Media } from '../features/media/useMedia';
import { useRows } from '../lib/crud';
import type { ParticipantsRow, PhrasesRow } from '../lib/database.types';

function buildFields(participants: ParticipantsRow[], media: Media[]): Field[] {
  return [
    {
      group: 'O que aconteceu',
      name: 'kind',
      label: 'Tipo',
      type: 'select',
      required: true,
      options: [
        { value: 'phrase', label: 'Frase' },
        { value: 'moment', label: 'Acontecimento' },
      ],
    },
    { group: 'O que aconteceu', name: 'year', label: 'Ano', type: 'number', required: true },
    { group: 'O que aconteceu', name: 'text', label: 'Texto', type: 'textarea', required: true, maxLength: 2000, hint: 'A frase como foi dita, ou o resumo do acontecimento.' },
    { group: 'O que aconteceu', name: 'context', label: 'Contexto', type: 'textarea' },
    {
      group: 'Quem e quando',
      name: 'author_participant_id',
      label: 'Autor (participante)',
      type: 'select',
      options: participants.map((p) => ({ value: p.id, label: p.display_name })),
    },
    { group: 'Quem e quando', name: 'author_name', label: 'Autor (se não for participante)' },
    { group: 'Quem e quando', name: 'happened_on', label: 'Data', type: 'date' },
    { group: 'Extras (opcional)', name: 'media_id', label: 'Imagem (print)', type: 'image', bucket: 'biblioteca', options: mediaOptions(media, 'image') },
    { group: 'Extras (opcional)', name: 'related_category', label: 'Categoria relacionada', hint: 'Ajuda a filtrar na hora de indicar.' },
    { group: 'Extras (opcional)', name: 'discord_message_url', label: 'Link da mensagem no Discord', type: 'url' },
    { group: 'Extras (opcional)', name: 'tags', label: 'Tags (separadas por vírgula)', type: 'tags' },
    { group: 'Extras (opcional)', name: 'description', label: 'Descrição adicional', type: 'textarea' },
    {
      group: 'Situação',
      name: 'status',
      label: 'Status',
      type: 'select',
      required: true,
      options: [
        { value: 'available', label: 'Disponível para indicação' },
        { value: 'archived', label: 'Arquivada' },
      ],
    },
    { group: 'Situação', name: 'is_favorite', label: 'Favorita', type: 'checkbox' },
  ];
}

const DEFAULTS = { kind: 'phrase', status: 'available', year: new Date().getFullYear() };

const unique = (values: (string | number | null)[]) =>
  [...new Set(values.filter(Boolean).map(String))].sort();

function describe(phrase: PhrasesRow) {
  return phrase.text.slice(0, 60);
}

function PhraseItem({ phrase, imageUrl }: { phrase: PhrasesRow; imageUrl?: string }) {
  return (
    <details>
      <summary className="cursor-pointer">
        {phrase.is_favorite && <span aria-label="Favorita">★ </span>}
        “{phrase.text}”
        <span className="block text-sm text-muted">
          {phrase.author_name ?? 'Autor desconhecido'} · {phrase.year}
          {phrase.status === 'archived' && ' · arquivada'}
        </span>
      </summary>
      <div className="mt-2 space-y-1 text-sm text-muted">
        {phrase.context && <p>{phrase.context}</p>}
        {phrase.description && <p>{phrase.description}</p>}
        {phrase.tags.length > 0 && <p>#{phrase.tags.join(' #')}</p>}
        {phrase.discord_message_url && (
          <a href={phrase.discord_message_url} target="_blank" rel="noreferrer" className="underline">
            Mensagem original
          </a>
        )}
        {imageUrl && <img src={imageUrl} alt="" className="max-h-60 rounded-lg" />}
      </div>
    </details>
  );
}

interface FilterSelectProps {
  name: string;
  label: string;
  values: string[];
  value: string;
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
}

function FilterSelect({ name, label, values, value, onChange }: FilterSelectProps) {
  return (
    <label>
      {label}
      <select name={name} className={INPUT_CLASS} value={value} onChange={onChange}>
        <option value="">Todos</option>
        {values.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function PhrasesPage() {
  const phrases = useRows('phrases');
  const participants = useRows('participants', 'display_name');
  const media = useMedia();
  const [filter, setFilter] = useState(EMPTY_FILTER);
  const images = new Map(media.data?.map((m) => [m.id, m.url]));

  function renderItem(phrase: PhrasesRow) {
    return <PhraseItem phrase={phrase} imageUrl={phrase.media_id ? images.get(phrase.media_id) : undefined} />;
  }

  function handleFilter(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, value, type } = event.target;
    const next = type === 'checkbox' ? (event.target as HTMLInputElement).checked : value;
    setFilter((previous) => ({ ...previous, [name]: next }));
  }

  // O nome do autor acompanha o participante escolhido, para a busca e o histórico.
  async function prepare(values: Values) {
    const author = participants.data?.find((p) => p.id === values.author_participant_id);
    return author ? { ...values, author_name: author.display_name } : values;
  }

  return (
    <PageShell title="Biblioteca de frases e acontecimentos" queries={[phrases, participants, media]}>
      {() => {
        const all = phrases.data ?? [];

        return (
          <>
            <div className="grid items-end gap-3 sm:grid-cols-5">
              <label>
                Buscar
                <input name="search" className={INPUT_CLASS} value={filter.search} onChange={handleFilter} />
              </label>
              <FilterSelect name="author" label="Autor" value={filter.author} onChange={handleFilter}
                values={unique(all.map((p) => p.author_name))} />
              <FilterSelect name="year" label="Ano" value={filter.year} onChange={handleFilter}
                values={unique(all.map((p) => p.year))} />
              <FilterSelect name="category" label="Categoria" value={filter.category} onChange={handleFilter}
                values={unique(all.map((p) => p.related_category))} />
              <label className="flex items-center gap-2 py-2">
                <input type="checkbox" name="favoritesOnly" checked={filter.favoritesOnly} onChange={handleFilter} />
                Só favoritas
              </label>
            </div>
            <CrudSection
              table="phrases"
              rows={filterPhrases(all, filter)}
              fields={buildFields(participants.data ?? [], media.data ?? [])}
              defaults={DEFAULTS}
              prepare={prepare}
              emptyText="Nenhuma frase encontrada."
              describe={describe}
              renderItem={renderItem}
            />
          </>
        );
      }}
    </PageShell>
  );
}
