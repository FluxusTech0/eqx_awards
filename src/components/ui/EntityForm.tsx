import { useQueryClient } from '@tanstack/react-query';
import { startTransition, useActionState, useState, type ChangeEvent, type FormEvent, type MouseEvent } from 'react';
import { uploadFields } from '../../features/media/uploadFields';
import { errorMessage } from '../../lib/errors';
import { Button } from './Button';
import { FileInput } from './FileInput';
import { MediaField } from './MediaField';
import { Message } from './feedback';
import { parseForm, toLocalInput, type Field, type Values } from './fields';

export const INPUT_CLASS = 'mt-1 w-full rounded-lg border border-white/15 bg-ink px-3 py-2';

const UPLOADS = {
  image: { accept: 'image/png,image/jpeg,image/webp', formats: 'PNG, JPG ou WEBP, até 5 MB' },
  audio: { accept: 'audio/mpeg,audio/ogg', formats: 'MP3 ou OGG, até 10 MB' },
};

function initialText(field: Field, value: unknown): string {
  if (value === null || value === undefined) return '';
  if (field.type === 'datetime') return toLocalInput(String(value));
  if (field.type === 'tags') return (value as string[]).join(', ');
  return String(value);
}

function SelectInput({ field, initial }: { field: Field; initial: string }) {
  const [selected, setSelected] = useState(initial);
  const preview = field.options?.find((option) => option.value === selected)?.preview;

  function handleChange(event: ChangeEvent<HTMLSelectElement>) {
    setSelected(event.target.value);
  }

  return (
    <>
      <select
        name={field.name}
        className={INPUT_CLASS}
        value={selected}
        required={field.required}
        onChange={handleChange}
      >
        <option value="">—</option>
        {field.options?.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {preview &&
        (field.type === 'audio' ? (
          <audio key={preview} controls src={preview} className="mt-2 w-full" />
        ) : (
          <img src={preview} alt="" className="mt-2 h-24 rounded-lg object-cover" />
        ))}
    </>
  );
}

// Abre o calendário com o clique em qualquer ponto do campo, não só no ícone.
function openCalendar(event: MouseEvent<HTMLInputElement>) {
  try {
    event.currentTarget.showPicker?.();
  } catch {
    // navegador sem suporte: o ícone continua funcionando
  }
}

function FieldInput({ field, value }: { field: Field; value: unknown }) {
  const initial = initialText(field, value);
  const common = { name: field.name, required: field.required, maxLength: field.maxLength };

  if (field.type === 'select') return <SelectInput field={field} initial={initial} />;
  if (field.type === 'image' || field.type === 'audio') {
    const { accept, formats } = UPLOADS[field.type];
    return (
      <>
        {/* key: depois de salvar um envio, a lista passa a mostrar o arquivo novo */}
        <SelectInput key={initial} field={field} initial={initial} />
        <span className="mt-2 block text-xs text-muted">ou envie do computador ({formats}):</span>
        <FileInput name={`${field.name}__file`} accept={accept} />
      </>
    );
  }
  if (field.type === 'textarea') {
    return <textarea {...common} rows={3} className={INPUT_CLASS} defaultValue={initial} />;
  }
  const type =
    field.type === 'datetime' ? 'datetime-local' : field.type === 'tags' ? 'text' : (field.type ?? 'text');
  const isDate = field.type === 'date' || field.type === 'datetime';
  return (
    <input
      {...common}
      type={type}
      className={`${INPUT_CLASS} ${isDate ? 'cursor-pointer' : ''}`}
      defaultValue={initial}
      onClick={isDate ? openCalendar : undefined}
    />
  );
}

function Hint({ text }: { text?: string }) {
  return text ? <span className="mt-1 block text-xs text-muted">{text}</span> : null;
}

function FieldList({ fields, initial }: { fields: Field[]; initial: Values }) {
  return fields.map((field) =>
    field.when && (field.type === 'image' || field.type === 'audio') ? (
      <MediaField
        // depois de salvar, o card recomeça com o valor novo
        key={`${field.name}:${String(initial[field.name] ?? '')}`}
        field={field}
        initial={initialText(field, initial[field.name])}
        {...UPLOADS[field.type]}
      />
    ) : field.type === 'checkbox' ? (
      <label key={field.name} className="flex items-start gap-2">
        <input type="checkbox" name={field.name} className="mt-1" defaultChecked={Boolean(initial[field.name])} />
        <span>
          {field.label}
          <Hint text={field.hint} />
        </span>
      </label>
    ) : (
      <label key={field.name} className={`min-w-0 ${field.type === 'textarea' ? 'sm:col-span-2' : ''}`}>
        {field.label}
        {field.required && <span aria-hidden className="text-gold"> *</span>}
        <FieldInput field={field} value={initial[field.name]} />
        <Hint text={field.hint} />
      </label>
    ),
  );
}

function groupFields(fields: Field[]): [string, Field[]][] {
  const groups = new Map<string, Field[]>();
  for (const field of fields) {
    const name = field.group ?? '';
    groups.set(name, [...(groups.get(name) ?? []), field]);
  }
  return [...groups];
}

interface Props {
  fields: Field[];
  initial?: Values;
  submitLabel?: string;
  onSubmit: (values: Values) => Promise<void>;
  onCancel?: () => void;
}

interface State {
  error?: string;
  success?: boolean;
}

export function EntityForm({ fields, initial = {}, submitLabel = 'Salvar', onSubmit, onCancel }: Props) {
  const queryClient = useQueryClient();
  const [dirty, setDirty] = useState(false);

  async function save(_previous: State, formData: FormData): Promise<State> {
    try {
      const { values, uploaded } = await uploadFields(fields, parseForm(fields, formData));
      await onSubmit(values);
      setDirty(false);
      if (uploaded) await queryClient.invalidateQueries({ queryKey: ['media_assets'] });
      return { success: true };
    } catch (cause) {
      return { error: errorMessage(cause) };
    }
  }

  const [state, action, isPending] = useActionState(save, {});

  function markDirty() {
    setDirty(true);
  }

  // onSubmit em vez de action={}: o React não limpa o que foi digitado quando há erro.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    startTransition(() => action(formData));
    // Os dados já foram copiados: limpa o arquivo para não reenviar no próximo "Salvar".
    form.querySelectorAll<HTMLInputElement>('input[type=file]').forEach((input) => {
      input.value = '';
      input.dispatchEvent(new Event('change', { bubbles: true })); // tira a pré-visualização
    });
  }

  return (
    <form onSubmit={handleSubmit} onChange={markDirty} className="grid gap-4 sm:grid-cols-2">
      {groupFields(fields).map(([group, own]) =>
        group ? (
          <fieldset key={group} className="min-w-0 rounded-xl border border-white/10 p-4 sm:col-span-2">
            <legend className="px-2 font-display text-gold">{group}</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <FieldList fields={own} initial={initial} />
            </div>
          </fieldset>
        ) : (
          <FieldList key="" fields={own} initial={initial} />
        ),
      )}
      {/* presa embaixo: em formulário longo o Salvar continua à vista */}
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 rounded-xl bg-panel py-3 sm:col-span-2">
        <Button type="submit" disabled={isPending}>
          {isPending ? 'Salvando…' : submitLabel}
        </Button>
        {onCancel && (
          <button type="button" className="underline" onClick={onCancel}>
            Cancelar
          </button>
        )}
        {dirty && !isPending && (
          <span className="text-sm text-amber-300">Alterações ainda não salvas. Clique em “{submitLabel}”.</span>
        )}
      </div>
      {state.error && (
        <div className="sm:col-span-2">
          <Message tone="error">{state.error}</Message>
        </div>
      )}
      {state.success && (
        <div className="sm:col-span-2">
          <Message tone="success">Salvo.</Message>
        </div>
      )}
    </form>
  );
}
