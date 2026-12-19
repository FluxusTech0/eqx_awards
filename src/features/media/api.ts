import { deleteRow, saveRow } from '../../lib/crud';
import type { MediaAssetsRow } from '../../lib/database.types';
import { requireSupabase } from '../../lib/supabase';

export type Bucket = 'publico' | 'biblioteca';

const EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'audio/mpeg': 'mp3',
  'audio/ogg': 'ogg',
};
const MB = 1024 * 1024;

export const ACCEPTED_TYPES = Object.keys(EXTENSIONS).join(',');

export const isImage = (asset: Pick<MediaAssetsRow, 'mime_type'>) => asset.mime_type.startsWith('image/');

/** Devolve a mensagem de erro ou null quando o arquivo é aceito. */
export function validateFile(file: Pick<File, 'type' | 'size'>): string | null {
  if (!EXTENSIONS[file.type]) return 'Formato não aceito. Use PNG, JPG, WEBP, MP3 ou OGG.';
  const limit = file.type.startsWith('image/') ? 5 : 10;
  if (file.size > limit * MB) return `Arquivo maior que ${limit} MB.`;
  return null;
}

function buildPath(folder: string, file: File) {
  return `${folder}/${crypto.randomUUID()}.${EXTENSIONS[file.type]}`;
}

async function putFile(bucket: string, path: string, file: File) {
  const { error } = await requireSupabase()
    .storage.from(bucket)
    .upload(path, file, { contentType: file.type });
  if (error) throw error;
}

function removeFile(bucket: string, path: string) {
  return requireSupabase().storage.from(bucket).remove([path]);
}

const fileColumns = (file: File) => ({
  file_name: file.name,
  mime_type: file.type,
  size_bytes: file.size,
});

export interface UploadInput {
  file: File;
  bucket: Bucket;
  purpose: string;
  year: number | null;
  event_id: string | null;
  description: string | null;
}

export async function uploadMedia({ file, year, ...meta }: UploadInput) {
  const invalid = validateFile(file);
  if (invalid) throw new Error(invalid);

  const storage_path = buildPath(`${year ?? 'sem-edicao'}/${meta.purpose}`, file);
  await putFile(meta.bucket, storage_path, file);
  try {
    return await saveRow('media_assets', { ...meta, ...fileColumns(file), storage_path });
  } catch (cause) {
    await removeFile(meta.bucket, storage_path); // não deixa arquivo órfão
    throw cause;
  }
}

/** Troca o arquivo mantendo o registro, e portanto todas as associações. */
export async function replaceMedia(asset: MediaAssetsRow, file: File) {
  const invalid = validateFile(file);
  if (invalid) throw new Error(invalid);

  const folder = asset.storage_path.slice(0, asset.storage_path.lastIndexOf('/'));
  const storage_path = buildPath(folder, file);
  await putFile(asset.bucket, storage_path, file);
  try {
    await saveRow('media_assets', { ...fileColumns(file), storage_path }, asset.id);
  } catch (cause) {
    await removeFile(asset.bucket, storage_path);
    throw cause;
  }
  await removeFile(asset.bucket, asset.storage_path);
}

/** Exclui o registro primeiro: se estiver em uso, o banco recusa e o arquivo fica intacto. */
export async function deleteMedia(asset: MediaAssetsRow) {
  await deleteRow('media_assets', asset.id);
  await removeFile(asset.bucket, asset.storage_path);
}

/**
 * Indicados, categorias e logotipo precisam de uma imagem pública.
 * Se a escolhida é da biblioteca privada, copia para o bucket público e devolve a cópia.
 */
export async function publishMedia(mediaId: string | null): Promise<string | null> {
  if (!mediaId) return null;
  const client = requireSupabase();

  const source = await client.from('media_assets').select('*').eq('id', mediaId).single();
  if (source.error) throw source.error;
  if (source.data.bucket === 'publico') return mediaId;

  const { id: _id, created_at: _created, ...asset } = source.data;
  const existing = await client
    .from('media_assets')
    .select('id')
    .eq('bucket', 'publico')
    .eq('storage_path', asset.storage_path);
  if (existing.error) throw existing.error;
  if (existing.data[0]) return existing.data[0].id;

  const copy = await client.storage
    .from('biblioteca')
    .copy(asset.storage_path, asset.storage_path, { destinationBucket: 'publico' });
  if (copy.error) throw copy.error;

  return (await saveRow('media_assets', { ...asset, bucket: 'publico' })).id;
}
