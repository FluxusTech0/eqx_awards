import { useLayoutEffect, useRef, type ReactNode } from 'react';

/**
 * Ocupa o espaço que sobra no palco e, se o conteúdo for maior, reduz até caber.
 * Numa projeção não existe barra de rolagem.
 */
export function FitBox({ children }: { children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const box = outer.current;
    const content = inner.current;
    if (!box || !content || typeof ResizeObserver === 'undefined') return;
    // offsetHeight ignora transform: a medida não muda com a própria redução nem com as animações
    const observer = new ResizeObserver(() => {
      const scale = Math.min(1, box.clientHeight / content.offsetHeight);
      content.style.transform = `scale(${scale})`;
    });
    observer.observe(box);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={outer} className="min-h-0 w-full flex-1">
      <div ref={inner} className="flex origin-top flex-col items-center">
        {children}
      </div>
    </div>
  );
}
