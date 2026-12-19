import { STATUETTE_URL } from '../../lib/assets';
import { downloadBlob, slug } from '../../lib/download';
import { makeDocx, type DocxImage } from './docx';
import { canvasBytes, loadImages } from './images';
import type { ReportInfo } from './report';

const MAX_SIDE = 700;

/** O Word não abre WebP nem SVG em todas as versões: tudo vira PNG, já reduzido. */
export async function toPng(image: HTMLImageElement): Promise<DocxImage> {
  const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { png: await canvasBytes(canvas, 'image/png'), width: canvas.width, height: canvas.height };
}

export async function downloadDocx(info: ReportInfo): Promise<void> {
  const loaded = await loadImages([
    STATUETTE_URL,
    ...info.edition.categories.flatMap((c) => [c.iconUrl, ...c.nominees.map((n) => n.imageUrl)]),
  ]);
  const images = new Map<string, DocxImage>();
  for (const [url, image] of loaded) if (image) images.set(url, await toPng(image));

  const name = slug(`${info.siteName} ${info.edition.year}`) || 'premiacao';
  downloadBlob(makeDocx(info, images, STATUETTE_URL), `${name}.docx`);
}
