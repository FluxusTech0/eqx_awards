// @vitest-environment node
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, test } from 'vitest';
import { createDatabase } from '../../scripts/supabase-stub.mjs';

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const ADMIN = id(1);
const ANA = id(2);
const BIA = id(3);
const OUTSIDER = id(4);
const PHONE = id(5);
const P_ANA = id(40);
const P_BIA = id(41);
const EVENT = id(10);
const CATEGORY = id(20);
const OTHER_CATEGORY = id(21);
const NOMINEE_A = id(30);
const NOMINEE_B = id(31);
const OTHER_NOMINEE = id(32);

let db: PGlite;
const codes: Record<string, string> = {};

async function as<T = Record<string, unknown>>(user: string | null, sql: string): Promise<T[]> {
  await db.exec(`set test.uid = '${user ?? ''}'; set role ${user ? 'authenticated' : 'anon'};`);
  try {
    return (await db.query<T>(sql)).rows;
  } finally {
    await db.exec('reset role');
  }
}

const vote = (user: string, nominee: string, category = CATEGORY) =>
  as(user, `select public.cast_vote('${category}', '${nominee}')`);

async function newCode(participant: string) {
  const rows = await as<{ code: string }>(ADMIN, `select public.generate_code('${participant}') as code`);
  return rows[0]?.code as string;
}

const claim = (user: string, participant: string, code: string) =>
  as(user, `select public.claim_code('${participant}', '${code}')`);

beforeAll(async () => {
  db = await createDatabase();

  await db.exec(`
    insert into auth.users (id, email, email_confirmed_at) values
      ('${ADMIN}', 'admin@teste.dev', now()), ('${ANA}', null, null), ('${BIA}', null, null),
      ('${OUTSIDER}', 'outro@teste.dev', now()), ('${PHONE}', null, null);
    insert into public.admins (user_id, email) values ('${ADMIN}', 'admin@teste.dev');
    insert into public.events (id, name, year) values ('${EVENT}', 'Awards', 2026);
    update public.app_settings set active_event_id = '${EVENT}';
    insert into public.categories (id, event_id, name) values
      ('${CATEGORY}', '${EVENT}', 'Melhor frase'), ('${OTHER_CATEGORY}', '${EVENT}', 'MVP');
    insert into public.nominees (id, category_id, name) values
      ('${NOMINEE_A}', '${CATEGORY}', 'A'), ('${NOMINEE_B}', '${CATEGORY}', 'B'),
      ('${OTHER_NOMINEE}', '${OTHER_CATEGORY}', 'C');
    insert into public.participants (id, display_name) values
      ('${P_ANA}', 'Ana'), ('${P_BIA}', 'Bia');
  `);

  for (const [session, participant] of [[ANA, P_ANA], [BIA, P_BIA]] as const) {
    codes[participant] = await newCode(participant);
    await claim(session, participant, codes[participant] as string);
  }
}, 60_000); // o banco em memória demora a subir com a máquina ocupada

describe('antes de abrir a votação', () => {
  test('não aceita voto', async () => {
    await expect(vote(ANA, NOMINEE_A)).rejects.toThrow('VOTING_CLOSED');
  });

  test('indicados ficam escondidos de quem não é admin', async () => {
    expect(await as(ANA, 'select * from public.nominees')).toHaveLength(0);
    expect(await as(ADMIN, 'select * from public.nominees')).toHaveLength(3);
  });
});

describe('votação aberta', () => {
  beforeAll(async () => {
    await as(ADMIN, `update public.events set status = 'voting_open' where id = '${EVENT}'`);
  });

  test('membro vota e troca o voto sem duplicar', async () => {
    await vote(ANA, NOMINEE_B);
    await vote(ANA, NOMINEE_A);
    expect(await as(ANA, 'select nominee_id from public.votes')).toEqual([{ nominee_id: NOMINEE_A }]);
  });

  test('sessão sem código, anônimo e indicado de outra categoria são recusados', async () => {
    await expect(vote(OUTSIDER, NOMINEE_A)).rejects.toThrow('NOT_ALLOWED');
    await expect(as(null, `select public.cast_vote('${CATEGORY}', '${NOMINEE_A}')`)).rejects.toThrow(
      'permission denied',
    );
    await expect(vote(BIA, OTHER_NOMINEE)).rejects.toThrow('INVALID_NOMINEE');
  });

  test('ninguém grava voto direto na tabela', async () => {
    const insert = `insert into public.votes (voter_id, category_id, nominee_id)
      values ('${BIA}', '${CATEGORY}', '${NOMINEE_A}')`;
    await expect(as(BIA, insert)).rejects.toThrow('permission denied');
  });

  test('votos e parciais são secretos até para o admin', async () => {
    expect(await as(BIA, 'select * from public.votes')).toHaveLength(0);
    expect(await as(ADMIN, 'select * from public.votes')).toHaveLength(0);
    await expect(as(ADMIN, `select * from public.get_tally('${EVENT}')`)).rejects.toThrow(
      'VOTING_NOT_CLOSED',
    );
  });

  test('conteúdo votado fica travado', async () => {
    await expect(as(ADMIN, `delete from public.nominees where id = '${NOMINEE_B}'`)).rejects.toThrow(
      'EVENT_LOCKED',
    );
    await expect(as(ADMIN, "update public.nominees set name = 'X'")).rejects.toThrow('EVENT_LOCKED');
    await expect(as(ADMIN, "update public.events set status = 'draft'")).rejects.toThrow(
      'EVENT_HAS_VOTES',
    );
  });

  test('respeita o prazo pelo relógio do banco', async () => {
    await db.exec("update public.events set voting_ends_at = now() - interval '1 minute'");
    await expect(vote(BIA, NOMINEE_A)).rejects.toThrow('VOTING_CLOSED');
    await db.exec('update public.events set voting_ends_at = null');
  });

  test('proíbe troca quando configurado', async () => {
    await db.exec('update public.events set allow_vote_change = false');
    await expect(vote(ANA, NOMINEE_B)).rejects.toThrow('ALREADY_VOTED');
    await db.exec('update public.events set allow_vote_change = true');
  });
});

describe('encerramento e revelação', () => {
  beforeAll(async () => {
    await vote(BIA, NOMINEE_B); // empate: 1 x 1
    await as(ADMIN, `select public.close_voting('${EVENT}')`);
  });

  test('não reabre depois de encerrada', async () => {
    await expect(as(ADMIN, "update public.events set status = 'voting_open'")).rejects.toThrow(
      'CANNOT_REOPEN_VOTING',
    );
    await expect(vote(ANA, NOMINEE_B)).rejects.toThrow('VOTING_CLOSED');
  });

  test('empate fica para o admin decidir', async () => {
    expect(await as(ADMIN, 'select * from public.category_results')).toHaveLength(0);
    await as(ADMIN, `select public.set_winner('${CATEGORY}', '${NOMINEE_B}')`);
    expect(await as(ADMIN, `select * from public.get_tally('${EVENT}')`)).toHaveLength(3);
  });

  test('resultado só aparece depois de revelado', async () => {
    expect(await as(null, 'select * from public.category_results')).toHaveLength(0);
    expect(await as(ANA, 'select * from public.category_results')).toHaveLength(0);
    await as(ADMIN, `select public.reveal_category('${CATEGORY}')`);
    // revelado continua só para o grupo: sem código, nada
    for (const user of [null, OUTSIDER]) {
      expect(await as(user, 'select * from public.category_results')).toHaveLength(0);
      expect(await as(user, 'select * from public.nominees')).toHaveLength(0);
    }
    expect(await as(ANA, 'select nominee_id from public.category_results')).toEqual([
      { nominee_id: NOMINEE_B },
    ]);
  });
});

describe('código de acesso', () => {
  test('só o admin gera, no formato esperado, e o hash não é legível', async () => {
    expect(codes[P_ANA]).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    await expect(as(ANA, `select public.generate_code('${P_ANA}')`)).rejects.toThrow('NOT_ALLOWED');
    await expect(as(ADMIN, 'select * from public.participant_codes')).rejects.toThrow('permission denied');
    await expect(as(ANA, 'select * from public.voter_sessions')).rejects.toThrow('permission denied');
  });

  test('código errado ou de outra pessoa é recusado', async () => {
    await expect(claim(PHONE, P_ANA, 'AAAA-AAAA')).rejects.toThrow('INVALID_CODE');
    await expect(claim(PHONE, P_ANA, codes[P_BIA] as string)).rejects.toThrow('INVALID_CODE');
  });

  test('outro aparelho é a mesma pessoa; código novo derruba os antigos', async () => {
    await claim(PHONE, P_ANA, (codes[P_ANA] as string).toLowerCase().replace('-', ' '));
    expect(await as(PHONE, 'select nominee_id from public.votes')).toEqual([{ nominee_id: NOMINEE_A }]);

    await newCode(P_ANA);
    expect(await as(PHONE, 'select * from public.votes')).toHaveLength(0);
    await expect(claim(PHONE, P_ANA, codes[P_ANA] as string)).rejects.toThrow('INVALID_CODE');
  });

  test('participante bloqueado não vota nem aparece na lista', async () => {
    await as(ADMIN, `update public.participants set can_vote = false where id = '${P_BIA}'`);
    expect(await as(null, 'select display_name from public.list_voters()')).toEqual([{ display_name: 'Ana' }]);
    expect(await as(BIA, 'select * from public.current_voter()')).toHaveLength(0);
  });

  test('só admin adiciona administrador, e a conta precisa existir', async () => {
    await expect(as(ANA, "select public.add_admin('outro@teste.dev')")).rejects.toThrow('NOT_ALLOWED');
    await expect(as(ADMIN, "select public.add_admin('ninguem@teste.dev')")).rejects.toThrow('USER_NOT_FOUND');
    await as(ADMIN, "select public.add_admin('OUTRO@teste.dev')");
    expect(await as(OUTSIDER, 'select public.is_admin() as ok')).toEqual([{ ok: true }]);
    await as(ADMIN, `delete from public.admins where user_id = '${OUTSIDER}'`);
  });
});

describe('vitrine de categorias', () => {
  test('só o grupo vê quem concorre, e ninguém lê os votos', async () => {
    const query = `select name from public.category_nominees('${CATEGORY}')`;
    await expect(as(null, query)).rejects.toThrow('permission denied');
    expect(await as(OUTSIDER, query)).toHaveLength(0);
    expect(await as(ADMIN, query)).toHaveLength(2);
    await expect(as(null, 'select * from public.votes')).rejects.toThrow('permission denied');
  });
});

describe('conteúdo administrativo', () => {
  test('usuário comum não altera configurações nem vira admin', async () => {
    await as(ANA, "update public.app_settings set site_name = 'Hackeado'");
    expect(await as(null, 'select site_name from public.app_settings')).toEqual([
      { site_name: 'Discord Awards' },
    ]);
    await expect(
      as(ANA, `insert into public.admins (user_id, email) values ('${ANA}', 'x')`),
    ).rejects.toThrow('permission denied');
    expect(await as(ANA, 'select * from public.phrases')).toHaveLength(0);
  });

  test('admin renomeia a premiação', async () => {
    await as(ADMIN, "update public.app_settings set site_name = 'EQX Awards'");
    expect(await as(null, 'select site_name from public.app_settings')).toEqual([
      { site_name: 'EQX Awards' },
    ]);
  });
});

describe('gráfico do Hall da Fama', () => {
  test('só conta categorias reveladas e não duplica com co-vencedores', async () => {
    await db.exec(`
      update public.events set status = 'ceremony' where id = '${EVENT}';
      delete from public.category_results;
      insert into public.category_results (category_id, nominee_id, votes_count, revealed_at) values
        ('${CATEGORY}', '${NOMINEE_A}', 1, now()), ('${CATEGORY}', '${NOMINEE_B}', 1, now()),
        ('${OTHER_CATEGORY}', '${OTHER_NOMINEE}', 0, null);
    `);
    await expect(as(null, 'select * from public.hall_results()')).rejects.toThrow('permission denied');
    await expect(as(null, 'select * from public.phrase_archive()')).rejects.toThrow('permission denied');
    expect(await as(OUTSIDER, 'select * from public.hall_results()')).toHaveLength(0);
    const rows = await as<{ nominee_id: string }>(ADMIN, 'select * from public.hall_results()');
    expect(rows.map((r) => r.nominee_id).sort()).toEqual([NOMINEE_A, NOMINEE_B]);
  });
});
