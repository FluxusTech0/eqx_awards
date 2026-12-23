import { expect, test } from 'vitest';
import type { HallEdition } from '../src/features/hall/buildHall';
import { buildWall, filterWall } from '../src/features/phrases/buildWall';

const nominee = (id: string, phraseId: string | null, isWinner: boolean) => ({
  id, phraseId, isWinner, name: 'Ana', description: 'Coração', person: 'ana',
});
const edition = {
  year: 2020,
  categories: [
    { name: 'Frase', nominees: [nominee('1', 'p1', true), nominee('2', null, false)] },
    { name: 'Outra', nominees: [nominee('3', 'p1', false)] },
  ],
} as unknown as HallEdition;

test('junta indicadas e o resto da lista sem repetir, e filtra sem ligar para acento', () => {
  const wall = buildWall([edition], [
    { id: 'p1', text: 'Coração', author_name: 'Ana', year: 2020 },
    { id: 'p2', text: 'Outra coisa', author_name: null, year: 2020 },
  ]);

  expect(wall).toMatchObject([
    { id: 'p1', status: 'champion', won: ['Frase'], lost: ['Outra'] },
    { id: 'p2', status: 'listed', author: 'Anônimo' },
  ]);
  expect(filterWall(wall, { search: 'coracao', author: '', year: 0, status: '' })).toHaveLength(1);
});
