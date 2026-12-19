import { expect, test } from 'vitest';
import { ceremonyReducer, initialState, type CeremonyAction } from '../src/features/ceremony/machine';
import { buildScene, type CeremonyData } from '../src/features/ceremony/scene';

const run = (...actions: CeremonyAction[]) => actions.reduce(ceremonyReducer, initialState());
const toNominees: CeremonyAction[] = [{ type: 'start' }, { type: 'next', total: 2 }, { type: 'showNominees' }];

test('clique duplo não repete transições', () => {
  const once = run(...toNominees, { type: 'suspense', auto: true });
  expect(ceremonyReducer(once, { type: 'suspense', auto: false })).toBe(once);
  expect(run({ type: 'reveal', index: 0 }).screen).toBe('waiting');
});

test('percorre as categorias até o encerramento e volta', () => {
  const end = run(...toNominees, { type: 'next', total: 2 }, { type: 'next', total: 2 });
  expect(end.screen).toBe('finale');
  expect(ceremonyReducer(end, { type: 'previous' })).toMatchObject({ screen: 'category', index: 1 });
});

test('revelação atrasada não afeta outra categoria', () => {
  const moved = run(...toNominees, { type: 'next', total: 2 }, { type: 'showNominees' }, { type: 'suspense', auto: false });
  expect(ceremonyReducer(moved, { type: 'reveal', index: 0 }).screen).toBe('suspense');
});

test('a cena só leva o vencedor na revelação e usa o áudio da categoria', () => {
  const data = {
    siteName: 'EQX',
    event: { name: 'E', year: 2026, suspense_audio_media_id: 'geral', winner_audio_media_id: 'vitoria' },
    categories: [{ id: 'c', name: 'MVP', suspense_audio_media_id: 'propria' }],
    nominees: [
      { id: 'a', category_id: 'c', name: 'Ana' },
      { id: 'b', category_id: 'c', name: 'Bia', participant_id: 'p', image_media_id: 'print' },
    ],
    participants: [{ id: 'p', avatar_media_id: 'rosto' }],
    results: [{ category_id: 'c', nominee_id: 'b' }],
    tally: [
      { category_id: 'c', nominee_id: 'a', votes_count: 1 },
      { category_id: 'c', nominee_id: 'b', votes_count: 19 },
    ],
    urls: new Map([['geral', '/g.mp3'], ['propria', '/p.mp3'], ['vitoria', '/v.mp3'], ['print', '/print.png'], ['rosto', '/rosto.png']]),
  } as unknown as CeremonyData;

  const nominees = run(...toNominees);
  const suspense = ceremonyReducer(nominees, { type: 'suspense', auto: false });
  expect(buildScene(nominees, data).winners).toEqual([]);
  // sem as colunas da migração 0006 a apresentação usa os valores padrão
  expect(buildScene(nominees, data)).toMatchObject({ nomineeAnimation: 'subir', nomineeSeconds: 4 });
  expect(buildScene(suspense, data)).toMatchObject({ winners: [], nominees: [], sounds: ['/p.mp3'], loop: true });

  const revealed = ceremonyReducer(suspense, { type: 'reveal', index: 0 });
  // a porcentagem só sai depois de revelar, e a música do suspense segue na carta
  expect(buildScene(suspense, data).percent).toBeNull();
  expect(buildScene(revealed, data)).toMatchObject({ screen: 'envelope', percent: 95, winners: [], sounds: ['/p.mp3'] });
  expect(buildScene(revealed, data).audioCue).toBe(buildScene(suspense, data).audioCue);
  const winner = buildScene(ceremonyReducer(revealed, { type: 'unveil' }), data);
  expect(winner.winners.map((w) => w.name)).toEqual(['Bia']);
  expect(winner.sounds).toEqual(['/v.mp3']);
  expect(winner.winners[0]).toMatchObject({ photoUrl: '/rosto.png', imageUrl: '/print.png' });
});
