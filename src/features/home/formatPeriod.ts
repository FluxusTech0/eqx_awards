const format = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short' });

export function formatPeriod(start: string | null, end: string | null): string {
  if (start && end) return `De ${format.format(new Date(start))} até ${format.format(new Date(end))}`;
  if (end) return `Até ${format.format(new Date(end))}`;
  if (start) return `A partir de ${format.format(new Date(start))}`;
  return 'Período a definir';
}
