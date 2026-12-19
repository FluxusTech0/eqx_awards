import type { HallVote } from './buildHall';

const COLORS = ['#3b6fd8', '#d9431f', '#c97d00', '#15853a', '#9b0f9b', '#0b8599', '#c93a6c', '#5c7a0a'];
const format = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

export const formatShare = (share: number) => `${format.format(share * 100)}%`;
export const countLabel = (total: number) => `${total} ${total === 1 ? 'voto' : 'votos'}`;
export const voteLabel = (vote: HallVote) => (vote.description ? `“${vote.description}” — ${vote.name}` : vote.name);

export interface Slice extends HallVote {
  /** parte do total, de 0 a 1 */
  share: number;
  /** onde a fatia começa, também de 0 a 1 */
  start: number;
  color: string;
}

/** Fatias da pizza; a tela e a imagem exportada usam a mesma conta. */
export function buildSlices(votes: HallVote[]): Slice[] {
  const total = votes.reduce((sum, v) => sum + v.votes, 0);
  let start = 0;
  return votes.map((vote, index) => {
    const share = total ? vote.votes / total : 0;
    const slice = { ...vote, share, start, color: COLORS[index % COLORS.length]! };
    start += share;
    return slice;
  });
}

/** Posição do número dentro da fatia, em fração do raio a partir do centro. */
export function labelPosition({ start, share }: Slice) {
  const angle = (start + share / 2) * 2 * Math.PI;
  const distance = share > 0.999 ? 0 : 0.64;
  return { x: distance * Math.sin(angle), y: -distance * Math.cos(angle) };
}
