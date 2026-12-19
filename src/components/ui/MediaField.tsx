import { Image, Music } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import type { Field } from './fields';
import { FileInput } from './FileInput';

const STATUS = {
  pending: ['Falta salvar', 'border-amber-400/70 bg-amber-400/10 text-amber-300'],
  saved: ['Salvo', 'border-emerald-400/60 bg-emerald-400/10 text-emerald-300'],
  empty: ['Nenhum', 'border-white/20 text-muted'],
} as const;

interface Props {
  field: Field;
  initial: string;
  accept: string;
  formats: string;
}

/** Card de um som ou fundo: diz quando é usado, o que está escolhido e se falta salvar. */
export function MediaField({ field, initial, accept, formats }: Props) {
  const [selected, setSelected] = useState(initial);
  const [hasFile, setHasFile] = useState(false);
  const audio = field.type === 'audio';
  const preview = field.options?.find((option) => option.value === selected)?.preview;
  const [status, tone] = STATUS[hasFile || selected !== initial ? 'pending' : selected ? 'saved' : 'empty'];
  const Icon = audio ? Music : Image;

  function handleSelect(event: ChangeEvent<HTMLSelectElement>) {
    setSelected(event.target.value);
  }
  function handleFile(file: File | null) {
    setHasFile(file !== null);
  }

  return (
    <section className="min-w-0 space-y-3 rounded-2xl border border-white/15 bg-black/30 p-4 sm:col-span-2">
      <header className="flex flex-wrap items-start gap-3">
        <span className="grid size-10 shrink-0 place-content-center rounded-full bg-gold text-black">
          <Icon aria-hidden className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h4 className="font-display text-lg text-gold">{field.label}</h4>
          <p className="text-sm text-muted">{field.when}</p>
        </div>
        <span role="status" className={`rounded-full border px-3 py-1 text-xs font-semibold ${tone}`}>
          {status}
        </span>
      </header>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <label className="min-w-0 text-sm">
          Já enviados
          <select
            name={field.name}
            value={selected}
            onChange={handleSelect}
            className="mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-white"
          >
            <option value="">— nenhum —</option>
            {field.options?.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {/* um arquivo novo escolhido vale no lugar deste: some para não confundir */}
          {preview && !hasFile && audio && <audio key={preview} controls src={preview} className="mt-2 w-full" />}
          {preview && !hasFile && !audio && <img src={preview} alt="" className="mt-2 h-24 rounded-lg object-cover" />}
        </label>
        <label className="min-w-0 text-sm">
          Ou enviar um novo ({formats})
          <FileInput name={`${field.name}__file`} accept={accept} onFile={handleFile} />
        </label>
      </div>
    </section>
  );
}
