import { useId } from 'react';
import { STATUETTE_URL } from '../../lib/assets';

interface Props {
  name: string;
  photoUrl?: string;
}

// public/estatueta.webp (275x688); a foto de quem ganhou cobre a cabeça, centrada em (135, 42).
export function Statuette({ name, photoUrl }: Props) {
  const id = useId();

  return (
    <svg
      viewBox="0 -45 275 733"
      role="img"
      aria-label={`Estatueta de ${name}`}
      className="h-[46cqh] max-w-full overflow-visible drop-shadow-[0_0_35px_color-mix(in_srgb,var(--color-gold)_55%,transparent)]"
    >
      <image href={STATUETTE_URL} width="275" height="688" />
      {photoUrl && (
        <>
          <clipPath id={id}>
            <circle cx="135" cy="42" r="82" />
          </clipPath>
          <image
            href={photoUrl}
            x="53"
            y="-40"
            width="164"
            height="164"
            preserveAspectRatio="xMidYMid slice"
            clipPath={`url(#${id})`}
          />
          <circle cx="135" cy="42" r="83" fill="none" stroke="var(--color-gold)" strokeWidth="7" />
        </>
      )}
    </svg>
  );
}
