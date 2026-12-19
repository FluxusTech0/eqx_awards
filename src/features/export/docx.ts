// Monta um .docx (um zip de XML) com texto editável, fotos e rodapé, sem biblioteca.
import { makeZip, type ZipEntry } from '../backup/zip';
import { countLabel, formatShare } from '../hall/chart';
import { categoryRows, type ReportInfo } from './report';
import { escapeXml, XML_HEADER as HEADER } from './xml';

export interface DocxImage {
  png: Uint8Array<ArrayBuffer>;
  width: number;
  height: number;
}

const DARK = '121216';
const GRAY = '6B6B73';
const NS =
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
interface Style {
  size?: number;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  serif?: boolean;
  shade?: string;
  left?: boolean;
  newPage?: boolean;
  keepNext?: boolean;
}

function run(text: string, { size = 11, color = DARK, bold, italic, serif }: Style) {
  const font = serif ? 'Georgia' : 'Calibri';
  return `<w:r><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}"/>${bold ? '<w:b/>' : ''}${italic ? '<w:i/>' : ''}<w:color w:val="${color}"/><w:sz w:val="${size * 2}"/></w:rPr><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`;
}

function paragraph(content: string, { shade, left, newPage, keepNext }: Style = {}) {
  return `<w:p><w:pPr>${keepNext ? '<w:keepNext/>' : ''}${newPage ? '<w:pageBreakBefore/>' : ''}${
    shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${shade}"/>` : ''
  }<w:spacing w:after="120"/><w:jc w:val="${left ? 'left' : 'center'}"/></w:pPr>${content}</w:p>`;
}

export const paragraphText = (value: string, style: Style = {}) => paragraph(run(value, style), style);

/** Imagem dentro da linha, ajustada para caber na caixa (medidas em pixels de tela). */
function drawing(id: number, relation: string, image: DocxImage, maxWidth: number, maxHeight: number) {
  const scale = Math.min(maxWidth / image.width, maxHeight / image.height);
  const size = `cx="${Math.round(image.width * scale * 9525)}" cy="${Math.round(image.height * scale * 9525)}"`;
  return `<w:r><w:drawing><wp:inline><wp:extent ${size}/><wp:docPr id="${id}" name="Imagem ${id}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="Imagem ${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${relation}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${size}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
}

const cell = (content: string, width: number, fill?: string) =>
  `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ''}</w:tcPr>${content}</w:tc>`;

export function table(widths: number[], [head = [], ...body]: string[][], headerColor: string) {
  const borders = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
    .map((side) => `<w:${side} w:val="single" w:sz="6" w:color="D9D9DE"/>`)
    .join('');
  const line = (cells: string[], header: boolean) =>
    `<w:tr><w:trPr><w:cantSplit/>${header ? '<w:tblHeader/>' : ''}</w:trPr>${cells
      .map((value, i) =>
        cell(
          paragraph(run(value, header ? { bold: true, color: headerColor } : {}), { left: i < 2 }),
          widths[i]!,
          header ? DARK : undefined,
        ),
      )
      .join('')}</w:tr>`;
  const total = widths.reduce((a, b) => a + b, 0);
  const grid = widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('');
  return `<w:tbl><w:tblPr><w:tblW w:w="${total}" w:type="dxa"/><w:jc w:val="center"/><w:tblBorders>${borders}</w:tblBorders><w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${line(head, true)}${body.map((cells) => line(cells, false)).join('')}</w:tbl>`;
}

const relationships = (items: [id: string, type: string, target: string][]) =>
  `${HEADER}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items
    .map(
      ([id, type, target]) =>
        `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/>`,
    )
    .join('')}</Relationships>`;

const relationId = (images: Map<string, DocxImage>, url: string) => `rIdImg${[...images.keys()].indexOf(url) + 1}`;

/** Parágrafo com uma imagem do mapa; o número precisa ser único no documento. */
export function picture(images: Map<string, DocxImage>, url: string, id: number, width: number, height: number) {
  const image = images.get(url);
  if (!image) return '';
  return paragraph(drawing(id, relationId(images, url), image, width, height), { keepNext: true });
}

export function makeDocx(info: ReportInfo, images: Map<string, DocxImage>, trophyUrl: string): Blob {
  const { edition } = info;
  const color = info.color.slice(1).toUpperCase();
  let drawings = 0;

  function photo(url: string | undefined, width: number, height: number) {
    return url && images.has(url) ? picture(images, url, ++drawings, width, height) : '';
  }

  const gold = { color, serif: true, bold: true };
  const winnersTable = [
    ['Categoria', 'Quem venceu'],
    ...edition.categories.map((category) => [
      category.name,
      category.nominees
        .filter((n) => n.isWinner)
        .map((n) => n.name)
        .join(' e ') || 'Sem vencedor',
    ]),
  ];

  const sections = edition.categories.map((category, index) => {
    const rows = categoryRows(category);
    const nomineesTable = [
      ['Indicado', 'Frase', 'Votos', '%'],
      ...rows.map((row) => [
        `${row.isWinner ? '★ ' : ''}${row.name}`,
        row.phrase ?? '—',
        row.votes === undefined ? '—' : countLabel(row.votes),
        row.votes === undefined ? '—' : formatShare(row.share),
      ]),
    ];
    return [
      paragraphText(`PRÊMIO ${index + 1} DE ${edition.categories.length}`, { color: GRAY, size: 10, newPage: true, keepNext: true }),
      photo(category.iconUrl, 70, 70),
      paragraphText(category.name, { ...gold, size: 24, shade: DARK, keepNext: true }),
      category.description ? paragraphText(category.description, { color: GRAY }) : '',
      ...rows
        .filter((row) => row.isWinner)
        .flatMap((winner) => [
          photo(winner.imageUrl, 320, 300),
          paragraphText(winner.name, { ...gold, size: 22 }),
          winner.phrase ? paragraphText(`“${winner.phrase}”`, { italic: true, size: 14 }) : '',
        ]),
      paragraphText('Todos os indicados', { ...gold, size: 14, keepNext: true }),
      table([2200, 4200, 1300, 1300], nomineesTable, color),
    ].join('');
  });

  const body = [
    photo(trophyUrl, 300, 330),
    paragraphText(info.siteName, { ...gold, size: 32, shade: DARK }),
    paragraphText(`${edition.name} · ${edition.year}`, { size: 18 }),
    paragraphText(info.tagline, { color: GRAY, italic: true }),
    paragraphText('Ganhadores', { ...gold, size: 20, keepNext: true }),
    table([4500, 4500], winnersTable, color),
    ...sections,
  ].join('');

  return packDocx(body, info.siteName, color, images, trophyUrl);
}

/** Junta o corpo com o rodapé (estatueta, nome da premiação e página) num arquivo .docx. */
export function packDocx(
  body: string,
  siteName: string,
  color: string,
  images: Map<string, DocxImage>,
  trophyUrl: string,
): Blob {
  const media = [...images.values()];
  const gold = { color, serif: true, bold: true };
  const page =
    '<w:sectPr><w:footerReference w:type="default" r:id="rIdFooter"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="1000" w:bottom="1400" w:left="1000" w:header="500" w:footer="500"/></w:sectPr>';
  const document = `${HEADER}<w:document ${NS}><w:body>${body}${page}</w:body></w:document>`;

  const trophy = images.get(trophyUrl);
  const footerImage = trophy ? drawing(9000, relationId(images, trophyUrl), trophy, 24, 34) : '';
  const pageNumber = `<w:fldSimple w:instr=" PAGE ">${run('1', { color })}</w:fldSimple>`;
  const footer = `${HEADER}<w:ftr ${NS}>${paragraph(
    `${footerImage}${run(`  ${siteName}  ·  `, gold)}${pageNumber}`,
    { shade: DARK },
  )}</w:ftr>`;

  const imageLinks = media.map((_, i): [string, string, string] => [`rIdImg${i + 1}`, 'image', `media/image${i + 1}.png`]);
  const encoder = new TextEncoder();
  const xml = (path: string, content: string): ZipEntry => ({ path, data: encoder.encode(content) });
  const WORD = 'application/vnd.openxmlformats-officedocument.wordprocessingml';

  const zip = makeZip([
    xml(
      '[Content_Types].xml',
      `${HEADER}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="${WORD}.document.main+xml"/><Override PartName="/word/footer1.xml" ContentType="${WORD}.footer+xml"/></Types>`,
    ),
    xml('_rels/.rels', relationships([['rId1', 'officeDocument', 'word/document.xml']])),
    xml('word/document.xml', document),
    xml('word/footer1.xml', footer),
    xml('word/_rels/document.xml.rels', relationships([['rIdFooter', 'footer', 'footer1.xml'], ...imageLinks])),
    xml('word/_rels/footer1.xml.rels', relationships(imageLinks)),
    ...media.map((image, i) => ({ path: `word/media/image${i + 1}.png`, data: image.png })),
  ]);
  return new Blob([zip], { type: `${WORD}.document` });
}
