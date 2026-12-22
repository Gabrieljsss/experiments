import { useEffect, useState } from 'react';
import { supabase } from '../storage/nuvem.ts';
import { estadoAtual, iniciar, observar, parar, type EstadoSync } from '../storage/sincronizacao.ts';

export interface Sessao {
  carregando: boolean;
  userId?: string;
  email?: string;
}

/** Sessão do Supabase. Liga a sincronização quando há alguém logado. */
export function useSessao(): Sessao {
  const [s, setS] = useState<Sessao>({ carregando: !!supabase });
  useEffect(() => {
    if (!supabase) return;
    const aplicar = (u?: { id: string; email?: string }) => setS({ carregando: false, userId: u?.id, email: u?.email });
    supabase.auth.getSession().then(({ data }) => aplicar(data.session?.user));
    const { data } = supabase.auth.onAuthStateChange((_e, sessao) => aplicar(sessao?.user));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!s.userId) return;
    void iniciar(s.userId);
    return () => parar();
  }, [s.userId]);
  return s;
}

export function useEstadoSync(): EstadoSync {
  const [e, setE] = useState(estadoAtual);
  useEffect(() => observar(setE), []);
  return e;
}
