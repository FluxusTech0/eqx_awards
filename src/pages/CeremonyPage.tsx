import { Link, useSearchParams } from 'react-router';
import { BUTTON_CLASS } from '../components/ui/buttonClass';
import { Loading, Message } from '../components/ui/feedback';
import { Presenter } from '../features/ceremony/Presenter';
import { useCeremonyData } from '../features/ceremony/useCeremonyData';
import { errorMessage } from '../lib/errors';

/** A tela compartilhada no Discord: palco e botões de quem apresenta. A rota exige admin. */
export default function CeremonyPage() {
  const [params] = useSearchParams();
  const { data, event, error } = useCeremonyData(params.get('edicao') ?? undefined);

  if (error) return <Message tone="error">{errorMessage(error)}</Message>;
  if (!data || !event) return <Loading />;
  if (event.status === 'draft' || event.status === 'voting_open') {
    return (
      <div className="space-y-4 p-8 text-center">
        <Message>Encerre a votação antes de começar a cerimônia.</Message>
        <Link to="/admin/votacao" className={BUTTON_CLASS}>
          Ir para a Votação
        </Link>
      </div>
    );
  }
  return <Presenter key={event.id} data={data} />;
}
