export interface Clip {
  title: string;
  game: string;
  url: string;
}

/** Endereços do player e da miniatura a partir do link copiado do Drive ou do YouTube. */
export function videoSource(url: string) {
  const drive = url.match(/^https:\/\/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]{20,})/)?.[1];
  if (drive) {
    return {
      embed: `https://drive.google.com/file/d/${drive}/preview`,
      thumbnail: `https://drive.google.com/thumbnail?id=${drive}&sz=w960`,
    };
  }
  const youtube = url.match(/^https:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})/)?.[1];
  if (youtube) {
    return {
      embed: `https://www.youtube-nocookie.com/embed/${youtube}?autoplay=1`,
      thumbnail: `https://i.ytimg.com/vi/${youtube}/hqdefault.jpg`,
    };
  }
  return null;
}
