import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Database } from './database.types';
import { requireSupabase, supabase } from './supabase';

type Tables = Database['public']['Tables'];
export type TableName = keyof Tables;
export type Row<T extends TableName> = Tables[T]['Row'];

// O supabase-js não resolve tipos com nome de tabela genérico; o cast fica restrito aqui.
function from(table: TableName) {
  return requireSupabase().from(table as 'phrases');
}

export async function listRows<T extends TableName>(table: T, orderBy: string): Promise<Row<T>[]> {
  const { data, error } = await from(table)
    .select('*')
    .order(orderBy as 'id');
  if (error) throw error;
  return data as unknown as Row<T>[];
}

/** select() permite detectar quando o RLS bloqueia sem retornar erro. */
function ensureAffected(data: unknown[] | null) {
  if (!data?.length) throw new Error('Nada foi alterado. Verifique sua permissão.');
}

export async function saveRow<T extends TableName>(
  table: T,
  values: Partial<Row<T>>,
  id?: string,
): Promise<Row<T>> {
  const query = id
    ? from(table).update(values as object).eq('id', id)
    : from(table).insert(values as object);
  const { data, error } = await query.select('*');
  if (error) throw error;
  ensureAffected(data);
  return (data as unknown as Row<T>[])[0] as Row<T>;
}

export async function deleteRow(table: TableName, id: string, column = 'id'): Promise<void> {
  const { data, error } = await from(table)
    .delete()
    .eq(column as 'id', id)
    .select('*');
  if (error) throw error;
  ensureAffected(data);
}

export function useRows<T extends TableName>(table: T, orderBy = 'created_at') {
  return useQuery({
    queryKey: [table, orderBy],
    queryFn: () => listRows(table, orderBy),
    enabled: supabase !== null,
  });
}

/** Recarrega uma tabela depois de gravar ou excluir. */
export function useRefresh() {
  const queryClient = useQueryClient();
  return (table: TableName) => queryClient.invalidateQueries({ queryKey: [table] });
}
