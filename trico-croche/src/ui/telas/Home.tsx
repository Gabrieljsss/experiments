import { useEffect, useRef, useState } from 'react';
import { MOLDES } from '../../core/moldes.ts';
import { nuvemConfigurada } from '../../config.ts';
import { local, repositorio } from '../../storage/indexeddb.ts';
import { sair } from '../../storage/nuvem.ts';
import { observarDados, parar, sincronizar } from '../../storage/sincronizacao.ts';
import { StatusSync } from '../componentes/StatusSync.tsx';
import { useEstadoSync } from '../sessao.ts';
import type { ResumoLista } from '../../storage/repositorio.ts';
import { baixar } from '../baixar.ts';
import { novoModelo } from '../novoModelo.ts';
import { irPara } from '../rotas.ts';

function quando(iso: string): string {
  const d = new Date(iso);
  const dias = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  if (dias <= 0) return `hoje, ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  if (dias === 1) return 'ontem';
  if (dias < 7) return `há ${dias} dias`;
  return d.toLocaleDateString('pt-BR');
}

export function Home({ avisar, email }: { avisar: (t: string) => void; email?: string }) {
  const [lista, setLista] = useState<ResumoLista[]>();
  const [erro, setErro] = useState<string>();
  const arquivo = useRef<HTMLInputElement>(null);

  const recarregar = () => repositorio.listar().then(setLista, () => setErro('Não foi possível ler os modelos salvos neste navegador.'));
  useEffect(() => { void recarregar(); return observarDados(() => void recarregar()); }, []);
  const sync = useEstadoSync();

  async function sairDaConta() {
    await sincronizar();
    const pendentes = (await local.fila()).length;
    const aviso = pendentes
      ? `${pendentes} alteração(ões) ainda não foram enviadas e serão perdidas neste aparelho. Sair mesmo assim?`
      : 'Sair da conta? A cópia dos modelos neste aparelho será apagada (eles continuam na nuvem).';
    if (!confirm(aviso)) return;
    parar();
    try { await sair(); } finally { await local.limpar(); }
  }

  async function criar() {
    const m = novoModelo();
    await repositorio.salvar(m);
    irPara({ tela: 'modelo', id: m.id, passo: 'setup' });
  }

  async function excluir(m: ResumoLista) {
    if (!confirm(`Excluir “${m.nome}”? Isso não pode ser desfeito.`)) return;
    await repositorio.excluir(m.id);
    avisar('Modelo excluído');
    void recarregar();
  }

  async function exportarTodos() {
    baixar(await repositorio.exportar(), `trico-croche-backup-${new Date().toISOString().slice(0, 10)}.json`);
  }

  async function importar(f: File) {
    try {
      const r = await repositorio.importar(f);
      avisar(`${r.importados} modelo(s) importado(s)${r.ignorados ? `, ${r.ignorados} ignorado(s)` : ''}`);
      void recarregar();
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não foi possível importar o arquivo.');
    }
  }

  return (
    <main className="pagina">
      <header className="home__topo">
        <img src="./icon.svg" alt="" width="44" height="44" />
        <div>
          <h1>Tricô & Crochê</h1>
          <p className="subtitulo">Medidas em pontos e carreiras, a partir da sua amostra.</p>
        </div>
      </header>

      {nuvemConfigurada && email && (
        <div className="conta">
          <div className="conta__linha">
            <span className="conta__email">{email}</span>
            <button type="button" className="link" onClick={sairDaConta}>Sair</button>
          </div>
          <StatusSync estado={sync} onTentar={() => void sincronizar()} />
        </div>
      )}

      <button type="button" className="botao botao--primario botao--grande" onClick={criar}>+ Novo modelo</button>

      <section aria-labelledby="titulo-lista">
        <h2 id="titulo-lista" className="secao-titulo">Meus modelos</h2>
        {erro && <p className="aviso aviso--erro">{erro}</p>}
        {lista && lista.length === 0 && (
          <div className="vazio">
            <p><strong>Nenhum modelo ainda.</strong></p>
            <p>Crie o primeiro: escolha a técnica, informe a amostra e as medidas, e o app calcula os números.</p>
          </div>
        )}
        <ul className="lista-modelos">
          {lista?.map((m) => (
            <li key={m.id} className="cartao-modelo">
              <a className="cartao-modelo__principal" href={`#/modelo/${m.id}/setup`}>
                <span className={`selo selo--${m.tecnica}`}>{m.tecnica === 'trico' ? 'Tricô' : 'Crochê'}</span>
                <strong className="cartao-modelo__nome">{m.nome}</strong>
                <span className="cartao-modelo__meta">{MOLDES[m.molde]?.nome ?? m.molde} · editado {quando(m.atualizadoEm)}</span>
              </a>
              <div className="cartao-modelo__acoes">
                <a className="botao botao--pequeno" href={`#/modelo/${m.id}/resumo`}>Resumo</a>
                <button type="button" className="botao botao--pequeno" onClick={async () => { await repositorio.duplicar(m.id); avisar('Modelo duplicado'); void recarregar(); }}>Duplicar</button>
                <button type="button" className="botao botao--pequeno botao--perigo" onClick={() => excluir(m)}>Excluir</button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="backup" aria-labelledby="titulo-backup">
        <h2 id="titulo-backup" className="secao-titulo">Backup</h2>
        <p>{nuvemConfigurada
          ? 'Os modelos ficam na sua conta e numa cópia neste aparelho. Se quiser, exporte também um arquivo.'
          : 'Os modelos ficam só neste navegador. Exporte um arquivo de vez em quando para não perder nada.'}</p>
        <div className="linha-botoes">
          <button type="button" className="botao" onClick={exportarTodos} disabled={!lista?.length}>Exportar todos (.json)</button>
          <button type="button" className="botao" onClick={() => arquivo.current?.click()}>Importar…</button>
          <input ref={arquivo} type="file" accept="application/json,.json" hidden
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void importar(f); e.target.value = ''; }} />
        </div>
      </section>
    </main>
  );
}
