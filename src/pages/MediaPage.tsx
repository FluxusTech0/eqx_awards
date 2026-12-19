import { confirmAction } from '../components/ui/confirmStore';
import {
  startTransition,
  useActionState,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { Button } from '../components/ui/Button';
import { EntityForm, INPUT_CLASS } from '../components/ui/EntityForm';
import { FileInput } from '../components/ui/FileInput';
import { Message } from '../components/ui/feedback';
import type { Field, Values } from '../components/ui/fields';
import { PageShell } from '../components/ui/PageShell';
import {
  ACCEPTED_TYPES,
  deleteMedia,
  isImage,
  replaceMedia,
  uploadMedia,
  type Bucket,
} from '../features/media/api';
import { useMedia, type Media } from '../features/media/useMedia';
import { saveRow, useRefresh, useRows } from '../lib/crud';
import type { EventsRow } from '../lib/database.types';
import { errorMessage } from '../lib/errors';

const PURPOSES = ['geral', 'frases', 'categorias', 'indicados', 'vencedores'];

const METADATA: Field[] = [
  { name: 'description', label: 'Descrição' },
  {
    name: 'purpose',
    label: 'Finalidade',
    type: 'select',
    required: true,
    options: PURPOSES.map((p) => ({ value: p, label: p })),
  },
];

interface State {
  error?: string;
  success?: boolean;
}

function UploadForm({ events }: { events: EventsRow[] }) {
  const refresh = useRefresh();
  // muda a cada envio: recria o formulário e limpa o arquivo e a pré-visualização
  const [sent, setSent] = useState(0);

  async function upload(_previous: State, formData: FormData): Promise<State> {
    const event = events.find((e) => e.id === formData.get('event_id'));
    try {
      await uploadMedia({
        file: formData.get('file') as File,
        bucket: formData.get('bucket') as Bucket,
        purpose: String(formData.get('purpose')),
        description: String(formData.get('description')).trim() || null,
        event_id: event?.id ?? null,
        year: event?.year ?? null,
      });
      await refresh('media_assets');
      setSent((count) => count + 1);
      return { success: true };
    } catch (cause) {
      return { error: errorMessage(cause) };
    }
  }

  const [state, action, isPending] = useActionState(upload, {});

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => action(formData));
  }

  return (
    <form key={sent} onSubmit={handleSubmit} className="grid gap-3 rounded-xl border border-gold/40 p-4 sm:grid-cols-2">
      <h2 className="text-lg text-gold sm:col-span-2">Enviar um arquivo</h2>
      <label>
        Arquivo (imagem até 5 MB, áudio até 10 MB)
        <FileInput name="file" accept={ACCEPTED_TYPES} required />
      </label>
      <label>
        Visibilidade
        <select name="bucket" className={INPUT_CLASS}>
          <option value="biblioteca">Biblioteca (só admin)</option>
          <option value="publico">Pública (logo, fundos, categorias)</option>
        </select>
        <span className="mt-1 block text-xs text-muted">
          Na dúvida, deixe “só admin”: o site cria a cópia pública quando precisar.
        </span>
      </label>
      <label>
        Edição
        <select name="event_id" className={INPUT_CLASS}>
          <option value="">Sem edição</option>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.year} · {e.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Finalidade
        <select name="purpose" className={INPUT_CLASS}>
          {PURPOSES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </label>
      <label className="sm:col-span-2">
        Descrição
        <input name="description" className={INPUT_CLASS} />
      </label>
      <div className="sm:col-span-2">
        <Button type="submit" disabled={isPending}>
          {isPending ? 'Enviando…' : 'Enviar arquivo'}
        </Button>
      </div>
      {state.error && <Message tone="error">{state.error}</Message>}
      {state.success && <Message tone="success">Arquivo enviado.</Message>}
    </form>
  );
}

function MediaCard({ asset }: { asset: Media }) {
  const refresh = useRefresh();
  const [editing, setEditing] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [replacement, setReplacement] = useState<File | null>(null);
  const [error, setError] = useState('');

  function toggleEditing() {
    setEditing((value) => !value);
  }

  async function run(operation: () => Promise<unknown>) {
    setError('');
    try {
      await operation();
      await refresh('media_assets');
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  async function handleRemove() {
    const accepted = await confirmAction({
      title: `Excluir "${asset.file_name}"?`,
      message: 'Essa ação não pode ser desfeita.',
      confirmLabel: 'Excluir',
      danger: true,
    });
    if (accepted) {
      void run(() => deleteMedia(asset));
    }
  }

  function toggleReplacing() {
    setReplacement(null);
    setReplacing((value) => !value);
  }

  // Só troca depois de ver a pré-visualização e confirmar.
  function confirmReplace() {
    if (!replacement) return;
    void run(() => replaceMedia(asset, replacement));
    toggleReplacing();
  }

  async function saveMetadata(values: Values) {
    await saveRow('media_assets', values, asset.id);
    await refresh('media_assets');
    setEditing(false);
  }

  return (
    <li className="space-y-2 rounded-xl border border-white/10 p-3">
      {isImage(asset) ? (
        <a href={asset.url} target="_blank" rel="noreferrer">
          <img src={asset.url} alt={asset.description ?? asset.file_name} className="h-36 w-full rounded-lg object-cover" />
        </a>
      ) : (
        <audio controls src={asset.url} className="w-full" />
      )}
      <p className="truncate text-sm">{asset.description || asset.file_name}</p>
      <p className="text-xs text-muted">
        {asset.purpose} · {asset.bucket === 'publico' ? 'pública' : 'só admin'} ·{' '}
        {Math.ceil(asset.size_bytes / 1024)} KB
      </p>
      {editing && <EntityForm fields={METADATA} initial={asset} onSubmit={saveMetadata} />}
      <div className="flex flex-wrap gap-3 text-sm">
        <button type="button" className="underline" onClick={toggleEditing}>
          {editing ? 'Fechar' : 'Editar'}
        </button>
        <button type="button" className="underline" onClick={toggleReplacing}>
          {replacing ? 'Cancelar troca' : 'Substituir'}
        </button>
        <button type="button" className="text-red-300 underline" onClick={handleRemove}>
          Excluir
        </button>
      </div>
      {replacing && (
        <div className="space-y-2">
          <FileInput accept={ACCEPTED_TYPES} onFile={setReplacement} />
          <Button type="button" onClick={confirmReplace} disabled={!replacement}>
            Salvar troca
          </Button>
        </div>
      )}
      {error && <Message tone="error">{error}</Message>}
    </li>
  );
}

export default function MediaPage() {
  const media = useMedia();
  const events = useRows('events', 'year');
  const [search, setSearch] = useState('');
  const [purpose, setPurpose] = useState('');

  function handleSearch(event: ChangeEvent<HTMLInputElement>) {
    setSearch(event.target.value);
  }
  function handlePurpose(event: ChangeEvent<HTMLSelectElement>) {
    setPurpose(event.target.value);
  }

  return (
    <PageShell title="Imagens e músicas" queries={[media, events]}>
      {() => {
        const term = search.toLowerCase();
        const visible = (media.data ?? []).filter(
          (m) =>
            (!purpose || m.purpose === purpose) &&
            `${m.file_name} ${m.description ?? ''}`.toLowerCase().includes(term),
        );

        return (
          <>
            <UploadForm events={events.data ?? []} />
            <div className="grid gap-3 sm:grid-cols-2">
              <label>
                Buscar
                <input className={INPUT_CLASS} value={search} onChange={handleSearch} />
              </label>
              <label>
                Finalidade
                <select className={INPUT_CLASS} value={purpose} onChange={handlePurpose}>
                  <option value="">Todas</option>
                  {PURPOSES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {visible.length === 0 && <p className="text-muted">Nenhum arquivo.</p>}
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((asset) => (
                <MediaCard key={asset.id} asset={asset} />
              ))}
            </ul>
          </>
        );
      }}
    </PageShell>
  );
}
