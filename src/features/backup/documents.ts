// Backup em Excel, Word ou PDF, com tabelas e gráficos.
import { STATUETTE_URL } from '../../lib/assets';
import { downloadBlob } from '../../lib/download';
import { packDocx, paragraphText, picture as docxPicture, table as docxTable, type DocxImage } from '../export/docx';
import { toPng } from '../export/exportDocx';
import { renderPdf, space, textBlocks, wrap, write, type Block } from '../export/exportPdf';
import { canvasBytes, loadImages } from '../export/images';
import { drawChart } from '../hall/exportChart';
import { backupName, fetchBackupData } from './createBackup';
import { buildDocument, buildSheets, type Chart, type Table } from './tables';
import { makeXlsx } from './xlsx';

export type DocumentFormat = 'xlsx' | 'docx' | 'pdf';

const LEFT = 90;
const INNER = 1060;
const LINE = 28;
const FONT = '20px system-ui, sans-serif';
const BOLD = '600 20px system-ui, sans-serif';
/** linha maior que isto é dividida, senão não caberia numa página */
const MAX_LINES = 30;
const CHART_HEIGHT = 780;

function tableBlocks(context: CanvasRenderingContext2D, { columns, widths, rows }: Table, color: string): Block[] {
  const total = widths.reduce((a, b) => a + b, 0);
  const sizes = widths.map((w) => (w / total) * INNER);
  const starts = sizes.map((_, i) => LEFT + sizes.slice(0, i).reduce((a, b) => a + b, 0));

  function line(cells: (string | number)[], header: boolean): Block[] {
    const font = header ? BOLD : FONT;
    const wrapped = cells.map((value, i) => wrap(context, String(value), font, sizes[i]! - 16));
    const count = Math.max(1, ...wrapped.map((lines) => lines.length));
    return Array.from({ length: Math.ceil(count / MAX_LINES) }, (_, part) => {
      const slice = wrapped.map((lines) => lines.slice(part * MAX_LINES, (part + 1) * MAX_LINES));
      const height = Math.max(1, ...slice.map((lines) => lines.length)) * LINE + 16;
      return {
        height,
        keep: header ? height + 90 : height,
        draw: (target: CanvasRenderingContext2D, y: number) => {
          if (header) {
            target.fillStyle = '#1d1d24';
            target.fillRect(LEFT, y, INNER, height);
          }
          slice.forEach((lines, i) =>
            lines.forEach((text, n) =>
              write(target, text, starts[i]! + 8, y + 8 + n * LINE, font, header ? color : '#e4e4e7', 'left'),
            ),
          );
          target.fillStyle = '#2b2b33';
          target.fillRect(LEFT, y + height - 1, INNER, 1);
        },
      };
    });
  }

  return [...line(columns, true), ...rows.flatMap((row) => line(row, false))];
}

function chartBlock(chart: Chart): Block {
  const canvas = drawChart(chart);
  const scale = Math.min(INNER / canvas.width, CHART_HEIGHT / canvas.height);
  const width = canvas.width * scale;
  const height = canvas.height * scale;
  return {
    height: height + 24,
    draw: (context, y) => context.drawImage(canvas, LEFT + (INNER - width) / 2, y, width, height),
  };
}

async function chartImage(chart: Chart): Promise<DocxImage> {
  const canvas = drawChart(chart);
  return { png: await canvasBytes(canvas, 'image/png'), width: canvas.width, height: canvas.height };
}

export async function createDocumentBackup(format: DocumentFormat, eventId: string): Promise<string> {
  const data = await fetchBackupData(eventId);
  await document.fonts?.ready;
  const siteName = data.settings[0]?.site_name ?? 'Premiação';
  const color = data.settings[0]?.primary_color ?? '#d4af37';
  const now = new Date();
  const fileName = `${backupName(now, eventId ? data.events[0]?.year : undefined)}.${format}`;
  const subtitle = `Backup de ${now.toLocaleString('pt-BR')}`;

  if (format === 'xlsx') {
    const { tables, charts } = buildSheets(data);
    const images: DocxImage[] = [];
    for (const chart of charts) images.push(await chartImage(chart));
    downloadBlob(makeXlsx(tables, color, images), fileName);
  } else if (format === 'docx') {
    const images = new Map<string, DocxImage>();
    for (const [url, image] of await loadImages([STATUETTE_URL])) if (image) images.set(url, await toPng(image));
    const hex = color.slice(1).toUpperCase();
    const gold = { color: hex, serif: true, bold: true };
    const parts = [paragraphText(siteName, { ...gold, size: 28, shade: '121216' }), paragraphText(subtitle, { color: '6B6B73' })];
    for (const [index, item] of buildDocument(data).entries()) {
      if (item.kind === 'heading') {
        const style = item.level === 1 ? { size: 20, shade: '121216' } : { size: 15 };
        parts.push(paragraphText(item.text, { ...gold, ...style, newPage: item.newPage, keepNext: true }));
      } else if (item.kind === 'chart') {
        images.set(`chart${index}`, await chartImage(item.chart));
        parts.push(docxPicture(images, `chart${index}`, index + 1, 500, 520));
      } else {
        const { columns, widths, rows } = item.table;
        const total = widths.reduce((a, b) => a + b, 0);
        const sizes = widths.map((w) => Math.round((w / total) * 9900));
        parts.push(docxTable(sizes, [columns, ...rows.map((row) => row.map(String))], hex));
      }
    }
    downloadBlob(packDocx(parts.join(''), siteName, hex, images, STATUETTE_URL), fileName);
  } else {
    const items = buildDocument(data);
    const pdf = await renderPdf({ siteName, color }, [], (context) => [
      ...textBlocks(context, siteName, 56, color, true),
      ...textBlocks(context, subtitle, 24, '#a1a1aa'),
      ...items.flatMap((item): Block[] => {
        if (item.kind === 'chart') return [chartBlock(item.chart)];
        if (item.kind === 'table') return [...tableBlocks(context, item.table, color), space(20)];
        const size = item.level === 1 ? 46 : 32;
        const title = textBlocks(context, item.text, size, color, true).map((block, i) => ({
          ...block,
          keep: 240,
          // a primeira edição já começa numa página nova, depois da capa
          newPage: item.newPage && i === 0,
        }));
        return [space(20), ...title, space(12)];
      }),
    ]);
    downloadBlob(pdf, fileName);
  }
  return fileName;
}
