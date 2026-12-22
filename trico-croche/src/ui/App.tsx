import { useCallback, useRef, useState } from 'react';
import { ModeloLayout } from './telas/ModeloLayout.tsx';
import { Home } from './telas/Home.tsx';
import { useRota } from './rotas.ts';

export function App() {
  const rota = useRota();
  const [toast, setToast] = useState<string>();
  const timer = useRef<number | undefined>(undefined);
  const avisar = useCallback((t: string) => {
    setToast(t);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(undefined), 2400);
  }, []);

  return (
    <>
      {rota.tela === 'home'
        ? <Home avisar={avisar} />
        : <ModeloLayout key={rota.id} id={rota.id} passo={rota.passo} avisar={avisar} />}
      <div className={`toast${toast ? ' is-visivel' : ''}`} role="status" aria-live="polite">{toast}</div>
    </>
  );
}
