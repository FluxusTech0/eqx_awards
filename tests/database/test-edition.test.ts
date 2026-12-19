// @vitest-environment node
import { expect, test } from 'vitest';
import { seed } from '../../scripts/demo-data.mjs';
import { createDatabase } from '../../scripts/supabase-stub.mjs';

const ADMIN = '00000000-0000-0000-0000-000000000001';

test('só o admin apaga, e só edição marcada como teste', async () => {
  const db = await createDatabase();
  await seed(db, new Map(), { adminId: ADMIN, adminEmail: 'a@b.c', voterCode: 'DEMO-2026' });
  const one = async <T>(sql: string) => (await db.query<T>(sql)).rows[0]!;
  const { id } = await one<{ id: string }>('select id from events where year = 2026');
  const remove = () => db.query('select delete_test_event($1)', [id]);
  const count = () =>
    one('select (select count(*)::int from events) e, (select count(*)::int from categories) c, (select count(*)::int from votes) v');

  await db.exec(`set test.uid = '${ADMIN}'`);
  await expect(remove()).rejects.toThrow('NOT_TEST_EVENT');

  await db.exec(`update events set is_test = true where year = 2026; set test.uid = ''`);
  await expect(remove()).rejects.toThrow('FORBIDDEN');
  expect(await count()).toEqual({ e: 2, c: 6, v: 30 });

  await db.exec(`set test.uid = '${ADMIN}'`);
  await remove();
  expect(await count()).toEqual({ e: 1, c: 2, v: 10 });
  const off = await one<{ n: number }>("select count(*)::int n from pg_trigger where tgname like '%_guard' and tgenabled <> 'O'");
  expect(off.n).toBe(0);
}, 60000);
