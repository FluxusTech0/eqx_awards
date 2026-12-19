import { useEffect } from 'react';
import { useSettings } from './useSettings';

/** Aplica o nome configurado no título da aba e a cor principal no tema. */
export function useApplyBranding() {
  const { settings } = useSettings();

  useEffect(() => {
    document.title = settings.site_name;
    document.documentElement.style.setProperty('--color-gold', settings.primary_color);
  }, [settings.site_name, settings.primary_color]);
}
