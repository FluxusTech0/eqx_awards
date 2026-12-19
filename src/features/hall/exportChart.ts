// Desenha o gráfico num <canvas> e baixa como PNG, sem biblioteca.
import { countLabel, formatShare, labelPosition, voteLabel, type Slice } from './chart';

const WIDTH = 1080;
const PAD = 70;
const RADIUS = 300;
const LINE = 40;
const TITLE_FONT = "600 56px Cinzel, 'Playfair Display', Georgia, serif";
const TEXT_FONT = '30px system-ui, sans-serif';
const STRONG_FONT = '600 30px system-ui, sans-serif';

/** Quebra o texto em linhas que cabem na largura, usando a fonte atual do contexto. */
function wrap(context: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (let word of text.split(/\s+/)) {
    const attempt = line ? `${line} ${word}` : word;
    if (context.measureText(attempt).width <= width) {
      line = attempt;
      continue;
    }
    if (line) lines.push(line);
    // palavra sozinha maior que a linha: corta no meio
    while (word.length > 1 && context.measureText(word).width > width) {
      let cut = word.length - 1;
      while (cut > 1 && context.measureText(word.slice(0, cut)).width > width) cut -= 1;
      lines.push(word.slice(0, cut));
      word = word.slice(cut);
    }
    line = word;
  }
  if (line) lines.push(line);
  return lines;
}

interface ChartImage {
  title: string;
  /** edição a que o gráfico pertence */
  subtitle: string;
  slices: Slice[];
}

function draw({ title, subtitle, slices }: ChartImage): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Este navegador não consegue gerar a imagem.');

  const gold = getComputedStyle(document.documentElement).getPropertyValue('--color-gold').trim() || '#d4af37';
  const textWidth = WIDTH - PAD * 2 - 200;

  context.font = TITLE_FONT;
  const titleLines = wrap(context, title, WIDTH - PAD * 2);
  context.font = TEXT_FONT;
  const legend = slices.map((slice) => ({ slice, lines: wrap(context, voteLabel(slice), textWidth) }));

  const pieTop = PAD + titleLines.length * 66 + 80;
  const legendTop = pieTop + RADIUS * 2 + 60;
  const legendHeight = legend.reduce((sum, item) => sum + item.lines.length * LINE + 28, 0);
  // mudar o tamanho zera o contexto: por isso as medidas vêm antes
  canvas.width = WIDTH;
  canvas.height = legendTop + legendHeight + PAD - 20;

  context.fillStyle = '#121216';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.textBaseline = 'top';
  context.textAlign = 'center';

  context.fillStyle = gold;
  context.font = TITLE_FONT;
  titleLines.forEach((line, index) => context.fillText(line, WIDTH / 2, PAD + index * 66));
  context.fillStyle = '#a1a1aa';
  context.font = TEXT_FONT;
  const total = slices.reduce((sum, s) => sum + s.votes, 0);
  context.fillText(`${subtitle} · ${countLabel(total)}`, WIDTH / 2, PAD + titleLines.length * 66 + 10);

  const x = WIDTH / 2;
  const y = pieTop + RADIUS;
  // zero da pizza é no alto, não à direita
  const angle = (turn: number) => turn * 2 * Math.PI - Math.PI / 2;
  for (const slice of slices) {
    context.fillStyle = slice.color;
    context.beginPath();
    context.moveTo(x, y);
    context.arc(x, y, RADIUS, angle(slice.start), angle(slice.start + slice.share));
    context.fill();
  }
  context.textBaseline = 'middle';
  context.fillStyle = '#ffffff';
  context.font = STRONG_FONT;
  for (const slice of slices.filter((s) => s.share >= 0.07)) {
    const position = labelPosition(slice);
    context.fillText(formatShare(slice.share), x + position.x * RADIUS, y + position.y * RADIUS);
  }

  let row = legendTop;
  for (const { slice, lines } of legend) {
    context.fillStyle = slice.color;
    context.beginPath();
    context.arc(PAD + 14, row + LINE / 2, 13, 0, 2 * Math.PI);
    context.fill();
    context.fillStyle = '#ffffff';
    context.textAlign = 'left';
    context.font = TEXT_FONT;
    lines.forEach((line, index) => context.fillText(line, PAD + 46, row + index * LINE + LINE / 2));
    context.textAlign = 'right';
    context.font = STRONG_FONT;
    context.fillText(formatShare(slice.share), WIDTH - PAD, row + LINE / 2);
    row += lines.length * LINE + 28;
  }

  return canvas;
}

const slug = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'grafico';

export async function downloadChart(chart: ChartImage): Promise<void> {
  const canvas = draw(chart);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Não foi possível gerar a imagem.');

  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `votacao-${slug(`${chart.title} ${chart.subtitle}`)}.png`;
  link.click();
  // dá tempo de o navegador começar o download antes de liberar a memória
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
