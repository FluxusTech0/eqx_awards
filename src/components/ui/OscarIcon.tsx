import { STATUETTE_URL } from '../../lib/assets';

/** A estatueta do prêmio, no lugar de um ícone de troféu. O tamanho vem de fora. */
export function OscarIcon({ className, label }: { className?: string; label?: string }) {
  return <img src={STATUETTE_URL} alt={label ?? ''} className={`shrink-0 object-contain ${className ?? ''}`} />;
}
