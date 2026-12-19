import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { DEFAULT_SETTINGS, fetchSettings } from './api';

export const SETTINGS_KEY = ['settings'] as const;

export function useSettings() {
  const query = useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: fetchSettings,
    enabled: supabase !== null,
  });

  return {
    settings: query.data ?? DEFAULT_SETTINGS,
    isLoaded: query.data !== undefined,
    error: query.error,
  };
}
