import { useState, type ChangeEvent } from 'react';
import { INPUT_CLASS } from '../../components/ui/EntityForm';
import type { EventsRow } from '../../lib/database.types';
import { useSettings } from '../settings/useSettings';

/** Edição escolhida na tela; começa na edição ativa. */
export function useSelectedEvent(events: EventsRow[] = []) {
  const { settings } = useSettings();
  const [chosen, setChosen] = useState('');
  const event =
    events.find((e) => e.id === chosen) ??
    events.find((e) => e.id === settings.active_event_id) ??
    events.at(-1);

  return { event, select: setChosen };
}

interface Props {
  events: EventsRow[];
  value: string;
  onSelect: (id: string) => void;
}

export function EventPicker({ events, value, onSelect }: Props) {
  function handleChange(event: ChangeEvent<HTMLSelectElement>) {
    onSelect(event.target.value);
  }

  return (
    <label className="block max-w-sm">
      Edição
      <select className={INPUT_CLASS} value={value} onChange={handleChange}>
        {events.map((e) => (
          <option key={e.id} value={e.id}>
            {e.year} · {e.name}
          </option>
        ))}
      </select>
    </label>
  );
}
