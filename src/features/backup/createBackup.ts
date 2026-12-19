// Busca tudo o que o admin pode ler e baixa o .zip. O banco continua aplicando o RLS.
import type { Database } from '../../lib/database.types';
import { downloadBlob, slug } from '../../lib/download';
import { requireSupabase } from '../../lib/supabase';
import { buildBackup, filterEdition, mediaPath, type BackupData } from './buildBackup';
import { buildSheets } from './tables';
import { makeZip, type ZipEntry } from './zip';
import { canvasBytes } from '../export/images';
import { drawChart } from '../hall/exportChart';

type Tables = Database['public']['Tables'];
const PAGE = 1000;

/** O Supabase devolve no máximo 1000 linhas por vez: um backup não pode parar aí. */
async function fetchAll<T extends keyof Tables>(table: T, keys: string[]): Promise<Tables[T]['Row'][]> {
  const rows: Tables[T]['Row'][] = [];
  for (let start = 0; ; start += PAGE) {
    // mesmo cast de lib/crud.ts: o supabase-js não resolve tabela genérica
    let query = requireSupabase()
      .from(table as 'phrases')
      .select('*')
      .range(start, start + PAGE - 1);
    for (const key of keys) query = query.order(key as 'id');
    const { data, error } = await query;
    if (error) throw error;
    rows.push(...(data as unknown as Tables[T]['Row'][]));
    if (data.length < PAGE) return rows;
  }
}

async function fetchTally(eventId: string) {
  const { data, error } = await requireSupabase().rpc('get_tally', { p_event_id: eventId });
  if (error) throw error;
  return data;
}

async function fetchStats(eventId: string) {
  const { data, error } = await requireSupabase().rpc('get_vote_stats', { p_event_id: eventId });
  if (error) throw error;
  return data.map((row) => ({ event_id: eventId, ...row }));
}

export interface BackupReport {
  fileName: string;
  files: number;
  /** arquivos que não puderam ser baixados */
  missing: string[];
}

/** `eventId` vazio traz todas as edições. */
export async function fetchBackupData(eventId = ''): Promise<BackupData> {
  const [settings, events, categories, nominees, participants, phrases, media, results] = await Promise.all([
    fetchAll('app_settings', ['id']),
    fetchAll('events', ['year']),
    fetchAll('categories', ['display_order', 'id']),
    fetchAll('nominees', ['display_order', 'id']),
    fetchAll('participants', ['display_name', 'id']),
    fetchAll('phrases', ['created_at', 'id']),
    fetchAll('media_assets', ['created_at', 'id']),
    fetchAll('category_results', ['category_id', 'nominee_id']),
  ]);
  const closed = events.filter((e) => e.status !== 'draft' && e.status !== 'voting_open');
  const tally = (await Promise.all(closed.map((e) => fetchTally(e.id)))).flat();
  const stats = (await Promise.all(events.map((e) => fetchStats(e.id)))).flat();
  const data = { settings, events, categories, nominees, participants, phrases, media, results, tally, stats };
  return eventId ? filterEdition(data, eventId) : data;
}

export function backupName(now: Date, year?: number) {
  const pad = (n: number) => String(n).padStart(2, '0');
  const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return `backup-premiacao-${year ? `${year}-` : ''}${day}-${pad(now.getHours())}h${pad(now.getMinutes())}`;
}

export async function createBackup(includeFiles: boolean, eventId = ''): Promise<BackupReport> {
  const data = await fetchBackupData(eventId);
  const { media } = data;
  const now = new Date();
  const encoder = new TextEncoder();
  const entries: ZipEntry[] = buildBackup(data, now).map(({ path, content }) => ({
    path,
    data: encoder.encode(content),
  }));

  // um PNG por categoria votada
  for (const chart of buildSheets(data).charts) {
    const image = await canvasBytes(drawChart(chart), 'image/png');
    entries.push({ path: `graficos/${slug(chart.subtitle)}/${slug(chart.title) || 'grafico'}.png`, data: image });
  }

  const missing: string[] = [];
  if (includeFiles) {
    // um de cada vez: não sobrecarrega a conexão nem o plano gratuito
    for (const asset of media) {
      const file = await requireSupabase().storage.from(asset.bucket).download(asset.storage_path);
      if (file.error) missing.push(asset.file_name);
      else entries.push({ path: mediaPath(asset), data: new Uint8Array(await file.data.arrayBuffer()) });
    }
  }

  const fileName = `${backupName(now, eventId ? data.events[0]?.year : undefined)}.zip`;
  downloadBlob(makeZip(entries, now), fileName);
  return { fileName, files: entries.length, missing };
}
