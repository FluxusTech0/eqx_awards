/** Salva um arquivo gerado no navegador na pasta de downloads. */
export function downloadBlob(blob: Blob, fileName: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  link.click();
  // dá tempo de o navegador começar o download antes de liberar a memória
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/** Texto sem acentos e espaços, para nomes de arquivo e de pasta. */
export const slug = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
