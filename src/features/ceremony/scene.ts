// A cena é tudo o que a projeção precisa desenhar. Ela não consulta o banco:
// o vencedor só existe na janela compartilhada depois que o controle manda revelar.
import type {
  CategoriesRow,
  CategoryResultsRow,
  EventsRow,
  NomineesRow,
  ParticipantsRow,
} from '../../lib/database.types';
import type { CeremonyState, Screen } from './machine';

export interface SceneNominee {
  id: string;
  name: string;
  description: string | null;
  imageUrl?: string;
  /** foto da pessoa, usada na estatueta */
  photoUrl?: string;
}

export type NomineeAnimation = 'subir' | 'deslizar' | 'zoom' | 'girar';

export interface Scene {
  screen: Screen;
  /** identifica a cena: quando muda, animação e áudio recomeçam */
  cue: string;
  /** igual no suspense e na carta abrindo, para a música não recomeçar */
  audioCue: string;
  /** parte dos votos de quem venceu; null quando não há votos */
  percent: number | null;
  siteName: string;
  year: number;
  logoUrl?: string;
  backgroundUrl?: string;
  title: string;
  icon: string | null;
  text: string | null;
  nominees: SceneNominee[];
  winners: SceneNominee[];
  countdown: number;
  nomineeAnimation: NomineeAnimation;
  nomineeSeconds: number;
  confetti: boolean;
  sounds: string[];
  loop: boolean;
  volume: number;
  muted: boolean;
  paused: boolean;
}

export interface CeremonyData {
  siteName: string;
  logoUrl?: string;
  event: EventsRow;
  categories: CategoriesRow[];
  nominees: NomineesRow[];
  participants: ParticipantsRow[];
  results: CategoryResultsRow[];
  tally?: { category_id: string; nominee_id: string; votes_count: number }[];
  urls: Map<string, string | undefined>;
}

export function buildScene(state: CeremonyState, data: CeremonyData): Scene {
  const { event, categories, urls } = data;
  const category = categories[state.index];
  const url = (id: string | null | undefined) => (id ? urls.get(id) : undefined);
  const inCategory = !['waiting', 'opening', 'finale'].includes(state.screen);

  const nominees: SceneNominee[] = data.nominees
    .filter((n) => n.category_id === category?.id)
    .map((n) => {
      const person = data.participants.find((p) => p.id === n.participant_id);
      const imageUrl = url(n.image_media_id);
      return {
        id: n.id,
        name: n.name,
        description: n.description,
        imageUrl,
        // Sem avatar cadastrado, vale a imagem do próprio indicado.
        photoUrl: url(person?.avatar_media_id) ?? imageUrl,
      };
    });
  const winnerIds = new Set(
    data.results.filter((r) => r.category_id === category?.id).map((r) => r.nominee_id),
  );

  const votes = (data.tally ?? []).filter((t) => t.category_id === category?.id);
  const total = votes.reduce((sum, t) => sum + Number(t.votes_count), 0);
  const winnerVotes = Number(votes.find((t) => winnerIds.has(t.nominee_id))?.votes_count ?? 0);
  // só depois de "Revelar": antes disso a porcentagem entregaria o resultado
  const announced = state.screen === 'envelope' || state.screen === 'winner';
  const suspense = category?.suspense_audio_media_id ?? event.suspense_audio_media_id;

  const sounds: Record<Screen, (string | null | undefined)[]> = {
    waiting: [],
    opening: [event.opening_audio_media_id],
    category: [event.transition_audio_media_id],
    nominees: [],
    suspense: [suspense],
    envelope: [suspense],
    winner: [
      category?.winner_audio_media_id ?? event.winner_audio_media_id,
      category?.sfx_media_id,
      event.applause_audio_media_id,
    ],
    finale: [event.applause_audio_media_id],
  };

  const text: Partial<Record<Screen, string | null | undefined>> = {
    opening: event.opening_text,
    category: category?.presentation_text ?? category?.description,
    finale: event.closing_text,
  };

  return {
    screen: state.screen,
    cue: `${state.screen}:${state.index}:${state.run}`,
    audioCue: `${state.screen === 'envelope' ? 'suspense' : state.screen}:${state.index}:${state.run}`,
    percent: announced && total > 0 && winnerVotes > 0 ? Math.round((winnerVotes / total) * 100) : null,
    siteName: data.siteName,
    year: event.year,
    logoUrl: data.logoUrl,
    backgroundUrl: url((inCategory && category?.background_media_id) || event.background_media_id),
    title: inCategory ? (category?.name ?? '') : event.name,
    icon: inCategory ? (category?.icon ?? null) : null,
    text: text[state.screen] ?? null,
    nominees: state.screen === 'nominees' ? nominees : [],
    winners: state.screen === 'winner' ? nominees.filter((n) => winnerIds.has(n.id)) : [],
    countdown: event.countdown_seconds,
    // valores padrão enquanto a migração 0006 não é aplicada
    nomineeAnimation: (event.nominee_animation as NomineeAnimation | undefined) ?? 'subir',
    nomineeSeconds: event.nominee_seconds ?? 4,
    confetti: event.confetti_enabled,
    sounds: sounds[state.screen].map(url).filter((u): u is string => Boolean(u)),
    loop: state.screen === 'suspense' || state.screen === 'envelope',
    volume: state.volume,
    muted: state.muted,
    paused: state.paused,
  };
}
