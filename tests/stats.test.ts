import { expect, test } from 'vitest';
import type { HallEdition } from '../src/features/hall/buildHall';
import { buildStats } from '../src/features/stats/buildStats';

const edition = (year: number, name: string, share: number): HallEdition => ({
  id: String(year),
  name: `Copa ${year}`,
  year,
  awards: [],
  categories: [
    {
      id: `c${year}`,
      name,
      description: null,
      icon: null,
      iconUrl: undefined,
      nominees: [{ id: `n${year}`, name: 'Ana', description: `frase ${year}`, isWinner: true, person: 'ana', isPerson: true }],
      votes: [
        { id: `n${year}`, name: 'Ana', description: null, votes: share },
        { id: 'x', name: 'Bia', description: null, votes: 10 - share },
      ],
    },
  ],
});

test('junta a categoria que mudou de nome e compara os anos', () => {
  const stats = buildStats([edition(2021, 'Frase do Ano', 6), edition(2020, 'Melhor Frase', 9)]);

  expect(stats.duels).toMatchObject([{ name: 'Frase do Ano', best: 0.9, repeat: [{ name: 'Ana', times: 2 }] }]);
  expect(stats.duels[0]!.years.map((y) => y.year)).toEqual([2020, 2021]);
  expect(stats.medals).toMatchObject([{ total: 2, byYear: { 2020: 1, 2021: 1 } }]);
  expect([stats.landslide!.year, stats.tightest!.year]).toEqual([2020, 2021]);
});
