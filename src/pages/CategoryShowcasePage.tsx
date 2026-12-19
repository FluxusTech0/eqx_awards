import { Loading, Message } from '../components/ui/feedback';
import { CategoryGrid } from '../features/categories/CategoryGrid';
import { CategorySlider } from '../features/categories/CategorySlider';
import { useActiveEvent } from '../features/home/useActiveEvent';
import { useSettings } from '../features/settings/useSettings';
import { supabase } from '../lib/supabase';

function Showcase() {
  const { settings } = useSettings();
  const event = useActiveEvent(settings.active_event_id);

  if (event.error) return <Message tone="error">Não foi possível carregar as categorias.</Message>;
  if (event.isLoading) return <Loading />;
  if (!event.data || event.data.categories.length === 0) {
    return <p className="text-center text-muted">As categorias serão anunciadas em breve.</p>;
  }

  return (
    <>
      <CategorySlider categories={event.data.categories} />
      <CategoryGrid categories={event.data.categories} />
    </>
  );
}

export default function CategoryShowcasePage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
      <h1 className="text-center text-4xl text-gold">Categorias</h1>
      {supabase ? <Showcase /> : <Message>As categorias aparecem quando o site for configurado.</Message>}
    </div>
  );
}
