// @vitest-environment node
import { expect, test } from 'vitest';
import { createDatabase } from '../../scripts/supabase-stub.mjs';

test('totais importados aparecem no Hall sem criar votos', async () => {
  const db = await createDatabase();
  await db.exec(`
    insert into events (id, name, year) values ('10000000-0000-0000-0000-000000000000', 'Antiga', 2020);
    insert into categories (id, event_id, name)
      values ('20000000-0000-0000-0000-000000000000', '10000000-0000-0000-0000-000000000000', 'Frase');
    insert into nominees (id, category_id, name, imported_votes)
      values ('30000000-0000-0000-0000-000000000000', '20000000-0000-0000-0000-000000000000', 'Ana', 7);
    insert into category_results values
      ('20000000-0000-0000-0000-000000000000', '30000000-0000-0000-0000-000000000000', 7, now());
    update events set status = 'archived';
  `);
  const { rows } = await db.query('select votes_count::int as votes from hall_results()');
  expect(rows).toEqual([{ votes: 7 }]);
}, 60000);
