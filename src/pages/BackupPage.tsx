import { Download, FileDown, FileSpreadsheet, FileText } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { startTransition, useActionState, type FormEvent } from 'react';
import { Button } from '../components/ui/Button';
import { Message } from '../components/ui/feedback';
import { INPUT_CLASS } from '../components/ui/EntityForm';
import { PageShell } from '../components/ui/PageShell';
import { Panel } from '../components/ui/Panel';
import { createBackup, type BackupReport } from '../features/backup/createBackup';
import type { DocumentFormat } from '../features/backup/documents';
import { listRows } from '../lib/crud';
import { errorMessage } from '../lib/errors';
import { supabase } from '../lib/supabase';

interface State {
  report?: BackupReport;
  /** nome do Excel, Word ou PDF gerado */
  document?: string;
  error?: string;
}

async function run(_previous: State, formData: FormData): Promise<State> {
  const format = formData.get('format') as DocumentFormat | 'zip';
  const edition = String(formData.get('edition') ?? '');
  try {
    if (format === 'zip') return { report: await createBackup(formData.has('files'), edition) };
    const { createDocumentBackup } = await import('../features/backup/documents');
    return { document: await createDocumentBackup(format, edition) };
  } catch (cause) {
    return { error: errorMessage(cause) };
  }
}

const DOCUMENTS = [
  { value: 'xlsx', label: 'Excel', Icon: FileSpreadsheet },
  { value: 'pdf', label: 'PDF', Icon: FileDown },
  { value: 'docx', label: 'Word', Icon: FileText },
];

export default function BackupPage() {
  const [state, action, isPending] = useActionState(run, {});
  const events = useQuery({
    queryKey: ['events'],
    queryFn: () => listRows('events', 'year'),
    enabled: supabase !== null,
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // o botão clicado diz o formato
    const formData = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    startTransition(() => action(formData));
  }

  return (
    <PageShell title="Backup" queries={[]}>
      {() => (
        <Panel
          title="Baixar uma cópia de tudo"
          description="Um arquivo .zip organizado em pastas: configurações, participantes, frases, cada edição com categorias, indicados, vencedores e votos, e as mídias."
        >
          <Message>
            O backup mostra os vencedores mesmo antes de revelados: não compartilhe. Não entram quem votou em quem, os
            códigos de acesso nem as contas de administrador.
          </Message>
          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block space-y-1">
              <span className="font-semibold">Qual edição?</span>
              <select name="edition" className={INPUT_CLASS}>
                <option value="">Todas as edições</option>
                {events.data?.map((event) => (
                  <option key={event.id} value={event.id}>
                    {event.year} · {event.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="files" defaultChecked />
              Incluir as imagens e músicas (arquivo maior e mais demorado)
            </label>
            <Button type="submit" name="format" value="zip" disabled={isPending}>
              <Download aria-hidden className="size-5" />
              {isPending ? 'Gerando…' : 'Baixar backup completo (.zip)'}
            </Button>
            <fieldset className="space-y-2">
              <legend className="text-sm text-muted">Ou em um documento para ler (sem os arquivos de mídia):</legend>
              <div className="flex flex-wrap gap-3">
                {DOCUMENTS.map(({ value, label, Icon }) => (
                  <button
                    key={value}
                    type="submit"
                    name="format"
                    value={value}
                    disabled={isPending}
                    className="flex items-center gap-2 rounded-full border border-gold/60 px-5 py-2 font-semibold text-gold transition hover:bg-gold hover:text-black disabled:opacity-50"
                  >
                    <Icon aria-hidden className="size-4" />
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
          </form>
          {state.error && <Message tone="error">{state.error}</Message>}
          {state.report && (
            <Message tone="success">
              {state.report.fileName} gerado com {state.report.files} arquivos. Guarde fora do computador também.
            </Message>
          )}
          {state.document && <Message tone="success">{state.document} gerado.</Message>}
          {state.report && state.report.missing.length > 0 && (
            <Message tone="error">Ficaram de fora (não foi possível baixar): {state.report.missing.join(', ')}.</Message>
          )}
        </Panel>
      )}
    </PageShell>
  );
}
