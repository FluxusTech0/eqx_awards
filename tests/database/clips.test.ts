// @vitest-environment node
import { expect, test } from 'vitest';
import { createDatabase } from '../../scripts/supabase-stub.mjs';

const USER = '00000000-0000-0000-0000-000000000009';
const PERSON = '40000000-0000-0000-0000-000000000000';

test('cortes só aparecem para quem entrou com o código', async () => {
  const db = await createDatabase();
  await db.exec(`
    insert into auth.users (id) values ('${USER}');
    insert into participants (id, display_name) values ('${PERSON}', 'Ana');
    insert into clips (title, game, url) values ('Corte', 'Jogo', 'https://exemplo/1');
  `);
  const list = async () => (await db.query('select title from list_clips()')).rows;

  await db.exec('set role anon');
  await expect(list()).rejects.toThrow(/permission denied/);
  await expect(db.query('select * from clips')).rejects.toThrow(/permission denied/);

  // sessão anônima que ainda não digitou o código
  await db.exec(`reset role; set test.uid = '${USER}'; set role authenticated`);
  expect(await list()).toEqual([]);
  expect((await db.query('select * from clips')).rows).toEqual([]);

  await db.exec(`reset role; insert into voter_sessions (user_id, participant_id) values ('${USER}', '${PERSON}'); set role authenticated`);
  expect(await list()).toEqual([{ title: 'Corte' }]);

  // participante bloqueado perde o acesso
  await db.exec('reset role; update participants set can_vote = false; set role authenticated');
  expect(await list()).toEqual([]);
}, 60000);
