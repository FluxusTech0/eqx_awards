import type { AppSettingsRow } from '../../lib/database.types';
import { requireSupabase } from '../../lib/supabase';

export type AppSettings = Pick<
  AppSettingsRow,
  | 'site_name'
  | 'tagline'
  | 'intro_text'
  | 'primary_color'
  | 'active_event_id'
  | 'logo_media_id'
  | 'background_media_id'
>;
export type BrandingInput = Pick<AppSettings, 'site_name' | 'tagline' | 'primary_color'>;

export const DEFAULT_SETTINGS: AppSettings = {
  site_name: 'Discord Awards',
  tagline: 'Os momentos mais memoráveis merecem ser reconhecidos.',
  intro_text: null,
  primary_color: '#d4af37',
  active_event_id: null,
  logo_media_id: null,
  background_media_id: null,
};

export async function fetchSettings(): Promise<AppSettings> {
  const { data, error } = await requireSupabase()
    .from('app_settings')
    .select(
      'site_name, tagline, intro_text, primary_color, active_event_id, logo_media_id, background_media_id',
    )
    .single();
  if (error) throw error;
  return data;
}

export async function updateBranding(input: BrandingInput): Promise<void> {
  // select() permite detectar quando o RLS bloqueia sem retornar erro.
  const { data, error } = await requireSupabase()
    .from('app_settings')
    .update(input)
    .eq('id', true)
    .select('id');
  if (error) throw error;
  if (data.length === 0) throw new Error('Você não tem permissão para alterar as configurações.');
}
