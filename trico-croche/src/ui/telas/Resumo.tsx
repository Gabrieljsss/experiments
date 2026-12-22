import { useLayoutEffect, useRef } from 'react';
import type { ModeloReceita } from '../../core/modelo.ts';
import { repositorio } from '../../storage/indexeddb.ts';
import { Avisos } from '../componentes/Avisos.tsx';
import { baixar, nomeArquivo } from '../baixar.ts';
import type { Derivados } from '../derivados.ts';

export function Resumo({ modelo: m, d, avisar }: { modelo: ModeloReceita; d: Derivados; avisar: (t: string) => void }) {
  const caixa = useRef<HTMLTextAreaElement>(null);
  const texto = d.resumo;

  // Altura acompanha o texto (as linhas quebram no celular).
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const ajustar = () => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; };
    ajustar();
    addEventListener('resize', ajustar);
    return () => removeEventListener('resize', ajustar);
  }, [texto]);

  async function copiar() {
    if (!texto) return;
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      caixa.current?.select();
      document.execCommand('copy');
    }
    avisar('Resumo copiado');
  }

  async function compartilhar() {
    try { await navigator.share({ title: m.nome, text: texto }); } catch { /* cancelado */ }
  }

  if (!texto) {
    return (
      <section className="cartao">
        <h2>Resumo</h2>
        <p>Ainda faltam dados para montar a receita.</p>
        {d.bloqueio && <Avisos avisos={[d.bloqueio]} />}
      </section>
    );
  }

  return (
    <section className="cartao resumo">
      <h2>Resumo</h2>
      <p className="descricao">Texto pronto para copiar, colar numa nota ou mandar por mensagem.</p>
      <textarea ref={caixa} className="caixa-resumo" readOnly value={texto}
        aria-label="Resumo da receita" onFocus={(e) => e.target.select()} />
      <div className="linha-botoes">
        <button type="button" className="botao botao--primario" onClick={copiar}>Copiar</button>
        {'share' in navigator && <button type="button" className="botao" onClick={compartilhar}>Compartilhar</button>}
        <button type="button" className="botao" onClick={() => baixar(new Blob([texto], { type: 'text/plain;charset=utf-8' }), nomeArquivo(m.nome, 'txt'))}>Baixar .txt</button>
        <button type="button" className="botao" onClick={async () => baixar(await repositorio.exportar([m.id]), nomeArquivo(m.nome, 'json'))}>Exportar modelo (.json)</button>
      </div>
    </section>
  );
}
