// Planilha .xlsx (um zip de XML): uma aba por tabela, sem biblioteca.
import { escapeXml, XML_HEADER } from '../export/xml';
import type { DocxImage } from '../export/docx';
import type { Table } from './tables';
import { makeZip, type ZipEntry } from './zip';

const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const SHEET = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

const column = (index: number) => String.fromCharCode(65 + index);

function cell(value: string | number, ref: string, style: number) {
  if (typeof value === 'number') return `<c r="${ref}" s="${style}"><v>${value}</v></c>`;
  // texto "inline": nunca é tratado como fórmula. O Excel recusa mais de 32767 caracteres.
  return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value.slice(0, 32000))}</t></is></c>`;
}

function sheet({ columns, widths, rows }: Table) {
  const cols = widths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.round(w * 14)}" customWidth="1"/>`)
    .join('');
  const data = [columns, ...rows]
    .map((row, r) => `<row r="${r + 1}">${row.map((v, c) => cell(v, `${column(c)}${r + 1}`, r === 0 ? 1 : 2)).join('')}</row>`)
    .join('');
  const last = `${column(columns.length - 1)}${rows.length + 1}`;
  return `${XML_HEADER}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${data}</sheetData><autoFilter ref="A1:${last}"/></worksheet>`;
}

/** Estilo 1: cabeçalho escuro com a cor do prêmio. Estilo 2: texto com quebra de linha. */
const styles = (color: string) =>
  `${XML_HEADER}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF${color.slice(1).toUpperCase()}"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF121216"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs></styleSheet>`;

const CHART_WIDTH = 480;
const ROW_HEIGHT = 20;

/** Os gráficos empilhados, um abaixo do outro (medidas em pixels de tela). */
function drawingXml(images: DocxImage[]) {
  let row = 0;
  const anchors = images.map((image, i) => {
    const height = Math.round((image.height * CHART_WIDTH) / image.width);
    const size = `cx="${CHART_WIDTH * 9525}" cy="${height * 9525}"`;
    const anchor = `<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext ${size}/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${i + 1}" name="Gráfico ${i + 1}"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${i + 1}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
    row += Math.ceil(height / ROW_HEIGHT) + 2;
    return anchor;
  });
  return `${XML_HEADER}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${OFFICE}">${anchors.join('')}</xdr:wsDr>`;
}

export function makeXlsx(tables: Table[], color: string, charts: DocxImage[] = []): Blob {
  const encoder = new TextEncoder();
  const xml = (path: string, content: string): ZipEntry => ({ path, data: encoder.encode(content) });
  const names = [...tables.map((t) => t.title), ...(charts.length > 0 ? ['Gráficos'] : [])];
  const ids = names.map((_, i) => i + 1);
  const chartSheet = charts.length > 0 ? names.length : 0;
  const relation = (id: string, type: string, target: string) =>
    `<Relationship Id="${id}" Type="${OFFICE}/${type}" Target="${target}"/>`;
  const rels = (content: string) =>
    `${XML_HEADER}<Relationships xmlns="${PACKAGE}/relationships">${content}</Relationships>`;

  const zip = makeZip([
    xml(
      '[Content_Types].xml',
      `${XML_HEADER}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>${chartSheet ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : ''}<Override PartName="/xl/workbook.xml" ContentType="${SHEET}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${SHEET}.styles+xml"/>${ids.map((id) => `<Override PartName="/xl/worksheets/sheet${id}.xml" ContentType="${SHEET}.worksheet+xml"/>`).join('')}</Types>`,
    ),
    xml('_rels/.rels', rels(relation('rId1', 'officeDocument', 'xl/workbook.xml'))),
    xml(
      'xl/workbook.xml',
      `${XML_HEADER}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${OFFICE}"><sheets>${names.map((name, i) => `<sheet name="${escapeXml(name.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    ),
    xml(
      'xl/_rels/workbook.xml.rels',
      rels(
        ids.map((id) => relation(`rId${id}`, 'worksheet', `worksheets/sheet${id}.xml`)).join('') +
          relation(`rId${ids.length + 1}`, 'styles', 'styles.xml'),
      ),
    ),
    xml('xl/styles.xml', styles(color)),
    ...tables.map((table, i) => xml(`xl/worksheets/sheet${i + 1}.xml`, sheet(table))),
    ...(chartSheet
      ? [
          xml(
            `xl/worksheets/sheet${chartSheet}.xml`,
            `${XML_HEADER}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${OFFICE}"><sheetData/><drawing r:id="rId1"/></worksheet>`,
          ),
          xml(`xl/worksheets/_rels/sheet${chartSheet}.xml.rels`, rels(relation('rId1', 'drawing', '../drawings/drawing1.xml'))),
          xml('xl/drawings/drawing1.xml', drawingXml(charts)),
          xml(
            'xl/drawings/_rels/drawing1.xml.rels',
            rels(charts.map((_, i) => relation(`rId${i + 1}`, 'image', `../media/image${i + 1}.png`)).join('')),
          ),
          ...charts.map((chart, i) => ({ path: `xl/media/image${i + 1}.png`, data: chart.png })),
        ]
      : []),
  ]);
  return new Blob([zip], { type: `${SHEET}.sheet` });
}
