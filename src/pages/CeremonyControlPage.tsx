import { MonitorPlay } from 'lucide-react';
import { Link } from 'react-router';
import { BUTTON_CLASS } from '../components/ui/buttonClass';
import { Message } from '../components/ui/feedback';
import { PageShell } from '../components/ui/PageShell';
import { useCeremonyData } from '../features/ceremony/useCeremonyData';
import { EventPicker } from '../features/events/EventPicker';

export default function CeremonyControlPage() {
  const { event, events, select, queries } = useCeremonyData();

  return (
    <PageShell title="Cerimônia" queries={queries}>
      {() => {
        if (!event) return <Message>Crie uma edição em Configurações.</Message>;

        return (
          <>
            <EventPicker events={events.data ?? []} value={event.id} onSelect={select} />
            <ol className="list-decimal space-y-1 pl-5 text-muted">
              <li>Abra a tela da cerimônia e compartilhe essa janela no Discord.</li>
              <li>Os botões ficam nela mesma: comece em “Iniciar abertura”.</li>
              <li>Para treinar, deixe “Ensaio” marcado: nada é publicado.</li>
            </ol>
            <Link to={`/cerimonia?edicao=${event.id}`} className={BUTTON_CLASS}>
              <MonitorPlay aria-hidden className="size-5" />
              Abrir tela da cerimônia
            </Link>
          </>
        );
      }}
    </PageShell>
  );
}
