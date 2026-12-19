import type { EventsRow } from '../../lib/database.types';

export type VotingState = 'not_open' | 'scheduled' | 'open' | 'ended';

/** Só para a interface. Quem decide de verdade é a função cast_vote, com o relógio do banco. */
export function votingState(
  event: Pick<EventsRow, 'status' | 'voting_starts_at' | 'voting_ends_at'>,
  now = new Date(),
): VotingState {
  if (event.status === 'draft') return 'not_open';
  if (event.status !== 'voting_open') return 'ended';
  if (event.voting_starts_at && now < new Date(event.voting_starts_at)) return 'scheduled';
  if (event.voting_ends_at && now > new Date(event.voting_ends_at)) return 'ended';
  return 'open';
}
