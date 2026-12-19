import { Howl, Howler } from 'howler';
import { useEffect, useRef, useState } from 'react';
import type { Scene } from './scene';

export type AudioStatus = 'silent' | 'loading' | 'playing' | 'error';

/**
 * Toca os sons da cena. Cada cena nova interrompe a anterior, então nunca há sobreposição.
 * Devolve a situação do som, para o apresentador saber se está saindo.
 */
export function useSceneAudio(scene: Scene | null, enabled: boolean): AudioStatus {
  const playing = useRef<Howl[]>([]);
  const cue = scene?.audioCue;
  const sounds = scene?.sounds.join('|') ?? '';
  const loop = scene?.loop ?? false;
  const paused = scene?.paused ?? false;
  const [report, setReport] = useState<{ cue?: string; status: AudioStatus }>({ status: 'loading' });

  useEffect(() => {
    if (!enabled || !sounds) return;
    const failed = () => setReport({ cue, status: 'error' });
    const howls = sounds.split('|').map(
      (src) =>
        new Howl({
          src: [src],
          loop,
          onplay: () => setReport({ cue, status: 'playing' }),
          onloaderror: failed,
          onplayerror: failed,
        }),
    );
    howls.forEach((howl) => howl.play());
    playing.current = howls;

    return () => {
      howls.forEach((howl) => howl.unload());
      playing.current = [];
    };
  }, [cue, sounds, loop, enabled]);

  useEffect(() => {
    for (const howl of playing.current) {
      if (paused) howl.pause();
      else if (!howl.playing()) howl.play();
    }
    // só reage ao botão de pausa
  }, [paused]);

  useEffect(() => {
    Howler.volume((scene?.volume ?? 80) / 100);
    Howler.mute(scene?.muted ?? false);
  }, [scene?.volume, scene?.muted]);

  if (!sounds) return 'silent';
  // o aviso de uma cena anterior não vale para a atual
  return report.cue === cue ? report.status : 'loading';
}
