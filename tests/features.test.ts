import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { parseForm, toLocalInput } from '../src/components/ui/fields';
import { EMPTY_FILTER, filterPhrases } from '../src/features/library/filterPhrases';
import { validateFile } from '../src/features/media/api';
import type { PhrasesRow } from '../src/lib/database.types';
import { errorMessage } from '../src/lib/errors';

test('converte os campos do formulário', () => {
  const form = new FormData();
  form.set('name', '  MVP ');
  form.set('order', '3');
  form.set('tags', 'a, b,, ');
  form.set('empty', '');
  form.set('when', '2026-12-20T18:30');
  const values = parseForm(
    [
      { name: 'name', label: '' },
      { name: 'order', label: '', type: 'number' },
      { name: 'tags', label: '', type: 'tags' },
      { name: 'empty', label: '', type: 'select' },
      { name: 'when', label: '', type: 'datetime' },
      { name: 'active', label: '', type: 'checkbox' },
    ],
    form,
  );
  expect(values).toMatchObject({ name: 'MVP', order: 3, tags: ['a', 'b'], empty: null, active: false });
  expect(toLocalInput(values.when as string)).toBe('2026-12-20T18:30');
});

test('filtra frases ignorando acentos', () => {
  const base = { context: null, description: null, tags: [], is_favorite: false, related_category: null };
  const phrases = [
    { ...base, id: '1', text: 'Ninguém escuta', author_name: 'João', year: 2026 },
    { ...base, id: '2', text: 'Só mais cinco minutos', author_name: 'Pedro', year: 2025, is_favorite: true },
  ] as unknown as PhrasesRow[];
  const ids = (filter: object) => filterPhrases(phrases, { ...EMPTY_FILTER, ...filter }).map((p) => p.id);

  expect(ids({ search: 'ninguem' })).toEqual(['1']);
  expect(ids({ year: '2025' })).toEqual(['2']);
  expect(ids({ author: 'João', favoritesOnly: true })).toEqual([]);
});

test('valida formato e tamanho de arquivo', () => {
  const MB = 1024 * 1024;
  expect(validateFile({ type: 'image/png', size: MB })).toBeNull();
  expect(validateFile({ type: 'image/png', size: 6 * MB })).toContain('5 MB');
  expect(validateFile({ type: 'audio/mpeg', size: 6 * MB })).toBeNull();
  expect(validateFile({ type: 'image/svg+xml', size: 1 })).toContain('Formato');
});

test('traduz erros do banco', () => {
  expect(errorMessage({ code: '23503', message: 'fk' })).toContain('em uso');
  expect(errorMessage({ code: '23001', message: 'fk' })).toContain('em uso');
  expect(errorMessage({ code: 'P0001', message: 'EVENT_LOCKED' })).toContain('travado');
});

test('toda recusa do banco tem mensagem em português', () => {
  // caminho a partir da raiz: no ambiente jsdom a URL do arquivo não é "file:"
  const folder = 'supabase/migrations';
  const codes = readdirSync(folder).flatMap((file) =>
    [...readFileSync(`${folder}/${file}`, 'utf8').matchAll(/raise exception '([A-Z_]+)'/g)].map((m) => m[1]!),
  );
  expect(codes.length).toBeGreaterThan(10);
  expect(codes.filter((code) => errorMessage({ message: code }) === code)).toEqual([]);
});
