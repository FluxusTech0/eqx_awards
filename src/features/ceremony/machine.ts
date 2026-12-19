// Roteiro da cerimônia. Ações fora de hora são ignoradas: clique duplo não dispara nada duas vezes.

export type Screen = 'waiting' | 'opening' | 'category' | 'nominees' | 'suspense' | 'envelope' | 'winner' | 'finale';

export interface CeremonyState {
  screen: Screen;
  /** categoria atual */
  index: number;
  /** muda a cada repetição, para reiniciar animação e áudio */
  run: number;
  /** suspense que revela sozinho ao fim do tempo */
  auto: boolean;
  muted: boolean;
  paused: boolean;
  volume: number;
}

export type CeremonyAction =
  | { type: 'start' }
  | { type: 'next'; total: number }
  | { type: 'previous' }
  | { type: 'showNominees' }
  | { type: 'suspense'; auto: boolean }
  | { type: 'reveal'; index: number }
  | { type: 'unveil' }
  | { type: 'replay' }
  | { type: 'togglePause' }
  | { type: 'toggleMute' }
  | { type: 'volume'; volume: number }
  | { type: 'restart' };

export function initialState(volume = 80): CeremonyState {
  return { screen: 'waiting', index: 0, run: 0, auto: false, muted: false, paused: false, volume };
}

function goTo(state: CeremonyState, screen: Screen, index = state.index): CeremonyState {
  return { ...state, screen, index, auto: false, paused: false };
}

export function ceremonyReducer(state: CeremonyState, action: CeremonyAction): CeremonyState {
  const { screen, index } = state;

  switch (action.type) {
    case 'start':
      return screen === 'waiting' ? goTo(state, 'opening', 0) : state;
    case 'next':
      if (screen === 'waiting' || screen === 'finale') return state;
      if (screen === 'opening') return goTo(state, action.total ? 'category' : 'finale', 0);
      return index + 1 < action.total
        ? goTo(state, 'category', index + 1)
        : goTo(state, 'finale');
    case 'previous':
      if (screen === 'waiting' || screen === 'opening') return state;
      if (screen === 'finale') return goTo(state, 'category');
      return index > 0 ? goTo(state, 'category', index - 1) : goTo(state, 'opening', 0);
    case 'showNominees':
      return screen === 'category' ? goTo(state, 'nominees') : state;
    case 'suspense':
      return screen === 'nominees' ? { ...goTo(state, 'suspense'), auto: action.auto } : state;
    case 'reveal':
      // o índice evita revelar na categoria errada se o roteiro andou durante a gravação
      return screen === 'suspense' && index === action.index ? goTo(state, 'envelope') : state;
    case 'unveil':
      return screen === 'envelope' ? goTo(state, 'winner') : state;
    case 'replay':
      // repetir o vencedor começa de novo pela carta
      return { ...state, screen: screen === 'winner' ? 'envelope' : screen, run: state.run + 1, paused: false };
    case 'togglePause':
      return { ...state, paused: !state.paused };
    case 'toggleMute':
      return { ...state, muted: !state.muted };
    case 'volume':
      return { ...state, volume: action.volume };
    case 'restart':
      return { ...initialState(state.volume), muted: state.muted, run: state.run + 1 };
  }
}
