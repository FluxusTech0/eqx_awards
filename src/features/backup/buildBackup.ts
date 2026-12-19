// Organiza os dados em pastas. Função pura: não consulta o banco.
import type {
  AppSettingsRow,
  CategoriesRow,
  CategoryResultsRow,
  EventsRow,
  MediaAssetsRow,
  NomineesRow,
  ParticipantsRow,
  PhrasesRow,
} from '../../lib/database.types';
import { slug } from '../../lib/download';

export interface BackupData {
  settings: AppSettingsRow[];
  events: EventsRow[];
  categories: CategoriesRow[];
  nominees: NomineesRow[];
  participants: ParticipantsRow[];
  phrases: PhrasesRow[];
  media: MediaAssetsRow[];
  results: CategoryResultsRow[];
  /** totais por indicado, só de edições com a votação encerrada */
  tally: { nominee_id: string; votes_count: number }[];
  /** participação por edição */
  stats?: { event_id: string; total_votes: number; total_voters: number }[];
}

export interface BackupFile {
  path: string;
  content: string;
}

export const mediaPath = (asset: Pick<MediaAssetsRow, 'bucket' | 'storage_path'>) =>
  `midias/arquivos/${asset.bucket}/${asset.storage_path}`;

const README = `BACKUP DA PREMIAÇÃO

resumo.json                 quando foi gerado e quantos itens tem
site/configuracoes.json     nome, textos, cores e edição ativa
pessoas/participantes.json  participantes
biblioteca/frases.json      frases e acontecimentos
edicoes/<ano>-<nome>/       edicao.json e categorias.json (indicados, vencedores e votos)
midias/indice.json          lista das imagens e músicas
midias/arquivos/            os arquivos em si, se você marcou a opção

NÃO entram: quem votou em quem (é secreto), os códigos de acesso e as contas de administrador.
ATENÇÃO: os vencedores aparecem aqui mesmo antes de revelados. Não compartilhe.
`;

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

/** Só uma edição: suas categorias, indicados, votos e frases. O resto continua completo. */
export function filterEdition(data: BackupData, eventId: string): BackupData {
  const events = data.events.filter((e) => e.id === eventId);
  const categories = data.categories.filter((c) => c.event_id === eventId);
  const categoryIds = new Set(categories.map((c) => c.id));
  const nominees = data.nominees.filter((n) => categoryIds.has(n.category_id));
  const nomineeIds = new Set(nominees.map((n) => n.id));
  const phraseIds = new Set(nominees.map((n) => n.phrase_id));

  return {
    ...data,
    events,
    categories,
    nominees,
    results: data.results.filter((r) => categoryIds.has(r.category_id)),
    tally: data.tally.filter((t) => nomineeIds.has(t.nominee_id)),
    stats: data.stats?.filter((s) => s.event_id === eventId),
    phrases: data.phrases.filter((p) => p.year === events[0]?.year || phraseIds.has(p.id)),
  };
}

export function buildBackup(data: BackupData, now: Date): BackupFile[] {
  const { settings, events, categories, nominees, participants, phrases, media, results, tally } = data;
  const votes = new Map(tally.map((row) => [row.nominee_id, Number(row.votes_count)]));

  const editions = events.flatMap((event) => {
    const folder = `edicoes/${event.year}-${slug(event.name) || event.id}`;
    const own = categories
      .filter((category) => category.event_id === event.id)
      .map((category) => ({
        ...category,
        indicados: nominees
          .filter((nominee) => nominee.category_id === category.id)
          .map((nominee) => ({
            ...nominee,
            votos: votes.get(nominee.id) ?? null,
            vencedor: results.some((r) => r.category_id === category.id && r.nominee_id === nominee.id),
          })),
        resultados: results.filter((r) => r.category_id === category.id),
      }));
    return [
      { path: `${folder}/edicao.json`, content: json(event) },
      { path: `${folder}/categorias.json`, content: json(own) },
    ];
  });

  const summary = {
    versao: 1,
    geradoEm: now.toISOString(),
    totais: {
      edicoes: events.length,
      categorias: categories.length,
      indicados: nominees.length,
      participantes: participants.length,
      frases: phrases.length,
      midias: media.length,
    },
  };

  return [
    { path: 'LEIA-ME.txt', content: README },
    { path: 'resumo.json', content: json(summary) },
    { path: 'site/configuracoes.json', content: json(settings[0] ?? null) },
    { path: 'pessoas/participantes.json', content: json(participants) },
    { path: 'biblioteca/frases.json', content: json(phrases) },
    ...editions,
    {
      path: 'midias/indice.json',
      content: json(media.map((asset) => ({ ...asset, arquivo: mediaPath(asset) }))),
    },
  ];
}
