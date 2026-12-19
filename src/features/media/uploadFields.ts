import type { Field, Values } from '../../components/ui/fields';
import { uploadMedia, validateFile } from './api';

/** Envia os arquivos escolhidos no formulário e troca cada um pelo id da mídia criada. */
export async function uploadFields(fields: Field[], values: Values) {
  const pending = fields.flatMap((field) => {
    const file = values[field.name];
    return file instanceof File ? [{ field, file }] : [];
  });
  // Confere todos antes de enviar o primeiro, para não ficar pela metade.
  for (const { field, file } of pending) {
    const invalid = validateFile(file);
    if (invalid) throw new Error(`${field.label}: ${invalid}`);
  }

  const ready = { ...values };
  for (const { field, file } of pending) {
    const asset = await uploadMedia({
      file,
      bucket: field.bucket ?? 'publico',
      purpose: 'geral',
      year: null,
      event_id: null,
      description: null,
    });
    ready[field.name] = asset.id;
  }
  return { values: ready, uploaded: pending.length > 0 };
}
