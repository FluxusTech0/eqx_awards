import { confirmAction } from '../components/ui/confirmStore';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type MouseEvent } from 'react';
import { CrudSection } from '../components/ui/CrudSection';
import { EntityForm } from '../components/ui/EntityForm';
import { Message } from '../components/ui/feedback';
import type { Field, Values } from '../components/ui/fields';
import { PageShell } from '../components/ui/PageShell';
import { Panel } from '../components/ui/Panel';
import { useAuth } from '../features/auth/useAuth';
import { publishMedia } from '../features/media/api';
import { mediaOptions, useMedia, type Media } from '../features/media/useMedia';
import { BrandingForm } from '../features/settings/BrandingForm';
import { SETTINGS_KEY } from '../features/settings/useSettings';
import { deleteRow, saveRow, useRefresh, useRows } from '../lib/crud';
import type { AdminsRow, AppSettingsRow, EventsRow } from '../lib/database.types';
import { errorMessage } from '../lib/errors';
import { requireSupabase } from '../lib/supabase';

// na ordem em que aparecem na noite
const EVENT_MEDIA = [
  ['opening_audio_media_id', '1. Música de abertura', 'audio', 'Toca ao clicar em “Iniciar abertura”, junto com as cortinas.'],
  ['transition_audio_media_id', '2. Som de transição', 'audio', 'Toca quando aparece o nome de cada categoria.'],
  ['suspense_audio_media_id', '3. Música de suspense', 'audio', 'Toca do “Revelar vencedor” até a carta abrir. Uma categoria pode ter a sua própria.'],
  ['winner_audio_media_id', '4. Música de vitória', 'audio', 'Toca quando o vencedor aparece. Uma categoria pode ter a sua própria.'],
  ['applause_audio_media_id', '5. Aplausos', 'audio', 'Toca junto com a vitória e na tela de encerramento.'],
  ['background_media_id', 'Imagem de fundo da cerimônia', 'image', 'Fica atrás de tudo na projeção. Fundos escuros deixam o texto mais legível.'],
] as const;

const REVEAL_FIELDS: Field[] = [
  {
    group: 'Apresentação dos indicados',
    name: 'nominee_animation',
    label: 'Animação de entrada',
    type: 'select',
    required: true,
    options: [
      { value: 'subir', label: 'Subir (de baixo para cima)' },
      { value: 'deslizar', label: 'Deslizar (da direita para a esquerda)' },
      { value: 'zoom', label: 'Zoom (cresce até o centro)' },
      { value: 'girar', label: 'Girar (como uma carta virando)' },
    ],
  },
  {
    group: 'Apresentação dos indicados',
    name: 'nominee_seconds',
    label: 'Tempo de cada indicado (segundos)',
    type: 'number',
    required: true,
    hint: 'De 2 a 20. Para frases longas, use 6 ou mais.',
  },
];

const NEW_ADMIN: Field[] = [{ name: 'email', label: 'E-mail de outro administrador', required: true }];

function eventFields(media: Media[], hasReveal: boolean, hasTest: boolean): Field[] {
  const fields: Field[] = [
    { group: 'A edição', name: 'name', label: 'Nome da edição', required: true, maxLength: 80, hint: 'Ex.: Premiação 2026' },
    { group: 'A edição', name: 'year', label: 'Ano', type: 'number', required: true },
    ...(hasTest
      ? [{ group: 'A edição', name: 'is_test', label: 'É uma edição de teste', type: 'checkbox', hint: 'Marcada, o botão Excluir apaga também categorias, indicados, votos e resultados dela.' } as const]
      : []),
    { group: 'Votação', name: 'voting_starts_at', label: 'Abertura da votação', type: 'datetime', hint: 'Opcional. Sem data, vale o botão da tela Votação.' },
    { group: 'Votação', name: 'voting_ends_at', label: 'Encerramento da votação', type: 'datetime', hint: 'Opcional. Depois desse horário ninguém vota.' },
    {
      group: 'Votação',
      name: 'tie_rule',
      label: 'Em caso de empate',
      type: 'select',
      required: true,
      options: [
        { value: 'admin_choice', label: 'Eu escolho o vencedor' },
        { value: 'co_winners', label: 'Todos os empatados vencem' },
      ],
    },
    { group: 'Votação', name: 'allow_vote_change', label: 'Permitir trocar o voto', type: 'checkbox', hint: 'Enquanto a votação estiver aberta.' },
    { group: 'Noite da cerimônia', name: 'ceremony_at', label: 'Data e hora da cerimônia', type: 'datetime', hint: 'Alimenta a contagem regressiva da aba Cerimônia.' },
    { group: 'Noite da cerimônia', name: 'opening_text', label: 'Frase de abertura da cerimônia', type: 'textarea', hint: 'Aparece na projeção, logo depois das cortinas.' },
    { group: 'Noite da cerimônia', name: 'closing_text', label: 'Texto de encerramento', type: 'textarea', hint: 'Última tela da noite.' },
    { group: 'Ritmo do show', name: 'countdown_seconds', label: 'Contagem regressiva (segundos)', type: 'number', required: true, hint: 'Na abertura. Use 0 para desligar.' },
    { group: 'Ritmo do show', name: 'suspense_seconds', label: 'Duração do suspense (segundos)', type: 'number', required: true, hint: 'Quanto tempo a música toca entre “Revelar vencedor” e a carta abrir.' },
    { group: 'Ritmo do show', name: 'default_volume', label: 'Volume inicial (0 a 100)', type: 'number', required: true },
    { group: 'Ritmo do show', name: 'confetti_enabled', label: 'Confetes na revelação', type: 'checkbox' },
    ...(hasReveal ? REVEAL_FIELDS : []),
    ...EVENT_MEDIA.map(
      ([name, label, kind, when]): Field => ({
        group: 'Sons e fundo da cerimônia, na ordem do show (opcional)',
        when,
        name,
        label,
        type: kind,
        options: mediaOptions(media, kind),
      }),
    ),
  ];
  return fields;
}

async function publishEventMedia(values: Values): Promise<Values> {
  const ready = { ...values };
  for (const [name] of EVENT_MEDIA) {
    ready[name] = await publishMedia(ready[name] as string | null);
  }
  return ready;
}

function describeEvent(event: EventsRow) {
  return `${event.year} · ${event.name}${event.is_test ? ' (teste)' : ''}`;
}

function removeEventMessage(event: EventsRow) {
  return event.is_test
    ? 'É uma edição de teste: as categorias, os indicados, os votos e os resultados dela também serão apagados. Não dá para desfazer.'
    : 'Essa ação não pode ser desfeita.';
}

/** Linha única de app_settings: logo, fundo, textos, servidor e edição ativa. */
function SiteForm({ settings, media, events }: { settings: AppSettingsRow; media: Media[]; events: EventsRow[] }) {
  const queryClient = useQueryClient();
  const images = mediaOptions(media, 'image');
  const fields: Field[] = [
    { name: 'intro_text', label: 'Texto de apresentação', type: 'textarea', maxLength: 1000, hint: 'Aparece na página inicial.' },
    { name: 'logo_media_id', label: 'Logotipo', type: 'image', options: images },
    { name: 'background_media_id', label: 'Imagem de fundo', type: 'image', options: images },
    {
      name: 'active_event_id',
      label: 'Edição ativa',
      hint: 'Sem isso, a votação não abre.',
      type: 'select',
      options: events.map((e) => ({ value: e.id, label: describeEvent(e) })),
    },
  ];

  async function save(values: Values) {
    await saveRow(
      'app_settings',
      {
        ...values,
        logo_media_id: await publishMedia(values.logo_media_id as string | null),
        background_media_id: await publishMedia(values.background_media_id as string | null),
      },
      // id booleano: sempre true
      true as unknown as string,
    );
    await queryClient.invalidateQueries({ queryKey: SETTINGS_KEY });
    await queryClient.invalidateQueries({ queryKey: ['media_assets'] });
    await queryClient.invalidateQueries({ queryKey: ['app_settings'] });
  }

  return <EntityForm fields={fields} initial={settings} onSubmit={save} />;
}

function AdminUsers({ admins }: { admins: AdminsRow[] }) {
  const refresh = useRefresh();
  const { userId } = useAuth();
  const [error, setError] = useState('');

  async function add(values: Values) {
    const { error: failure } = await requireSupabase().rpc('add_admin', {
      p_email: String(values.email),
    });
    if (failure) throw failure;
    await refresh('admins');
  }

  async function remove(event: MouseEvent<HTMLButtonElement>) {
    // lido antes de esperar a resposta: depois disso o evento já não aponta para o botão
    const id = event.currentTarget.value;
    const accepted = await confirmAction({
      title: 'Remover este administrador?',
      message: 'A pessoa perde o acesso ao painel.',
      confirmLabel: 'Remover',
      danger: true,
    });
    if (!accepted) return;
    setError('');
    try {
      await deleteRow('admins', id, 'user_id');
      await refresh('admins');
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {admins.map((admin) => (
          <li key={admin.user_id} className="flex gap-3">
            {admin.email}
            {admin.user_id === userId ? (
              <span className="text-muted">(você)</span>
            ) : (
              <button type="button" className="text-red-300 underline" value={admin.user_id} onClick={remove}>
                Remover
              </button>
            )}
          </li>
        ))}
      </ul>
      {error && <Message tone="error">{error}</Message>}
      <EntityForm fields={NEW_ADMIN} submitLabel="Adicionar administrador" onSubmit={add} />
    </div>
  );
}

export default function SettingsPage() {
  const settings = useRows('app_settings', 'id');
  const events = useRows('events', 'year');
  const media = useMedia();
  const admins = useRows('admins');
  const queryClient = useQueryClient();
  // sem a migração 0006 o banco não tem essas colunas, e salvar falharia
  const sample = events.data?.[0];
  const hasReveal = !sample || 'nominee_animation' in sample;
  const hasTest = !sample || 'is_test' in sample;

  async function removeEvent(event: EventsRow) {
    if (event.is_test) {
      const { error } = await requireSupabase().rpc('delete_test_event', { p_event_id: event.id });
      if (error) throw error;
    } else {
      try {
        await deleteRow('events', event.id);
      } catch (cause) {
        // 23503 e 23001 = há categorias ou mídias ligadas à edição
        if (!['23503', '23001'].includes((cause as { code?: string }).code ?? '')) throw cause;
        throw new Error('Esta edição já tem cadastros. Se for um teste, clique em Editar, marque “É uma edição de teste”, salve e exclua.');
      }
    }
    // somem categorias, votos e, se for o caso, a edição ativa
    await queryClient.invalidateQueries();
  }

  return (
    <PageShell title="Configurações" queries={[settings, events, media, admins]}>
      {() => (
        <>
          <Panel title="Nome e cores" description="Como o prêmio aparece em todo o site.">
            <BrandingForm />
          </Panel>
          <Panel
            title="Edições"
            description="Uma edição por ano. É nela que ficam as categorias, os votos e os ajustes da cerimônia."
          >
            {!hasReveal && (
              <Message tone="error">
                Para escolher a animação dos indicados, execute supabase/migrations/0006_nominee_reveal.sql no SQL Editor.
              </Message>
            )}
            {!hasTest && (
              <Message tone="error">
                Para marcar edições de teste, execute supabase/migrations/0008_test_editions.sql no SQL Editor.
              </Message>
            )}
            <CrudSection
              table="events"
              rows={events.data ?? []}
              fields={eventFields(media.data ?? [], hasReveal, hasTest)}
              defaults={{
                year: new Date().getFullYear(),
                allow_vote_change: true,
                tie_rule: 'admin_choice',
                default_volume: 80,
                suspense_seconds: 6,
                countdown_seconds: 5,
                confetti_enabled: true,
                ...(hasTest && { is_test: false }),
                ...(hasReveal && { nominee_animation: 'subir', nominee_seconds: 4 }),
              }}
              prepare={publishEventMedia}
              removeMessage={removeEventMessage}
              onRemove={removeEvent}
              newLabel="Nova edição"
              emptyText="Nenhuma edição criada ainda. Comece por aqui."
              describe={describeEvent}
              renderItem={describeEvent}
            />
          </Panel>
          <Panel
            title="Página inicial e edição ativa"
            description="A edição ativa é a que o público vê e vota. Escolha depois de criar a edição acima."
          >
            {settings.data?.[0] && (
              <SiteForm settings={settings.data[0]} media={media.data ?? []} events={events.data ?? []} />
            )}
          </Panel>
          <Panel title="Administradores" description="Quem pode entrar neste painel.">
            <AdminUsers admins={admins.data ?? []} />
          </Panel>
        </>
      )}
    </PageShell>
  );
}
