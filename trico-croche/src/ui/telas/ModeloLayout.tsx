import { useMemo } from 'react';
import { nuvemConfigurada } from '../../config.ts';
import { derivar } from '../derivados.ts';
import { useEstadoSync } from '../sessao.ts';
import { irPara, type Passo } from '../rotas.ts';
import { useModelo } from '../useModelo.ts';
import { Molde } from './Molde.tsx';
import { Resumo } from './Resumo.tsx';
import { Setup } from './Setup.tsx';

const PASSOS: { id: Passo; texto: string }[] = [
  { id: 'setup', texto: 'Setup' },
  { id: 'molde', texto: 'Molde' },
  { id: 'resumo', texto: 'Resumo' },
];
const ESTADO = { carregando: 'Carregando…', salvo: 'Salvo', salvando: 'Salvando…', erro: 'Erro ao salvar', nao_encontrado: '' };

export function ModeloLayout({ id, passo, avisar }: { id: string; passo: Passo; avisar: (t: string) => void }) {
  const { modelo, estado, atualizar } = useModelo(id);
  const d = useMemo(() => (modelo ? derivar(modelo) : undefined), [modelo]);
  const sync = useEstadoSync();
  // Com a nuvem ligada, "Salvo" diz onde: na conta ou só no aparelho (sem conexão).
  const textoEstado = estado !== 'salvo' || !nuvemConfigurada ? ESTADO[estado]
    : sync.fase === 'ok' && sync.pendentes === 0 ? 'Salvo na nuvem'
    : sync.fase === 'erro' ? 'Erro na nuvem'
    : sync.fase === 'sincronizando' ? 'Enviando…'
    : 'Salvo no aparelho';

  if (estado === 'nao_encontrado') {
    return (
      <main className="pagina">
        <p className="aviso aviso--erro">Modelo não encontrado neste navegador.</p>
        <a className="botao" href="#/">Voltar para a lista</a>
      </main>
    );
  }
  if (!modelo || !d) return <main className="pagina"><p>Carregando…</p></main>;

  const i = PASSOS.findIndex((p) => p.id === passo);
  return (
    <>
      <header className="barra-topo">
        <div className="barra-topo__linha">
          <a className="voltar" href="#/" aria-label="Voltar para meus modelos">‹</a>
          <input className="nome-modelo" aria-label="Nome do modelo" value={modelo.nome}
            onChange={(e) => { const nome = e.target.value; atualizar((m) => ({ ...m, nome })); }}
            onBlur={(e) => { if (!e.target.value.trim()) atualizar((m) => ({ ...m, nome: 'Modelo sem nome' })); }} />
          <span className={`estado-salvo estado-salvo--${estado}`} aria-live="polite">{textoEstado}</span>
        </div>
        <nav className="passos" aria-label="Etapas">
          {PASSOS.map((p, n) => (
            <a key={p.id} href={`#/modelo/${id}/${p.id}`} className={`passo${p.id === passo ? ' is-ativo' : ''}`}
              aria-current={p.id === passo ? 'step' : undefined}>
              <span className="passo__n">{n + 1}</span>{p.texto}
            </a>
          ))}
        </nav>
      </header>
      <main className="pagina pagina--com-barra">
        {passo === 'setup' && <Setup modelo={modelo} d={d} atualizar={atualizar} />}
        {passo === 'molde' && <Molde modelo={modelo} d={d} atualizar={atualizar} />}
        {passo === 'resumo' && <Resumo modelo={modelo} d={d} avisar={avisar} />}
        <nav className="rodape-passos">
          {i > 0 ? <button type="button" className="botao" onClick={() => irPara({ tela: 'modelo', id, passo: PASSOS[i - 1].id })}>‹ {PASSOS[i - 1].texto}</button> : <span />}
          {i < PASSOS.length - 1 && (
            <button type="button" className="botao botao--primario" onClick={() => irPara({ tela: 'modelo', id, passo: PASSOS[i + 1].id })}>
              {PASSOS[i + 1].texto} ›
            </button>
          )}
        </nav>
      </main>
    </>
  );
}
