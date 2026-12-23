// Gera src/lib/database.types.ts a partir das migrations: npm run types
import { writeFileSync } from 'node:fs';
import { createDatabase } from './supabase-stub.mjs';

const TS = {
  uuid: 'string', text: 'string', timestamptz: 'string', date: 'string',
  int4: 'number', int8: 'number', bool: 'boolean', _text: 'string[]', event_status: 'EventStatus',
};

const db = await createDatabase();
const { rows } = await db.query(`
  select table_name, column_name, udt_name, is_nullable, column_default
  from information_schema.columns where table_schema = 'public'
  order by table_name, ordinal_position
`);

const tables = Map.groupBy(rows, (row) => row.table_name);
const pascal = (name) => name.replace(/(^|_)(\w)/g, (_m, _s, c) => c.toUpperCase());
const type = (c) => TS[c.udt_name] + (c.is_nullable === 'YES' ? ' | null' : '');

let out = `// Gerado por scripts/gen-types.mjs. Não edite à mão.

export type EventStatus = 'draft' | 'voting_open' | 'voting_closed' | 'ceremony' | 'archived';
`;

for (const [table, columns] of tables) {
  out += `\nexport type ${pascal(table)}Row = {\n`;
  out += columns.map((c) => `  ${c.column_name}: ${type(c)};\n`).join('');
  out += '};\n';
}

out += `
type Table<Row> = { Row: Row; Insert: Partial<Row>; Update: Partial<Row>; Relationships: [] };
type NoArgs = Record<never, never>;

export type Database = {
  public: {
    Tables: {
${[...tables.keys()].map((t) => `      ${t}: Table<${pascal(t)}Row>;\n`).join('')}    };
    Views: Record<never, never>;
    Functions: {
      is_admin: { Args: NoArgs; Returns: boolean };
      delete_test_event: { Args: { p_event_id: string }; Returns: undefined };
      current_voter: { Args: NoArgs; Returns: { id: string; display_name: string }[] };
      category_nominees: {
        Args: { p_category_id: string };
        Returns: { id: string; name: string; description: string | null; image_media_id: string | null; kind: 'phrase' | 'moment' | null; context: string | null; happened_on: string | null }[];
      };
      hall_results: {
        Args: NoArgs;
        Returns: { category_id: string; nominee_id: string; name: string; description: string | null; votes_count: number }[];
      };
      phrase_archive: {
        Args: NoArgs;
        Returns: { id: string; text: string; author_name: string | null; year: number }[];
      };
      list_clips: {
        Args: NoArgs;
        Returns: { id: string; title: string; game: string; url: string }[];
      };
      list_voters: { Args: NoArgs; Returns: { id: string; display_name: string }[] };
      claim_code: { Args: { p_participant_id: string; p_code: string }; Returns: undefined };
      generate_code: { Args: { p_participant_id: string }; Returns: string };
      add_admin: { Args: { p_email: string }; Returns: undefined };
      cast_vote: { Args: { p_category_id: string; p_nominee_id: string }; Returns: undefined };
      get_tally: {
        Args: { p_event_id: string };
        Returns: { category_id: string; nominee_id: string; votes_count: number }[];
      };
      close_voting: { Args: { p_event_id: string }; Returns: undefined };
      set_winner: { Args: { p_category_id: string; p_nominee_id: string }; Returns: undefined };
      reveal_category: { Args: { p_category_id: string }; Returns: undefined };
      get_vote_stats: {
        Args: { p_event_id: string };
        Returns: { total_votes: number; total_voters: number }[];
      };
    };
    Enums: { event_status: EventStatus };
    CompositeTypes: Record<never, never>;
  };
};
`;

writeFileSync(new URL('../src/lib/database.types.ts', import.meta.url), out);
