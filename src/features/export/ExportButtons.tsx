import { FileDown, FileText } from 'lucide-react';
import { useState, type MouseEvent } from 'react';
import { Message } from '../../components/ui/feedback';
import { errorMessage } from '../../lib/errors';
import type { HallEdition } from '../hall/buildHall';
import { useSettings } from '../settings/useSettings';

const BUTTON =
  'flex items-center gap-2 rounded-full border border-gold/60 px-5 py-2 font-semibold text-gold transition hover:bg-gold hover:text-black disabled:opacity-50';

/** Baixa a edição em Word ou PDF. O código dos documentos só é carregado no clique. */
export function ExportButtons({ edition }: { edition: HallEdition }) {
  const { settings } = useSettings();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  async function handleExport(event: MouseEvent<HTMLButtonElement>) {
    const format = event.currentTarget.value;
    setBusy(format);
    setError('');
    try {
      const info = { siteName: settings.site_name, tagline: settings.tagline, color: settings.primary_color, edition };
      if (format === 'pdf') await (await import('./exportPdf')).downloadPdf(info);
      else await (await import('./exportDocx')).downloadDocx(info);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" value="docx" onClick={handleExport} disabled={busy !== null} className={BUTTON}>
          <FileText aria-hidden className="size-4" />
          {busy === 'docx' ? 'Gerando…' : 'Exportar Word'}
        </button>
        <button type="button" value="pdf" onClick={handleExport} disabled={busy !== null} className={BUTTON}>
          <FileDown aria-hidden className="size-4" />
          {busy === 'pdf' ? 'Gerando…' : 'Exportar PDF'}
        </button>
      </div>
      {error && <Message tone="error">{error}</Message>}
    </div>
  );
}
