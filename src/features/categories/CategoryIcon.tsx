import { OscarIcon } from '../../components/ui/OscarIcon';
import type { ActiveCategory } from '../home/useActiveEvent';

/** Imagem cadastrada; sem ela, o emoji; sem os dois, a estatueta. */
interface Props {
  category: Pick<ActiveCategory, 'icon' | 'iconUrl'>;
  className: string;
}

export function CategoryIcon({ category, className }: Props) {
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center overflow-hidden rounded-2xl border border-gold/30 bg-gold/10 text-gold ${className}`}
    >
      {category.iconUrl ? (
        <img src={category.iconUrl} alt="" className="size-full object-cover" />
      ) : category.icon ? (
        <span className="text-[1.8em] leading-none">{category.icon}</span>
      ) : (
        <OscarIcon className="h-[85%] w-auto" />
      )}
    </span>
  );
}
