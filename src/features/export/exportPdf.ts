// Desenha cada página num <canvas> com as cores e imagens do site e junta tudo num PDF.
import { STATUETTE_URL } from '../../lib/assets';
import { downloadBlob, slug } from '../../lib/download';
import { countLabel, formatShare } from '../hall/chart';
import { canvasBytes, loadImages } from './images';
import { makePdf, type PdfPage } from './pdf';
import { categoryRows, type ReportInfo, type ReportRow } from './report';

const WIDTH = 1240;
const HEIGHT = 1754;
const PAD = 90;
const INNER = WIDTH - PAD * 2;
const BOTTOM = HEIGHT - 150;
const SERIF = "Cinzel, 'Playfair Display', Georgia, serif";
const SANS = 'system-ui, sans-serif';
const BACKGROUND = '#08080a';
const PANEL = '#15151a';
const MUTED = '#a1a1aa';

type Context = CanvasRenderingContext2D;
type Images = Map<string, HTMLImageElement | undefined>;

/** Um pedaço que nunca é partido entre duas páginas. */
export interface Block {
  height: number;
  draw: (context: Context, y: number) => void;
  /** altura que precisa caber junto (título não fica sozinho no fim da página) */
  keep?: number;
  newPage?: boolean;
}

export function wrap(context: Context, text: string, font: string, width: number): string[] {
  context.font = font;
  const lines: string[] = [];
  let line = '';
  for (let word of text.split(/\s+/).filter(Boolean)) {
    const attempt = line ? `${line} ${word}` : word;
    if (context.measureText(attempt).width <= width) {
      line = attempt;
      continue;
    }
    if (line) lines.push(line);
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

export function write(
  context: Context,
  text: string,
  x: number,
  y: number,
  font: string,
  color: string,
  align: CanvasTextAlign = 'center',
) {
  context.font = font;
  context.fillStyle = color;
  context.textAlign = align;
  context.textBaseline = 'top';
  context.fillText(text, x, y);
}

/** Uma linha de texto por bloco: assim uma frase enorme continua na página seguinte. */
export function textBlocks(context: Context, text: string, size: number, color: string, serif = false): Block[] {
  const font = `${serif ? '600 ' : ''}${size}px ${serif ? SERIF : SANS}`;
  return wrap(context, text, font, INNER - 80).map((line) => ({
    height: size * 1.4,
    draw: (target, y) => write(target, line, WIDTH / 2, y, font, color),
  }));
}

/** Título de seção: leva junto o começo do que vem depois. */
function heading(context: Context, text: string, size: number, color: string): Block[] {
  return textBlocks(context, text, size, color, true).map((block) => ({ ...block, keep: 220 }));
}

export const space = (height: number): Block => ({ height, draw: () => {} });

/** Foto inteira dentro da caixa, sem distorcer. */
function picture(context: Context, image: HTMLImageElement, x: number, y: number, width: number, height: number) {
  const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  context.drawImage(image, x + (width - w) / 2, y + (height - h) / 2, w, h);
}

function imageBlock(image: HTMLImageElement | undefined, height: number): Block[] {
  if (!image) return [];
  return [{ height: height + 24, draw: (context, y) => picture(context, image, PAD, y, INNER, height) }];
}

function rowBlocks(context: Context, row: ReportRow, color: string, images: Images): Block[] {
  const image = row.imageUrl ? images.get(row.imageUrl) : undefined;
  const count = row.votes === undefined ? '' : `${countLabel(row.votes)} · ${formatShare(row.share)}`;
  const head: Block = {
    height: 104,
    keep: row.phrase ? 150 : 104,
    draw: (target, y) => {
      target.fillStyle = PANEL;
      target.beginPath();
      target.roundRect(PAD, y, INNER, 92, 18);
      target.fill();
      if (image) picture(target, image, PAD + 14, y + 8, 76, 76);
      const font = `600 30px ${SANS}`;
      const name = wrap(target, row.name, font, INNER - 420)[0] ?? '';
      write(target, `${name}${row.isWinner ? '  ★' : ''}`, PAD + 110, y + 18, font, row.isWinner ? color : '#ffffff', 'left');
      write(target, count, WIDTH - PAD - 24, y + 20, `26px ${SANS}`, MUTED, 'right');
      if (row.votes !== undefined) {
        target.fillStyle = '#2b2b33';
        target.fillRect(PAD + 110, y + 66, INNER - 134, 8);
        target.fillStyle = color;
        target.fillRect(PAD + 110, y + 66, (INNER - 134) * row.share, 8);
      }
    },
  };
  const phrase = row.phrase ? textBlocks(context, `“${row.phrase}”`, 24, MUTED) : [];
  return [head, ...phrase, space(12)];
}

function buildBlocks(context: Context, info: ReportInfo, images: Images): Block[] {
  const { edition, color } = info;

  const cover: Block[] = [
    space(40),
    ...imageBlock(images.get(STATUETTE_URL), 520),
    ...textBlocks(context, info.siteName, 72, color, true),
    ...textBlocks(context, `${edition.name} · ${edition.year}`, 36, '#ffffff'),
    ...textBlocks(context, info.tagline, 28, MUTED),
    space(40),
    ...heading(context, 'Ganhadores', 44, color),
    space(12),
    ...edition.categories.flatMap((category) => {
      const winners = category.nominees.filter((n) => n.isWinner).map((n) => n.name);
      return textBlocks(context, `${category.name}: ${winners.join(' e ') || 'sem vencedor'}`, 30, '#ffffff');
    }),
  ];

  const categories = edition.categories.flatMap((category, index): Block[] => {
    const rows = categoryRows(category);
    const icon = category.iconUrl ? images.get(category.iconUrl) : undefined;
    const header: Block = {
      height: 170,
      newPage: true,
      draw: (target, y) => {
        write(target, `PRÊMIO ${index + 1} DE ${edition.categories.length}`, WIDTH / 2, y, `24px ${SANS}`, MUTED);
        if (icon) picture(target, icon, PAD, y + 50, 80, 80);
        else if (category.icon) write(target, category.icon, PAD + 40, y + 60, `60px ${SANS}`, color);
        const font = `600 54px ${SERIF}`;
        const lines = wrap(target, category.name, font, INNER - 220);
        lines.slice(0, 2).forEach((line, i) => write(target, line, WIDTH / 2, y + 44 + i * 60, font, color));
        target.fillStyle = color;
        target.fillRect(WIDTH / 2 - 120, y + 166, 240, 3);
      },
    };
    const winners = rows
      .filter((row) => row.isWinner)
      .flatMap((winner): Block[] => [
        ...imageBlock(winner.imageUrl ? images.get(winner.imageUrl) : undefined, 440),
        ...textBlocks(context, winner.name, 52, color, true),
        ...(winner.phrase ? textBlocks(context, `“${winner.phrase}”`, 32, '#ffffff') : []),
        space(24),
      ]);
    return [
      header,
      space(20),
      ...(category.description ? textBlocks(context, category.description, 28, MUTED) : []),
      space(24),
      ...winners,
      ...heading(context, 'Todos os indicados', 34, color),
      space(12),
      ...rows.flatMap((row) => rowBlocks(context, row, color, images)),
    ];
  });

  return [...cover, ...categories];
}

export function paginate<T extends { height: number; keep?: number; newPage?: boolean }>(blocks: T[], room: number) {
  const pages: { block: T; y: number }[][] = [[]];
  let y = 0;
  for (const block of blocks) {
    const full = y + Math.max(block.height, block.keep ?? 0) > room;
    if (pages[pages.length - 1]!.length > 0 && (block.newPage || full)) {
      pages.push([]);
      y = 0;
    }
    pages[pages.length - 1]!.push({ block, y });
    y += block.height;
  }
  return pages;
}

function newPage(): [HTMLCanvasElement, Context] {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Este navegador não consegue gerar o PDF.');
  return [canvas, context];
}

/** Moldura e rodapé com o nome da premiação, iguais em todas as páginas. */
type Brand = Pick<ReportInfo, 'siteName' | 'color'>;

function frame(context: Context, info: Brand, trophy: HTMLImageElement | undefined, page: number, total: number) {
  context.strokeStyle = info.color;
  context.lineWidth = 3;
  context.strokeRect(30, 30, WIDTH - 60, HEIGHT - 60);
  context.fillStyle = info.color;
  context.fillRect(PAD, HEIGHT - 122, INNER, 2);
  if (trophy) picture(context, trophy, PAD, HEIGHT - 112, 40, 64);
  write(context, info.siteName, PAD + 56, HEIGHT - 94, `600 26px ${SERIF}`, info.color, 'left');
  write(context, `${page} / ${total}`, WIDTH - PAD, HEIGHT - 92, `24px ${SANS}`, MUTED, 'right');
}

/** Pagina os blocos e desenha cada página com o fundo, a moldura e o rodapé. */
export async function renderPdf(
  brand: Brand,
  urls: (string | undefined)[],
  build: (context: Context, images: Images) => Block[],
): Promise<Blob> {
  const [images] = await Promise.all([loadImages([STATUETTE_URL, ...urls]), document.fonts?.ready]);

  const [, measure] = newPage();
  const layout = paginate(build(measure, images), BOTTOM - PAD);
  const pages: PdfPage[] = [];
  // uma página por vez: não segura várias imagens grandes na memória
  for (const [index, items] of layout.entries()) {
    const [canvas, context] = newPage();
    context.fillStyle = BACKGROUND;
    context.fillRect(0, 0, WIDTH, HEIGHT);
    for (const { block, y } of items) block.draw(context, PAD + y);
    frame(context, brand, images.get(STATUETTE_URL), index + 1, layout.length);
    pages.push({ jpeg: await canvasBytes(canvas, 'image/jpeg'), width: WIDTH, height: HEIGHT });
  }
  return makePdf(pages);
}

export async function downloadPdf(info: ReportInfo): Promise<void> {
  const urls = info.edition.categories.flatMap((c) => [c.iconUrl, ...c.nominees.map((n) => n.imageUrl)]);
  const pdf = await renderPdf(info, urls, (context, images) => buildBlocks(context, info, images));
  downloadBlob(pdf, `${slug(`${info.siteName} ${info.edition.year}`) || 'premiacao'}.pdf`);
}
