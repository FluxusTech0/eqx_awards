import { confirmAction } from '../components/ui/confirmStore';
import { useState, type ChangeEvent } from 'react';
import { CrudSection } from '../components/ui/CrudSection';
import { Message } from '../components/ui/feedback';
import type { Field, Values } from '../components/ui/fields';
import { PageShell } from '../components/ui/PageShell';
import { publishMedia } from '../features/media/api';
import { mediaOptions, useMedia } from '../features/media/useMedia';
import { saveRow, useRefresh, useRows } from '../lib/crud';
import type { ParticipantsRow } from '../lib/database.types';
import { errorMessage } from '../lib/errors';
import { requireSupabase } from '../lib/supabase';

async function publishAvatar(values: Values): Promise<Values> {
  return { ...values, avatar_media_id: await publishMedia(values.avatar_media_id as string | null) };
}

function describe(person: ParticipantsRow) {
  return person.display_name;
}

function Person({ person }: { person: ParticipantsRow }) {
  const refresh = useRefresh();
  // O código só existe nesta tela, logo após ser gerado.
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  async function run(operation: () => Promise<unknown>) {
    setError('');
    try {
      await operation();
      await refresh('participants');
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  async function handleGenerate() {
    if (person.has_code) {
      const accepted = await confirmAction({
        title: `Gerar outro código para ${person.display_name}?`,
        message: 'O código anterior deixa de funcionar.',
        confirmLabel: 'Gerar novo',
      });
      if (!accepted) return;
    }
    void run(async () => {
      const { data, error: failure } = await requireSupabase().rpc('generate_code', {
        p_participant_id: person.id,
      });
      if (failure) throw failure;
      setCode(data);
    });
  }

  function handleCopy() {
    void navigator.clipboard.writeText(`${person.display_name}: ${code}`);
  }

  function handleCanVote(event: ChangeEvent<HTMLInputElement>) {
    const { checked } = event.target;
    void run(() => saveRow('participants', { can_vote: checked }, person.id));
  }

  return (
    <div className="space-y-2">
      <p>{person.display_name}</p>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <label className="flex gap-2">
          <input type="checkbox" checked={person.can_vote} onChange={handleCanVote} />
          Pode votar
        </label>
        <button type="button" className="underline" onClick={handleGenerate}>
          {person.has_code ? 'Gerar novo código' : 'Gerar código'}
        </button>
      </div>
      {code && (
        <p role="status" className="flex flex-wrap items-center gap-3">
          <code className="text-lg tracking-widest text-gold">{code}</code>
          <button type="button" className="text-sm underline" onClick={handleCopy}>
            Copiar
          </button>
          <span className="text-sm text-muted">Anote agora: ele não será mostrado de novo.</span>
        </p>
      )}
      {error && <Message tone="error">{error}</Message>}
    </div>
  );
}

function renderItem(person: ParticipantsRow) {
  return <Person person={person} />;
}

export default function ParticipantsPage() {
  const participants = useRows('participants', 'display_name');
  const media = useMedia();

  const fields: Field[] = [
    { name: 'display_name', label: 'Nome', required: true, maxLength: 80 },
    {
      name: 'avatar_media_id',
      label: 'Avatar (foto do rosto)',
      type: 'image',
      options: mediaOptions(media.data ?? [], 'image'),
      hint: 'Aparece na estatueta.',
    },
  ];

  return (
    <PageShell title="Participantes" queries={[participants, media]}>
      {() => (
        <>
          <Message>O código aparece uma única vez. Copie e envie no privado para a pessoa.</Message>
          <CrudSection
            table="participants"
            rows={participants.data ?? []}
            fields={fields}
            prepare={publishAvatar}
            emptyText="Nenhuma pessoa cadastrada."
            describe={describe}
            renderItem={renderItem}
          />
        </>
      )}
    </PageShell>
  );
}
