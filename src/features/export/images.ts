// Carrega as fotos para desenhar nos documentos (aceita PNG, JPG, WebP e SVG).

export async function loadImage(url: string): Promise<HTMLImageElement | undefined> {
  try {
    const response = await fetch(url);
    if (!response.ok) return undefined;
    const source = URL.createObjectURL(await response.blob());
    const image = new Image();
    image.src = source;
    await image.decode();
    URL.revokeObjectURL(source);
    return image;
  } catch {
    // uma foto que falhou não pode impedir o documento
    return undefined;
  }
}

/** Uma foto por endereço, mesmo que apareça em várias categorias. */
export async function loadImages(urls: (string | undefined)[]) {
  const unique = [...new Set(urls.filter((url): url is string => Boolean(url)))];
  return new Map(await Promise.all(unique.map(async (url) => [url, await loadImage(url)] as const)));
}

export async function canvasBytes(canvas: HTMLCanvasElement, type: string): Promise<Uint8Array<ArrayBuffer>> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.92));
  if (!blob) throw new Error('Não foi possível gerar o documento.');
  return new Uint8Array(await blob.arrayBuffer());
}
