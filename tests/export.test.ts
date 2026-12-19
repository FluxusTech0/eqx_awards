import { expect, test } from 'vitest';
import { makeDocx } from '../src/features/export/docx';
import { paginate } from '../src/features/export/exportPdf';
import { makePdf } from '../src/features/export/pdf';
import { categoryRows, type ReportInfo } from '../src/features/export/report';

/** o Blob do jsdom só é lido pelo FileReader do próprio jsdom */
const read = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsText(blob);
  });

const category = {
  id: 'c',
  name: 'Frase <do> ano & "tal"',
  description: null,
  icon: null,
  iconUrl: undefined,
  nominees: [{ id: 'b', name: 'Bia', description: 'Oi\u0001', isWinner: true, person: 'b' }],
  votes: [
    { id: 'a', name: 'Ana', description: null, votes: 1 },
    { id: 'b', name: 'Bia', description: 'Oi', votes: 3 },
  ],
};
const info: ReportInfo = {
  siteName: 'Copa',
  tagline: '',
  color: '#d4af37',
  edition: { id: 'e', name: 'Ed', year: 2026, categories: [category], awards: [] },
};

test('lista todos os indicados, com o vencedor primeiro e a porcentagem', () => {
  expect(categoryRows(category).map((r) => [r.name, r.isWinner, r.share])).toEqual([
    ['Bia', true, 0.75],
    ['Ana', false, 0.25],
  ]);
});

test('o Word é um XML válido mesmo com caracteres especiais', async () => {
  const content = await read(makeDocx(info, new Map(), 'x'));
  const xml = content.slice(content.indexOf('<w:document'), content.indexOf('</w:document>') + 13);
  const parsed = new DOMParser().parseFromString(xml, 'application/xml');
  expect(parsed.getElementsByTagName('parsererror')).toHaveLength(0);
});

test('o PDF aponta cada objeto para a posição certa', async () => {
  const pdf = await read(makePdf([{ jpeg: new Uint8Array([1, 2, 3]), width: 1, height: 1 }]));
  const offsets = [...pdf.matchAll(/^(\d{10}) 00000 n /gm)].map((m) => Number(m[1]));
  expect(offsets.map((o) => pdf.slice(o, o + 7))).toEqual(['1 0 obj', '2 0 obj', '3 0 obj', '4 0 obj', '5 0 obj']);
});

test('quebra a página sem deixar título sozinho no fim', () => {
  const blocks = [{ height: 60 }, { height: 20, keep: 60 }, { height: 10 }, { height: 10, newPage: true }];
  expect(paginate(blocks, 100).map((page) => page.length)).toEqual([1, 2, 1]);
});
