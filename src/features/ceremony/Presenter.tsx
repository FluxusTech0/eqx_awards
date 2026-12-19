import { confirmAction } from '../../components/ui/confirmStore';
import {
  LogOut,
  Maximize,
  PartyPopper,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SkipBack,
  SkipForward,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useMemo, useReducer, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router';
import { OscarIcon } from '../../components/ui/OscarIcon';
import { Button } from '../../components/ui/Button';
import { Message } from '../../components/ui/feedback';
import { saveRow, useRefresh } from '../../lib/crud';
import { errorMessage } from '../../lib/errors';
import { requireSupabase } from '../../lib/supabase';
import { ActionButton } from './ActionButton';
import { ENVELOPE_MS } from './Envelope';
import { ceremonyReducer, initialState, type CeremonyState } from './machine';
import { buildScene, type CeremonyData } from './scene';
import { Stage } from './Stage';
import { useSceneAudio } from './useSceneAudio';

const SECONDARY =
  'flex items-center gap-2 rounded-full border border-white/20 px-3 py-1.5 font-semibold transition hover:-translate-y-0.5 hover:border-gold hover:text-gold disabled:pointer-events-none disabled:opacity-35';

// verdadeiro depois de um tempo sem mexer o mouse ou o teclado
function useIdle(after: number) {
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    let timer = setTimeout(() => setIdle(true), after);
    function wake() {
      setIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), after);
    }
    window.addEventListener('pointermove', wake);
    window.addEventListener('keydown', wake);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pointermove', wake);
      window.removeEventListener('keydown', wake);
    };
  }, [after]);

  return idle;
}

async function publishResult(categoryId: string) {
  const { error } = await requireSupabase().rpc('reveal_category', { p_category_id: categoryId });
  if (error) throw error;
}

// Mantém a posição se a janela de controle for recarregada.
function restore(key: string, volume: number, total: number): CeremonyState {
  try {
    const saved = sessionStorage.getItem(key);
    const state = saved ? (JSON.parse(saved) as CeremonyState) : null;
    // categorias podem ter sido removidas desde que a posição foi salva
    if (state && state.index < total) return state;
  } catch {
    // estado salvo inválido: começa do zero
  }
  return initialState(volume);
}

export function Presenter({ data }: { data: CeremonyData }) {
  const { event, categories } = data;
  const storageKey = `ceremony:${event.id}`;
  const [state, dispatch] = useReducer(ceremonyReducer, undefined, () =>
    restore(storageKey, event.default_volume, categories.length),
  );
  // Ensaio ligado por padrão: publicar um resultado não tem volta.
  // Lembrado ao recarregar, para não voltar ao ensaio no meio do evento.
  const rehearsalKey = `${storageKey}:rehearsal`;
  const [rehearsal, setRehearsal] = useState(() => sessionStorage.getItem(rehearsalKey) !== 'false');
  const [error, setError] = useState('');
  const revealing = useRef(false);
  const refresh = useRefresh();

  const scene = useMemo(() => buildScene(state, data), [state, data]);
  const audio = useSceneAudio(scene, true);
  const idle = useIdle(4000);

  const category = categories[state.index];
  const winners = data.results.filter((r) => r.category_id === category?.id);
  const missing = categories.filter((c) => !data.results.some((r) => r.category_id === c.id));
  const { screen } = state;

  useEffect(() => {
    sessionStorage.setItem(storageKey, JSON.stringify(state));
  }, [state, storageKey]);

  async function reveal() {
    if (revealing.current || !category) return;
    revealing.current = true;
    setError('');
    const { index } = state;
    try {
      if (!rehearsal) {
        await publishResult(category.id);
        await refresh('category_results');
      }
      dispatch({ type: 'reveal', index });
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      revealing.current = false;
    }
  }

  // Suspense automático: revela sozinho ao fim do tempo configurado.
  const revealRef = useRef(reveal);
  useEffect(() => {
    revealRef.current = reveal;
  });
  const counting = screen === 'suspense' && state.auto && !state.paused;
  useEffect(() => {
    if (!counting) return;
    const timer = setTimeout(() => void revealRef.current(), event.suspense_seconds * 1000);
    return () => clearTimeout(timer);
  }, [counting, state.index, event.suspense_seconds]);

  // a carta termina de abrir e o vencedor aparece sozinho
  useEffect(() => {
    if (screen !== 'envelope') return;
    const timer = setTimeout(() => dispatch({ type: 'unveil' }), ENVELOPE_MS);
    return () => clearTimeout(timer);
  }, [screen, state.run]);

  async function start() {
    setError('');
    try {
      if (!rehearsal && event.status === 'voting_closed') {
        await saveRow('events', { status: 'ceremony' }, event.id);
        await refresh('events');
      }
      dispatch({ type: 'start' });
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  async function archive() {
    const accepted = await confirmAction({
      title: 'Arquivar a edição?',
      message: 'Ela vai para o Hall da Fama e todos os indicados ficam públicos.',
      confirmLabel: 'Arquivar',
    });
    if (!accepted) return;
    try {
      await saveRow('events', { status: 'archived' }, event.id);
      await refresh('events');
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
  function toggleRehearsal(changed: ChangeEvent<HTMLInputElement>) {
    setRehearsal(changed.target.checked);
    sessionStorage.setItem(rehearsalKey, String(changed.target.checked));
  }
  function changeVolume(changed: ChangeEvent<HTMLInputElement>) {
    dispatch({ type: 'volume', volume: Number(changed.target.value) });
  }
  function previous() {
    dispatch({ type: 'previous' });
  }
  function next() {
    dispatch({ type: 'next', total: categories.length });
  }
  function showNominees() {
    dispatch({ type: 'showNominees' });
  }
  function revealWithSuspense() {
    dispatch({ type: 'suspense', auto: true });
  }
  function revealWinner() {
    void reveal();
  }
  function replay() {
    dispatch({ type: 'replay' });
  }
  function togglePause() {
    dispatch({ type: 'togglePause' });
  }
  function toggleMute() {
    dispatch({ type: 'toggleMute' });
  }
  async function restart() {
    const accepted = await confirmAction({
      title: 'Reiniciar a apresentação?',
      message: 'A cerimônia volta para a tela de espera.',
      confirmLabel: 'Reiniciar',
      danger: true,
    });
    if (accepted) dispatch({ type: 'restart' });
  }

  const running = screen !== 'waiting';
  const inCategory = running && screen !== 'opening' && screen !== 'finale';
  const isLast = state.index + 1 >= categories.length;

  // O botão grande acompanha o roteiro: sempre mostra o que fazer agora.
  const steps = {
    waiting: { icon: Play, label: 'Iniciar abertura', hint: 'Sobem as cortinas, toca a música de abertura e aparece a sua frase.', onClick: start },
    opening: { icon: SkipForward, label: 'Primeira categoria', hint: 'Começa o primeiro prêmio da noite.', onClick: next },
    category: { icon: Users, label: 'Exibir indicados', hint: 'Mostra quem está concorrendo.', onClick: showNominees },
    nominees: {
      icon: OscarIcon,
      label: 'Revelar vencedor',
      hint: `Toca o suspense por ${event.suspense_seconds}s, a carta abre e mostra quem venceu.`,
      onClick: revealWithSuspense,
      disabled: winners.length === 0,
    },
    suspense: {
      icon: OscarIcon,
      label: 'Revelar agora',
      hint: 'A carta sai sozinha ao fim do suspense.',
      onClick: revealWinner,
      disabled: winners.length === 0,
    },
    envelope: { icon: OscarIcon, label: 'Abrindo a carta…', hint: 'O vencedor aparece sozinho em instantes.', onClick: replay, disabled: true },
    winner: isLast
      ? { icon: PartyPopper, label: 'Encerrar a noite', hint: 'Vai para a tela de encerramento.', onClick: next }
      : { icon: SkipForward, label: 'Próxima categoria', hint: `A seguir: ${categories[state.index + 1]?.name}.`, onClick: next },
    finale: null,
  }[screen];

  return (
    <main className="flex h-screen flex-col bg-black">
      <div className="relative min-h-0 flex-1">
        <Stage scene={scene} />
      </div>

      {rehearsal && (
        <p className="absolute top-3 left-3 z-40 rounded-full border border-amber-400/60 bg-black/70 px-3 py-1 text-xs text-amber-300">
          ENSAIO
        </p>
      )}

      {/* os botões esmaecem com o mouse parado, para não disputar com o palco */}
      <div
        className={`z-40 shrink-0 space-y-2 border-t border-gold/15 px-4 py-3 text-center transition-opacity duration-700 hover:opacity-100 focus-within:opacity-100 ${idle && running ? 'opacity-30' : 'opacity-100'}`}
      >
        {error && <Message tone="error">{error}</Message>}
        {running && (
          <p role="status" className={`text-xs ${audio === 'error' ? 'text-red-300' : 'text-muted'}`}>
            {state.muted
              ? '🔇 Som silenciado'
              : state.paused
                ? '⏸ Áudio pausado'
                : audio === 'silent'
                  ? 'Nenhuma música escolhida para esta etapa'
                  : audio === 'error'
                    ? 'Não foi possível tocar o áudio. Confira o arquivo e clique em “Repetir”.'
                    : audio === 'playing'
                      ? '♪ Música desta etapa iniciada'
                      : 'Carregando o áudio…'}
          </p>
        )}
        {!running && missing.length > 0 && (
          <p className="text-sm text-amber-300">
            Sem vencedor (defina em Votação): {missing.map((c) => c.name).join(', ')}.
          </p>
        )}
        {inCategory && (
          <p className="text-sm text-muted">
            {state.index + 1}/{categories.length} · {category?.name}
          </p>
        )}

        {steps ? (
          <ActionButton {...steps} />
        ) : (
          !rehearsal &&
          event.status !== 'archived' && (
            <Button type="button" onClick={archive}>
              Arquivar edição no Hall da Fama
            </Button>
          )
        )}

        <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
          <button type="button" className={SECONDARY} onClick={previous} disabled={!running || screen === 'opening'}>
            <SkipBack aria-hidden className="size-4" />
            Voltar
          </button>
          <button type="button" className={SECONDARY} onClick={next} disabled={!running || screen === 'finale'}>
            <SkipForward aria-hidden className="size-4" />
            Pular categoria
          </button>
          <button type="button" className={SECONDARY} onClick={replay} disabled={!running}>
            <Repeat aria-hidden className="size-4" />
            Repetir
          </button>
          <button type="button" className={SECONDARY} onClick={togglePause}>
            {state.paused ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />}
            {state.paused ? 'Retomar áudio' : 'Pausar áudio'}
          </button>
          <button type="button" className={SECONDARY} onClick={toggleMute}>
            {state.muted ? <VolumeX aria-hidden className="size-4" /> : <Volume2 aria-hidden className="size-4" />}
            {state.muted ? 'Ligar som' : 'Silenciar'}
          </button>
          <label className="flex items-center gap-2">
            Volume
            <input type="range" min={0} max={100} value={state.volume} onChange={changeVolume} />
          </label>
          <button type="button" className={SECONDARY} onClick={toggleFullscreen}>
            <Maximize aria-hidden className="size-4" />
            Tela cheia
          </button>
          <button type="button" className={`${SECONDARY} text-red-300`} onClick={restart} disabled={!running}>
            <RotateCcw aria-hidden className="size-4" />
            Reiniciar
          </button>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={rehearsal} onChange={toggleRehearsal} />
            Ensaio
          </label>
          <Link to="/admin/cerimonia" className={SECONDARY}>
            <LogOut aria-hidden className="size-4" />
            Sair
          </Link>
        </div>
        {!rehearsal && <p className="text-xs text-red-300">Ao vivo: cada revelação fica pública no Hall da Fama.</p>}
      </div>
    </main>
  );
}
