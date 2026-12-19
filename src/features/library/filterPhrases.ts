import type { PhrasesRow } from '../../lib/database.types';

export interface PhraseFilter {
  search: string;
  author: string;
  year: string;
  category: string;
  favoritesOnly: boolean;
}

export const EMPTY_FILTER: PhraseFilter = {
  search: '',
  author: '',
  year: '',
  category: '',
  favoritesOnly: false,
};

// Ignora acentos e maiúsculas na busca.
const normalize = (text: string) =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export function filterPhrases(phrases: PhrasesRow[], filter: PhraseFilter): PhrasesRow[] {
  const search = normalize(filter.search.trim());

  return phrases.filter(
    (p) =>
      (!filter.author || p.author_name === filter.author) &&
      (!filter.year || String(p.year) === filter.year) &&
      (!filter.category || p.related_category === filter.category) &&
      (!filter.favoritesOnly || p.is_favorite) &&
      (!search ||
        normalize([p.text, p.context, p.description, ...p.tags].join(' ')).includes(search)),
  );
}
