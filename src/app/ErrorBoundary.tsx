import { Component, type ReactNode } from 'react';
import { Button } from '../components/ui/Button';

function reload() {
  window.location.reload();
}

// Única classe do projeto: o React ainda não oferece error boundary com hooks.
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <div role="alert" className="grid min-h-screen place-content-center gap-4 text-center">
        <p>Algo deu errado.</p>
        <Button onClick={reload}>Recarregar</Button>
      </div>
    );
  }
}
