import type { BrandingInput } from './api';

export function parseBranding(formData: FormData): BrandingInput | string {
  const site_name = String(formData.get('site_name') ?? '').trim();
  const tagline = String(formData.get('tagline') ?? '').trim();
  const primary_color = String(formData.get('primary_color') ?? '');

  if (!site_name || site_name.length > 60) return 'O nome deve ter de 1 a 60 caracteres.';
  if (tagline.length > 160) return 'O slogan deve ter no máximo 160 caracteres.';
  if (!/^#[0-9a-f]{6}$/i.test(primary_color)) return 'Cor inválida.';

  return { site_name, tagline, primary_color };
}
