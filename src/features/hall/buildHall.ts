import type {
  CategoriesRow,
  CategoryResultsRow,
  EventsRow,
  NomineesRow,
} from '../../lib/database.types';

export interface HallNominee {
  id: string;
  name: string;
  description: string | null;
  imageUrl?: string;
  isWinner: boolean;
  /** frase da biblioteca que deu origem à indicação */
  phraseId?: string | null;
  /** a mesma pessoa em categorias diferentes */
  person: string;
  /** participante cadastrado, e não um jogo ou um momento */
  isPerson?: boolean;
}

export interface HallVote {
  id: string;
  name: string;
  description: string | null;
  votes: number;
}

export interface HallEdition {
  id: string;
  name: string;
  year: number;
  categories: {
    id: string;
    name: string;
    description: string | null;
    icon: string | null;
    iconUrl: string | undefined;
    nominees: HallNominee[];
    /** contagem de votos; vazia enquanto o banco não a libera */
    votes: HallVote[];
  }[];
  /** quem ganhou na edição, do mais premiado ao menos */
  awards: { key: string; name: string; isPerson: boolean; categories: string[] }[];
}

interface HallData {
  events: EventsRow[];
  categories: CategoriesRow[];
  nominees: NomineesRow[];
  results: CategoryResultsRow[];
  urls: Map<string, string>;
  tally?: { category_id: string; nominee_id: string; name: string; description: string | null; votes_count: number }[];
}

function countAwards(categories: HallEdition['categories']): HallEdition['awards'] {
  const people = new Map<string, HallEdition['awards'][number]>();
  for (const category of categories) {
    for (const nominee of category.nominees.filter((n) => n.isWinner)) {
      const entry = people.get(nominee.person) ?? { key: nominee.person, name: nominee.name, isPerson: Boolean(nominee.isPerson), categories: [] };
      entry.categories.push(category.name);
      people.set(nominee.person, entry);
    }
  }
  return [...people.values()].sort((a, b) => b.categories.length - a.categories.length || a.name.localeCompare(b.name));
}

/**
 * Um admin logado recebe do banco mais do que o público (rascunhos e vencedores não revelados),
 * por isso os filtros daqui valem para qualquer visitante.
 */
export function buildHall({ events, categories, nominees, results, urls, tally = [] }: HallData): HallEdition[] {
  const winners = new Set(results.filter((r) => r.revealed_at).map((r) => r.nominee_id));

  return [...events]
    // Um resultado revelado vale mesmo que o status não tenha virado "ceremony".
    .filter((event) => event.status !== 'draft' && event.status !== 'voting_open')
    .sort((a, b) => b.year - a.year)
    .map((event) => ({
      id: event.id,
      name: event.name,
      year: event.year,
      categories: categories
        .filter((c) => c.event_id === event.id && c.is_active)
        .map((c) => ({
          id: c.id,
          name: c.name,
          description: c.description,
          icon: c.icon,
          iconUrl: c.image_media_id ? urls.get(c.image_media_id) : undefined,
          nominees: nominees
            .filter((n) => n.category_id === c.id)
            // Os demais indicados só aparecem depois que a edição é arquivada.
            .filter((n) => event.status === 'archived' || winners.has(n.id))
            .map((n) => ({
              id: n.id,
              name: n.name,
              description: n.description,
              imageUrl: n.image_media_id ? urls.get(n.image_media_id) : undefined,
              isWinner: winners.has(n.id),
              person: n.participant_id ?? n.name.trim().toLowerCase(),
              isPerson: Boolean(n.participant_id),
              phraseId: n.phrase_id,
            }))
            .sort((a, b) => Number(b.isWinner) - Number(a.isWinner)),
          votes: tally
            .filter((t) => t.category_id === c.id)
            .map((t) => ({ id: t.nominee_id, name: t.name, description: t.description, votes: Number(t.votes_count) })),
        }))
        .filter((c) => c.nominees.length > 0),
    }))
    .filter((edition) => edition.categories.length > 0)
    .map((edition) => ({ ...edition, awards: countAwards(edition.categories) }));
}
