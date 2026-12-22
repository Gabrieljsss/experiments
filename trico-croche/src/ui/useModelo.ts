import { useCallback, useEffect, useRef, useState } from 'react';
import type { ModeloReceita } from '../core/modelo.ts';
import { repositorio } from '../storage/indexeddb.ts';
import { paraSalvar } from './derivados.ts';

export type EstadoSalvo = 'carregando' | 'salvo' | 'salvando' | 'erro' | 'nao_encontrado';

/** Carrega um modelo e salva automaticamente 400 ms depois de cada alteração. */
export function useModelo(id: string) {
  const [modelo, setModelo] = useState<ModeloReceita>();
  const [estado, setEstado] = useState<EstadoSalvo>('carregando');
  const pendente = useRef<ModeloReceita | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);

  const gravar = useCallback(async () => {
    window.clearTimeout(timer.current);
    const m = pendente.current;
    if (!m) return;
    pendente.current = undefined;
    try {
      await repositorio.salvar(paraSalvar(m));
      setEstado((e) => (pendente.current ? e : 'salvo'));
    } catch {
      setEstado('erro');
    }
  }, []);

  useEffect(() => {
    let vivo = true;
    setEstado('carregando');
    repositorio.obter(id).then(
      (m) => { if (!vivo) return; setModelo(m); setEstado(m ? 'salvo' : 'nao_encontrado'); },
      () => vivo && setEstado('erro'),
    );
    return () => { vivo = false; void gravar(); };
  }, [id, gravar]);

  useEffect(() => {
    const f = () => { if (document.visibilityState === 'hidden') void gravar(); };
    document.addEventListener('visibilitychange', f);
    addEventListener('pagehide', f);
    return () => { document.removeEventListener('visibilitychange', f); removeEventListener('pagehide', f); };
  }, [gravar]);

  const atualizar = useCallback((f: (m: ModeloReceita) => ModeloReceita) => {
    setModelo((atual) => {
      if (!atual) return atual;
      const novo = f(atual);
      pendente.current = novo;
      return novo;
    });
    setEstado('salvando');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void gravar(), 400);
  }, [gravar]);

  return { modelo, estado, atualizar };
}
