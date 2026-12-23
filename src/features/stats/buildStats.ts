import type { HallEdition } from '../hall/buildHall';

// A mesma disputa mudou de nome ao longo dos anos.
const SAME_CATEGORY: Record<string, string> = {
  'melhor frase': 'frase do ano',
  'melhor frase sem sentido': 'melhor frase non sense',
  'melhor pensamento analitico (antigo pensamento contemporaneo)': 'melhor pensamento contemporaneo',
};

export function categoryKey(name: string) {
  const plain = name.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
  return SAME_CATEGORY[plain] ?? plain;
}

export interface Winning {
  year: number;
  category: string;
  name: string;
  phrase: string | null;
  votes: number;
  total: number;
  /** parte dos votos da categoria, de 0 a 1 */
  share: number;
}

export interface Duel {
  key: string;
  /** o nome usado na edição mais recente */
  name: string;
  years: { year: number; winners: Winning[] }[];
  /** maior parte dos votos entre os campeões de todos os anos */
  best: number;
  /** quem levou esta disputa em mais de um ano */
  repeat: { name: string; times: number }[];
}

export interface Medalist {
  key: string;
  name: string;
  byYear: Record<number, number>;
  total: number;
}

export interface Stats {
  years: number[];
  categories: number;
  votes: number;
  phrases: number;
  medals: Medalist[];
  landslide: Winning | undefined;
  tightest: Winning | undefined;
  duels: Duel[];
}

/** Tudo sai do que o Hall da Fama já mostra: nada de vencedor ou voto não revelado. */
export function buildStats(editions: HallEdition[]): Stats {
  const ordered = [...editions].sort((a, b) => a.year - b.year);
  const medals = new Map<string, Medalist>();
  const duels = new Map<string, Duel>();
  const champions = new Map<string, Map<string, { name: string; times: number }>>();
  const phrases = new Set<string>();
  const counted: Winning[] = [];
  let categories = 0;
  let votes = 0;

  for (const edition of ordered) {
    for (const category of edition.categories) {
      categories += 1;
      const total = category.votes.reduce((sum, v) => sum + v.votes, 0);
      votes += total;
      const key = categoryKey(category.name);
      const duel = duels.get(key) ?? { key, name: category.name, years: [], best: 0, repeat: [] };
      duel.name = category.name;
      duels.set(key, duel);
      const winners: Winning[] = [];

      for (const nominee of category.nominees.filter((n) => n.isWinner)) {
        const received = category.votes.find((v) => v.id === nominee.id)?.votes ?? 0;
        const winning: Winning = {
          year: edition.year,
          category: category.name,
          name: nominee.name,
          phrase: nominee.description,
          votes: received,
          total,
          share: total ? received / total : 0,
        };
        winners.push(winning);
        if (total) counted.push(winning);
        duel.best = Math.max(duel.best, winning.share);
        if (nominee.description) phrases.add(nominee.description);

        // jogos e momentos premiados não entram no quadro de pessoas
        if (!nominee.isPerson) continue;
        const medal = medals.get(nominee.person) ?? { key: nominee.person, name: nominee.name, byYear: {}, total: 0 };
        medal.name = nominee.name;
        medal.byYear[edition.year] = (medal.byYear[edition.year] ?? 0) + 1;
        medal.total += 1;
        medals.set(nominee.person, medal);

        const seen = champions.get(key) ?? new Map<string, { name: string; times: number }>();
        const champion = seen.get(nominee.person) ?? { name: nominee.name, times: 0 };
        champion.times += 1;
        seen.set(nominee.person, champion);
        champions.set(key, seen);
      }
      if (winners.length > 0) duel.years.push({ year: edition.year, winners });
    }
  }

  const byShare = [...counted].sort((a, b) => b.share - a.share || b.year - a.year);

  return {
    years: ordered.map((e) => e.year),
    categories,
    votes,
    phrases: phrases.size,
    medals: [...medals.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)),
    landslide: byShare[0],
    tightest: byShare[byShare.length - 1],
    // só há o que comparar quando a disputa aconteceu em mais de um ano
    duels: [...duels.values()]
      .filter((d) => d.years.length > 1)
      .map((d) => ({ ...d, repeat: [...(champions.get(d.key)?.values() ?? [])].filter((c) => c.times > 1) }))
      .sort((a, b) => b.years.length - a.years.length || a.name.localeCompare(b.name)),
  };
}
