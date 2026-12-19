import { buildSlices } from '../src/features/hall/chart';
import { expect, test } from 'vitest';
import { buildHall } from '../src/features/hall/buildHall';

test('não mostra rascunho, vencedor não revelado nem indicados antes de arquivar', () => {
  const data = (status: string) =>
    ({
      events: [{ id: 'e', name: 'E', year: 2026, status }],
      categories: [
        { id: 'c', event_id: 'e', name: 'MVP', is_active: true },
        { id: 'd', event_id: 'e', name: 'Treta', is_active: true },
      ],
      nominees: [
        { id: 'a', category_id: 'c', name: 'Ana' },
        { id: 'b', category_id: 'c', name: 'Bia' },
        { id: 'x', category_id: 'd', name: 'Xis' },
      ],
      // como um admin recebe: inclui o resultado ainda não revelado de "Treta"
      results: [
        { category_id: 'c', nominee_id: 'b', revealed_at: '2026-12-20' },
        { category_id: 'd', nominee_id: 'x', revealed_at: null },
      ],
      urls: new Map(),
    }) as unknown as Parameters<typeof buildHall>[0];
  const names = (status: string) =>
    buildHall(data(status)).flatMap((e) =>
      e.categories.flatMap((c) => c.nominees.map((n) => `${n.name}:${n.isWinner}`)),
    );

  expect(buildHall(data('archived'))[0]!.awards).toMatchObject([{ name: 'Bia', categories: ['MVP'] }]);
  expect(names('draft')).toEqual([]);
  expect(names('voting_open')).toEqual([]);
  expect(names('voting_closed')).toEqual(['Bia:true']);
  expect(names('ceremony')).toEqual(['Bia:true']);
  expect(names('archived')).toEqual(['Bia:true', 'Ana:false', 'Xis:false']);
});

test('fatias do gráfico somam o total e começam onde a anterior terminou', () => {
  const vote = (id: string, votes: number) => ({ id, name: id, description: null, votes });
  const slices = buildSlices([vote('a', 3), vote('b', 1)]);
  expect(slices.map((s) => [s.start, s.share])).toEqual([[0, 0.75], [0.75, 0.25]]);
  expect(buildSlices([vote('a', 0)])[0]!.share).toBe(0);
});
