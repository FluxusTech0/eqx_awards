import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <div className="p-6 text-center">
      <h1 className="text-3xl text-gold">Página não encontrada</h1>
      <Link to="/" className="mt-4 inline-block underline">
        Voltar ao início
      </Link>
    </div>
  );
}
