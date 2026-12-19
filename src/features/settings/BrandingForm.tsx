import { useQueryClient } from '@tanstack/react-query';
import { useActionState } from 'react';
import { Button } from '../../components/ui/Button';
import { INPUT_CLASS } from '../../components/ui/EntityForm';
import { Loading, Message } from '../../components/ui/feedback';
import { errorMessage } from '../../lib/errors';
import { updateBranding, type BrandingInput } from './api';
import { SETTINGS_KEY, useSettings } from './useSettings';
import { parseBranding } from './validate';

interface FormState {
  error?: string;
  success?: boolean;
  values?: BrandingInput;
}

export function BrandingForm() {
  const queryClient = useQueryClient();
  const { settings, isLoaded, error } = useSettings();

  async function save(_previous: FormState, formData: FormData): Promise<FormState> {
    const input = parseBranding(formData);
    // O React limpa o formulário após a ação: devolvemos o que foi digitado.
    const values = Object.fromEntries(formData) as unknown as BrandingInput;
    if (typeof input === 'string') return { error: input, values };

    try {
      await updateBranding(input);
      await queryClient.invalidateQueries({ queryKey: SETTINGS_KEY });
      return { success: true };
    } catch (cause) {
      return { error: errorMessage(cause), values };
    }
  }

  const [state, action, isPending] = useActionState(save, {});

  if (error) return <Message tone="error">Não foi possível carregar as configurações.</Message>;
  if (!isLoaded) return <Loading />;

  const values = state.values ?? settings;

  return (
    <form action={action} className="max-w-xl space-y-4">
      <label className="block">
        Nome da premiação
        <input name="site_name" className={INPUT_CLASS} defaultValue={values.site_name} required maxLength={60} />
      </label>
      <label className="block">
        Slogan
        <input name="tagline" className={INPUT_CLASS} defaultValue={values.tagline} maxLength={160} />
      </label>
      <label className="block">
        Cor principal
        <input
          name="primary_color"
          type="color"
          className="mt-1 block h-10 w-20 cursor-pointer bg-transparent"
          defaultValue={values.primary_color}
        />
      </label>
      <Button type="submit" disabled={isPending}>
        {isPending ? 'Salvando…' : 'Salvar'}
      </Button>
      {state.error && <Message tone="error">{state.error}</Message>}
      {state.success && <Message tone="success">Configurações salvas.</Message>}
    </form>
  );
}
