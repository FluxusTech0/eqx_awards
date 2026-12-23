import type { HallEdition } from '../hall/buildHall';

export interface ArchivedPhrase {
  id: string;
  text: string;
  author_name: string | null;
  year: number;
}

export type Status = 'champion' | 'nominated' | 'listed';

export interface WallPhrase {
  id: string;
  text: string;
  author: string;
  year: number;
  status: Status;
  /** categorias em que venceu e em que só concorreu */
  won: string[];
  lost: string[];
}

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
// a mesma frase pode ter sido escrita com e sem "?" em categorias diferentes
const keyOf = (year: number, text: string) => `${year} ${plain(text).replace(/[^a-z0-9]/g, '')}`;

/** Junta o que concorreu (Hall da Fama) com o resto da lista de cada ano. */
export function buildWall(editions: HallEdition[], archive: ArchivedPhrase[]): WallPhrase[] {
  const wall = new Map<string, WallPhrase>();

  for (const edition of editions) {
    for (const category of edition.categories) {
      // só indicados vindos da biblioteca são frases; os outros são jogos, pessoas e momentos
      for (const n of category.nominees.filter((n) => n.phraseId && n.description)) {
        const entry = wall.get(keyOf(edition.year, n.description!)) ?? {
          id: n.phraseId!,
          text: n.description!,
          author: n.name,
          year: edition.year,
          status: 'nominated' as Status,
          won: [],
          lost: [],
        };
        if (n.isWinner) {
          entry.status = 'champion';
          entry.won.push(category.name);
        } else {
          entry.lost.push(category.name);
        }
        wall.set(keyOf(edition.year, entry.text), entry);
      }
    }
  }

  for (const phrase of archive) {
    const key = keyOf(phrase.year, phrase.text);
    if (wall.has(key)) continue;
    wall.set(key, {
      id: phrase.id,
      text: phrase.text,
      author: phrase.author_name ?? 'Anônimo',
      year: phrase.year,
      status: 'listed',
      won: [],
      lost: [],
    });
  }

  const order: Status[] = ['champion', 'nominated', 'listed'];
  return [...wall.values()].sort((a, b) => b.year - a.year || order.indexOf(a.status) - order.indexOf(b.status));
}

export interface WallFilter {
  search: string;
  author: string;
  year: number;
  status: Status | '';
}

export function filterWall(wall: WallPhrase[], { search, author, year, status }: WallFilter) {
  const term = plain(search.trim());
  return wall.filter(
    (p) =>
      (!author || p.author === author) &&
      (!year || p.year === year) &&
      (!status || p.status === status) &&
      (!term || plain(p.text).includes(term)),
  );
}
