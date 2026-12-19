import { useEffect, useState, type ChangeEvent } from 'react';

const INPUT =
  'mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-white file:mr-3 file:rounded-full file:border-0 file:bg-gold file:px-3 file:py-1 file:font-semibold file:text-black';

interface Props {
  name?: string;
  accept: string;
  required?: boolean;
  onFile?: (file: File | null) => void;
}

/** Campo de arquivo que mostra a imagem (ou toca o áudio) antes de salvar. */
export function FileInput({ name, accept, required, onFile }: Props) {
  const [preview, setPreview] = useState<{ url: string; audio: boolean } | null>(null);

  // libera a memória do arquivo anterior
  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview.url);
  }, [preview]);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setPreview(file && { url: URL.createObjectURL(file), audio: file.type.startsWith('audio/') });
    onFile?.(file);
  }

  return (
    <>
      <input type="file" name={name} accept={accept} required={required} className={INPUT} onChange={handleChange} />
      {preview && (
        <span className="mt-2 block rounded-xl border border-dashed border-gold/50 p-2">
          <span className="mb-1 block text-xs text-gold">Pré-visualização — ainda não salvo</span>
          {preview.audio ? (
            <audio controls src={preview.url} className="w-full" />
          ) : (
            <img src={preview.url} alt="Pré-visualização" className="max-h-48 rounded-lg object-contain" />
          )}
        </span>
      )}
    </>
  );
}
