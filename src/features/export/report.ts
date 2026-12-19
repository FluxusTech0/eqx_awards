// O que o Word e o PDF mostram: a mesma informação que o Hall da Fama já libera.
import type { HallEdition } from '../hall/buildHall';

export interface ReportInfo {
  /** nome da premiação, vindo das configurações */
  siteName: string;
  tagline: string;
  /** cor principal, "#rrggbb" */
  color: string;
  edition: HallEdition;
}

export interface ReportRow {
  id: string;
  name: string;
  phrase: string | null;
  imageUrl: string | undefined;
  isWinner: boolean;
  /** ausente enquanto o banco não libera a contagem */
  votes: number | undefined;
  /** parte do total, de 0 a 1 */
  share: number;
}

/** Todos os indicados de uma categoria, vencedores primeiro e depois por votos. */
export function categoryRows({ nominees, votes }: HallEdition['categories'][number]): ReportRow[] {
  const total = votes.reduce((sum, v) => sum + v.votes, 0);
  const byId = new Map(nominees.map((n) => [n.id, n]));
  // em edição não arquivada, a contagem traz indicados que a lista pública ainda não traz
  const everyone = new Map([...votes, ...nominees].map((item) => [item.id, item]));

  return [...everyone.values()]
    .map(({ id, name, description }) => {
      const count = votes.find((v) => v.id === id)?.votes;
      return {
        id,
        name,
        phrase: description,
        imageUrl: byId.get(id)?.imageUrl,
        isWinner: byId.get(id)?.isWinner ?? false,
        votes: count,
        share: total ? (count ?? 0) / total : 0,
      };
    })
    .sort((a, b) => Number(b.isWinner) - Number(a.isWinner) || (b.votes ?? 0) - (a.votes ?? 0));
}
