// Substitui o window.confirm: quem precisa de uma confirmação aguarda a resposta do pop-up.

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel: string;
  /** ação que apaga ou não tem volta: botão vermelho */
  danger?: boolean;
}

interface Pending extends ConfirmRequest {
  id: number;
  resolve: (accepted: boolean) => void;
}

let current: Pending | null = null;
let lastId = 0;
const listeners = new Set<() => void>();

function publish(next: Pending | null) {
  current = next;
  listeners.forEach((listener) => listener());
}

export function confirmAction(request: ConfirmRequest): Promise<boolean> {
  // um pedido novo cancela o que ficou sem resposta
  current?.resolve(false);
  return new Promise((resolve) => publish({ ...request, id: ++lastId, resolve }));
}

export function answerConfirm(accepted: boolean) {
  const pending = current;
  if (!pending) return;
  publish(null);
  pending.resolve(accepted);
}

export function subscribeConfirm(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const currentConfirm = () => current;
