import { useEffect, useState } from 'react';

export type Passo = 'setup' | 'molde' | 'resumo';
export type Rota = { tela: 'home' } | { tela: 'modelo'; id: string; passo: Passo };

export function lerRota(hash = location.hash): Rota {
  const [, tela, id, passo] = hash.replace(/^#/, '').split('/');
  if (tela === 'modelo' && id) {
    return { tela: 'modelo', id, passo: passo === 'molde' || passo === 'resumo' ? passo : 'setup' };
  }
  return { tela: 'home' };
}

export function irPara(r: Rota) {
  location.hash = r.tela === 'home' ? '#/' : `#/modelo/${r.id}/${r.passo}`;
}

export function useRota(): Rota {
  const [rota, setRota] = useState(lerRota);
  useEffect(() => {
    const f = () => { setRota(lerRota()); window.scrollTo(0, 0); };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return rota;
}
