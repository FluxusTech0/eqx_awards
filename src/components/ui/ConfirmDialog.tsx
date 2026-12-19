import { CircleHelp, TriangleAlert } from 'lucide-react';
import { useEffect, useRef, useSyncExternalStore, type MouseEvent } from 'react';
import { Button } from './Button';
import { answerConfirm, currentConfirm, subscribeConfirm, type ConfirmRequest } from './confirmStore';

function cancel() {
  answerConfirm(false);
}

function accept() {
  answerConfirm(true);
}

function handleBackdrop(event: MouseEvent<HTMLDialogElement>) {
  if (event.target === event.currentTarget) cancel();
}

function Dialog({ title, message, confirmLabel, danger }: ConfirmRequest) {
  const ref = useRef<HTMLDialogElement>(null);
  const Icon = danger ? TriangleAlert : CircleHelp;

  // <dialog> nativo: prende o foco, fecha com Esc e fica por cima até em tela cheia.
  useEffect(() => {
    ref.current?.showModal?.();
  }, []);

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-message"
      onCancel={cancel}
      onClick={handleBackdrop}
      className={`m-auto w-[min(26rem,92vw)] rounded-3xl border bg-panel p-0 text-center text-white backdrop:bg-black/75 backdrop:backdrop-blur-sm motion-safe:animate-pop ${
        danger ? 'border-red-500/50 shadow-[0_0_60px_-15px_#ef4444]' : 'border-gold/50 shadow-[0_0_60px_-15px_var(--color-gold)]'
      }`}
    >
      <div className="space-y-4 p-6">
        <span
          aria-hidden
          className={`mx-auto grid size-16 place-content-center rounded-full ${
            danger ? 'bg-red-500/15 text-red-300' : 'bg-gold/15 text-gold'
          }`}
        >
          <Icon className="size-8" />
        </span>
        <h2 id="confirm-title" className="text-2xl break-words">
          {title}
        </h2>
        <p id="confirm-message" className="text-muted break-words">
          {message}
        </p>
        {/* "Cancelar" vem primeiro: recebe o foco, e um Enter sem querer não apaga nada */}
        <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={cancel}
            autoFocus
            className="rounded-full border border-white/25 px-6 py-3 font-semibold transition hover:border-gold hover:text-gold"
          >
            Cancelar
          </button>
          <Button type="button" onClick={accept} className={danger ? '!bg-red-600 !text-white' : ''}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

/** Fica montado uma vez no app e mostra o pedido de confirmação da vez. */
export function ConfirmDialog() {
  const request = useSyncExternalStore(subscribeConfirm, currentConfirm);
  return request ? <Dialog key={request.id} {...request} /> : null;
}
