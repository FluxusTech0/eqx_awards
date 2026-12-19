-- Categoria relacionada de uma frase (texto livre: categorias mudam a cada edicao)
alter table public.phrases add column related_category text;
