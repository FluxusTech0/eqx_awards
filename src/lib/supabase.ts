import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** null enquanto o .env não for preenchido: o app abre com os padrões e avisa. */
export const supabase = url && anonKey ? createClient<Database>(url, anonKey) : null;

export function requireSupabase() {
  if (!supabase) throw new Error('Supabase não configurado');
  return supabase;
}
