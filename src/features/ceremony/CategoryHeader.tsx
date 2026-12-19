/** Nome da categoria em destaque; o fundo escuro impede que suma sobre imagens claras. */
export function CategoryHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <header className="rounded-3xl border border-gold/50 bg-black/85 px-[5cqh] py-[1cqh] shadow-[0_0_60px_-15px_var(--color-gold)]">
      <h2 className="text-[9cqh] uppercase leading-tight text-gold">{title}</h2>
      <p className="text-[2.6cqh] uppercase tracking-[0.4em]">{subtitle}</p>
    </header>
  );
}
