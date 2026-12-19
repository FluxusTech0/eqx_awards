// O backup em forma de tabelas e gráficos, para Excel, Word e PDF. Funções puras.
import { buildSlices, formatShare, type Slice } from '../hall/chart';
import type { BackupData } from './buildBackup';

export interface Table {
  title: string;
  columns: string[];
  /** largura relativa de cada coluna */
  widths: number[];
  rows: (string | number)[][];
}

export interface Chart {
  title: string;
  subtitle: string;
  slices: Slice[];
}

export type Item =
  | { kind: 'heading'; text: string; level: 1 | 2; newPage?: boolean }
  | { kind: 'table'; table: Table }
  | { kind: 'chart'; chart: Chart };

const STATUS = {
  draft: 'Rascunho',
  voting_open: 'Votação aberta',
  voting_closed: 'Votação encerrada',
  ceremony: 'Cerimônia',
  archived: 'Arquivada',
};
const yes = (value: boolean) => (value ? 'Sim' : 'Não');
const date = (value: string | null | undefined) => (value ? new Date(value).toLocaleString('pt-BR') : '—');

/** Junta, para cada edição, as categorias com indicados, votos e vencedores. Mais nova primeiro. */
function editions({ events, categories, nominees, results, tally, stats = [] }: BackupData) {
  const votes = new Map(tally.map((row) => [row.nominee_id, Number(row.votes_count)]));
  const winners = new Set(results.map((r) => r.nominee_id));

  return [...events]
    .sort((a, b) => b.year - a.year)
    .map((event) => {
      const own = categories
        .filter((category) => category.event_id === event.id)
        .map((category) => {
          const list = nominees.filter((n) => n.category_id === category.id);
          const total = list.reduce((sum, n) => sum + (votes.get(n.id) ?? 0), 0);
          const rows = list
            .map((n) => ({
              id: n.id,
              name: n.name,
              description: n.description,
              person: n.participant_id ?? n.name,
              votes: votes.get(n.id),
              share: total ? (votes.get(n.id) ?? 0) / total : 0,
              isWinner: winners.has(n.id),
            }))
            .sort((a, b) => Number(b.isWinner) - Number(a.isWinner) || (b.votes ?? 0) - (a.votes ?? 0));
          return { category, rows, total };
        });

      const awards = new Map<string, { name: string; categories: string[] }>();
      for (const { category, rows } of own) {
        for (const row of rows.filter((r) => r.isWinner)) {
          const entry = awards.get(row.person) ?? { name: row.name, categories: [] };
          entry.categories.push(category.name);
          awards.set(row.person, entry);
        }
      }

      return {
        event,
        categories: own,
        stats: stats.find((s) => s.event_id === event.id),
        awards: [...awards.values()].sort((a, b) => b.categories.length - a.categories.length),
      };
    });
}

type Edition = ReturnType<typeof editions>[number];

/** "Nome 2026", sem repetir o ano quando o nome já o traz. */
const editionTitle = ({ name, year }: Edition['event']) => (name.includes(String(year)) ? name : `${name} ${year}`);

const summaryRow = ({ event, categories, stats }: Edition) => [
  event.year,
  event.name,
  STATUS[event.status],
  date(event.ceremony_at),
  categories.length,
  categories.reduce((sum, c) => sum + c.rows.length, 0),
  stats?.total_votes ?? '—',
  stats?.total_voters ?? '—',
];
const SUMMARY = {
  title: 'Resumo das edições',
  columns: ['Ano', 'Nome', 'Situação', 'Cerimônia', 'Categorias', 'Indicados', 'Votos', 'Votantes'],
  widths: [1, 2.6, 2, 2.2, 1.4, 1.3, 1, 1.3],
};

const winnerRows = ({ event, categories }: Edition) =>
  categories.flatMap(({ category, rows }) => {
    const winners = rows.filter((r) => r.isWinner);
    if (winners.length === 0) return [[event.year, category.name, 'Sem vencedor', '—', '—', '—']];
    return winners.map((w) => [
      event.year,
      category.name,
      w.name,
      w.description ?? '—',
      w.votes ?? '—',
      w.votes === undefined ? '—' : formatShare(w.share),
    ]);
  });
const WINNERS = {
  title: 'Ganhadores',
  columns: ['Ano', 'Categoria', 'Quem venceu', 'Frase', 'Votos', '%'],
  widths: [1, 2.2, 1.8, 3.4, 1, 1],
};

const awardRows = ({ event, awards }: Edition) =>
  awards.map((a) => [event.year, a.name, a.categories.length, a.categories.join(', ')]);
const AWARDS = { title: 'Mais premiados', columns: ['Ano', 'Nome', 'Prêmios', 'Categorias'], widths: [1, 2, 1.2, 4] };

/** Gráfico só quando há votos contados. */
function charts({ event, categories }: Edition): Chart[] {
  return categories
    .filter((c) => c.total > 0)
    .map(({ category, rows }) => ({
      title: category.name,
      subtitle: editionTitle(event),
      slices: buildSlices(rows.map((r) => ({ id: r.id, name: r.name, description: r.description, votes: r.votes ?? 0 }))),
    }));
}

/** Listas que não pertencem a uma edição específica. */
function generalTables({ settings, events, participants, phrases, media }: BackupData): Table[] {
  const site = settings[0];
  return [
    {
      title: 'Participantes',
      columns: ['Nome', 'Pode votar', 'Tem código'],
      widths: [3, 1, 1],
      rows: participants.map((p) => [p.display_name, yes(p.can_vote), yes(p.has_code)]),
    },
    {
      title: 'Frases e momentos',
      columns: ['Ano', 'Tipo', 'Texto', 'Autor', 'Categoria'],
      widths: [0.8, 1.2, 4, 1.6, 1.8],
      rows: [...phrases]
        .sort((a, b) => b.year - a.year)
        .map((p) => [
          p.year,
          p.kind === 'moment' ? 'Momento' : 'Frase',
          p.text,
          p.author_name ?? '—',
          p.related_category ?? '—',
        ]),
    },
    {
      title: 'Imagens e músicas',
      columns: ['Arquivo', 'Tipo', 'Tamanho (KB)', 'Uso'],
      widths: [3, 1.6, 1.2, 1.4],
      rows: media.map((m) => [m.file_name, m.mime_type, Math.ceil(m.size_bytes / 1024), m.purpose]),
    },
    {
      title: 'Configurações',
      columns: ['Item', 'Valor'],
      widths: [1, 3],
      rows: site
        ? [
            ['Nome da premiação', site.site_name],
            ['Frase do topo', site.tagline],
            ['Apresentação', site.intro_text ?? '—'],
            ['Cor principal', site.primary_color],
            ['Edição ativa', events.find((e) => e.id === site.active_event_id)?.name ?? '—'],
          ]
        : [],
    },
  ];
}

/** Planilha: uma aba por assunto, com todas as edições escolhidas, e os gráficos à parte. */
export function buildSheets(data: BackupData): { tables: Table[]; charts: Chart[] } {
  const list = editions(data);
  const nomineeRows = list.flatMap(({ event, categories }) =>
    categories.flatMap(({ category, rows }) => {
      if (rows.length === 0) return [[event.year, category.name, '—', '—', '—', 'Não']];
      return rows.map((r) => [event.year, category.name, r.name, r.description ?? '—', r.votes ?? '—', yes(r.isWinner)]);
    }),
  );
  return {
    tables: [
      { ...SUMMARY, rows: list.map(summaryRow) },
      { ...WINNERS, rows: list.flatMap(winnerRows) },
      {
        title: 'Indicados e votos',
        columns: ['Ano', 'Categoria', 'Indicado', 'Frase', 'Votos', 'Venceu'],
        widths: [1, 2.2, 1.8, 3.4, 1, 1.1],
        rows: nomineeRows,
      },
      { ...AWARDS, rows: list.flatMap(awardRows) },
      ...generalTables(data),
    ],
    charts: list.flatMap(charts),
  };
}

/** Word e PDF: contam a história de cada edição, uma categoria de cada vez. */
export function buildDocument(data: BackupData): Item[] {
  const table = (value: Table): Item => ({ kind: 'table', table: value });
  const heading = (text: string, level: 1 | 2, newPage = false): Item => ({ kind: 'heading', text, level, newPage });

  const perEdition = editions(data).flatMap((edition): Item[] => {
    const { event, categories, stats } = edition;
    const byTitle = new Map(charts(edition).map((chart) => [chart.title, chart]));
    return [
      heading(editionTitle(event), 1, true),
      table({
        title: 'Dados da edição',
        columns: ['Item', 'Valor'],
        widths: [1, 3],
        rows: [
          ['Situação', STATUS[event.status]],
          ['Votação', `${date(event.voting_starts_at)} até ${date(event.voting_ends_at)}`],
          ['Cerimônia', date(event.ceremony_at)],
          ['Categorias', categories.length],
          ['Votos / votantes', stats ? `${stats.total_votes} / ${stats.total_voters}` : '—'],
          ['Texto de abertura', event.opening_text ?? '—'],
          ['Texto de encerramento', event.closing_text ?? '—'],
        ],
      }),
      heading(WINNERS.title, 2),
      table({ ...WINNERS, rows: winnerRows(edition) }),
      ...(edition.awards.length > 0 ? [heading(AWARDS.title, 2), table({ ...AWARDS, rows: awardRows(edition) })] : []),
      ...categories.flatMap(({ category, rows }): Item[] => {
        const chart = byTitle.get(category.name);
        return [
          heading(category.name, 1, true),
          ...(chart ? [{ kind: 'chart', chart } as const] : []),
          table({
            title: category.name,
            columns: ['Indicado', 'Frase', 'Votos', '%'],
            widths: [2, 4, 1, 1],
            rows: rows.map((r) => [
              `${r.isWinner ? '★ ' : ''}${r.name}`,
              r.description ?? '—',
              r.votes ?? '—',
              r.votes === undefined ? '—' : formatShare(r.share),
            ]),
          }),
        ];
      }),
    ];
  });

  const general = generalTables(data).flatMap((value, index): Item[] => [
    heading(value.title, 2, index === 0),
    table(value),
  ]);
  // o resumo abre o documento, na capa
  const cover = [heading(SUMMARY.title, 2), table({ ...SUMMARY, rows: editions(data).map(summaryRow) })];
  return [...cover, ...perEdition, ...general];
}
