import { expect, test } from 'vitest';
import { buildBackup, filterEdition, type BackupData } from '../src/features/backup/buildBackup';
import { crc32 } from '../src/features/backup/zip';
import { buildDocument, buildSheets } from '../src/features/backup/tables';
import { makeXlsx } from '../src/features/backup/xlsx';

test('organiza cada edição na sua pasta, com indicados, vencedor e votos', () => {
  const data = {
    settings: [],
    events: [{ id: 'e', year: 2026, name: 'Premiação Ção' }],
    categories: [{ id: 'c', event_id: 'e' }],
    nominees: [{ id: 'n1', category_id: 'c' }, { id: 'n2', category_id: 'c' }],
    participants: [],
    phrases: [],
    media: [{ id: 'm', bucket: 'publico', storage_path: 'a/b.png' }],
    results: [{ category_id: 'c', nominee_id: 'n1' }],
    tally: [{ nominee_id: 'n1', votes_count: 3 }],
  } as unknown as BackupData;
  const files = new Map(buildBackup(data, new Date(0)).map((f) => [f.path, f.content]));

  const [category] = JSON.parse(files.get('edicoes/2026-premiacao-cao/categorias.json')!);
  expect(category.indicados.map((n: { vencedor: boolean; votos: number | null }) => [n.vencedor, n.votos])).toEqual([
    [true, 3],
    [false, null],
  ]);
  expect(JSON.parse(files.get('midias/indice.json')!)[0].arquivo).toBe('midias/arquivos/publico/a/b.png');
});

test('soma de verificação do zip segue o padrão CRC-32', () => {
  expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
});

test('as tabelas trazem o vencedor e viram uma planilha', () => {
  const data = {
    settings: [],
    events: [{ id: 'e', year: 2026, name: 'Ed', status: 'archived', ceremony_at: null }],
    categories: [{ id: 'c', event_id: 'e', name: 'MVP' }],
    nominees: [{ id: 'n', category_id: 'c', name: '=1+1', description: null }],
    participants: [],
    phrases: [],
    media: [],
    results: [{ category_id: 'c', nominee_id: 'n' }],
    tally: [{ nominee_id: 'n', votes_count: 2 }],
  } as unknown as BackupData;
  const { tables, charts } = buildSheets(data);
  expect(tables.find((t) => t.title === 'Indicados e votos')!.rows).toEqual([[2026, 'MVP', '=1+1', '—', 2, 'Sim']]);
  expect(makeXlsx(tables, '#d4af37').size).toBeGreaterThan(1000);
  expect(charts.map((c) => [c.title, c.slices[0]!.share])).toEqual([['MVP', 1]]);
  expect(buildDocument(data).filter((item) => item.kind === 'chart')).toHaveLength(1);
  expect(tables.find((t) => t.title === 'Ganhadores')!.rows).toEqual([[2026, 'MVP', '=1+1', '—', 2, '100%']]);
});

test('escolher uma edição deixa as outras de fora', () => {
  const data = {
    events: [{ id: 'a', year: 2025 }, { id: 'b', year: 2026 }],
    categories: [{ id: 'ca', event_id: 'a' }, { id: 'cb', event_id: 'b' }],
    nominees: [{ id: 'na', category_id: 'ca' }, { id: 'nb', category_id: 'cb' }],
    phrases: [{ id: 'p', year: 2025 }, { id: 'q', year: 2026 }],
    results: [{ category_id: 'ca' }, { category_id: 'cb' }],
    tally: [{ nominee_id: 'na' }, { nominee_id: 'nb' }],
  } as unknown as BackupData;
  const only = filterEdition(data, 'b');
  expect([only.events, only.categories, only.nominees, only.phrases, only.results, only.tally].map((l) => l.length)).toEqual([
    1, 1, 1, 1, 1, 1,
  ]);
});
