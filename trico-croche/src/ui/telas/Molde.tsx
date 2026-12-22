import { MOLDES } from '../../core/moldes.ts';
import type { ModeloReceita, ParamsRetangulo } from '../../core/modelo.ts';
import { Avisos } from '../componentes/Avisos.tsx';
import { CampoNumero } from '../componentes/CampoNumero.tsx';
import { EsquemaRetangulo } from '../componentes/EsquemaRetangulo.tsx';
import { Escolha } from '../componentes/Escolha.tsx';
import { TabelaConversao } from '../componentes/TabelaConversao.tsx';
import type { Derivados } from '../derivados.ts';

type Atualizar = (f: (m: ModeloReceita) => ModeloReceita) => void;

const CARTOES = [
  { tipo: 'retangulo', nome: 'Retângulo / painel', texto: 'Cachecol, manta, frente ou costas retas.', disponivel: true },
  { tipo: 'raglan_topdown', nome: 'Raglan top-down', texto: 'Blusa de cima para baixo, sem costuras.', disponivel: false, quando: 'na próxima versão' },
] as const;

export function Molde({ modelo: m, d, atualizar }: { modelo: ModeloReceita; d: Derivados; atualizar: Atualizar }) {
  const gerador = MOLDES[m.molde.tipo];
  const medidas = m.medidas[m.tamanhoAtivoId] ?? {};
  const params = m.molde.tipo === 'retangulo' ? m.molde.params : undefined;

  const setParams = (p: Partial<ParamsRetangulo>) => atualizar((x) =>
    x.molde.tipo === 'retangulo' ? { ...x, molde: { ...x.molde, params: { ...x.molde.params, ...p } } } : x);
  const setMedida = (chave: string, v?: number) => atualizar((x) => ({
    ...x, medidas: { ...x.medidas, [x.tamanhoAtivoId]: { ...x.medidas[x.tamanhoAtivoId], [chave]: v } },
  }));

  return (
    <div className="molde">
      <section className="cartao">
        <h2>Molde base</h2>
        <div className="cartoes-molde" role="radiogroup" aria-label="Molde base">
          {CARTOES.map((c) => (
            <button key={c.tipo} type="button" role="radio" aria-checked={m.molde.tipo === c.tipo} disabled={!c.disponivel}
              className={`cartao-molde${m.molde.tipo === c.tipo ? ' is-ativo' : ''}`}>
              <strong>{c.nome}</strong>
              <span>{c.texto}</span>
              {!c.disponivel && <span className="selo">{c.quando}</span>}
            </button>
          ))}
        </div>
      </section>

      {params ? (
        <>
          <section className="cartao">
            <h2>Medidas</h2>
            <div className="grade-2">
              {gerador.medidas.map((md) => (
                <CampoNumero key={md.chave} rotulo={md.rotulo.replace(' (cm)', '')} unidade="cm" min={1}
                  valor={medidas[md.chave]} onChange={(v) => setMedida(md.chave, v)} />
              ))}
            </div>
            <CampoNumero rotulo="Ourelas (cada lado)" unidade="pts" inteiro min={0} valor={params.ourelas}
              dica="Pontos de borda, fora do padrão do ponto." onChange={(v) => setParams({ ourelas: v ?? 0 })} />
            {m.ponto.barra && (
              <Escolha rotulo="Onde vai a barra" valor={params.barra?.onde ?? 'nenhuma'}
                opcoes={[{ valor: 'inferior', texto: 'Só embaixo' }, { valor: 'inferior_superior', texto: 'Embaixo e em cima' }, { valor: 'nenhuma', texto: 'Sem barra' }]}
                onChange={(v) => setParams({ barra: v === 'nenhuma' ? undefined : { onde: v } })} />
            )}
            <label className="checkbox">
              <input type="checkbox" checked={params.carreirasPares !== false}
                onChange={(e) => setParams({ carreirasPares: e.target.checked })} />
              Número par de carreiras em cada parte (termina sempre do mesmo lado)
            </label>
          </section>

          <section className="cartao">
            <h2>Conversão</h2>
            {d.bloqueio ? <Avisos avisos={[d.bloqueio]} /> : d.saida && (
              <>
                <TabelaConversao conversoes={d.saida.conversoes} modos={params.arredondamento ?? {}}
                  onModo={(chave, modo) => setParams({ arredondamento: { ...params.arredondamento, [chave]: modo } })} />
                <Avisos avisos={d.saida.avisos} />
              </>
            )}
          </section>

          {d.saida && !d.bloqueio && d.gauge && (
            <section className="cartao">
              <h2>Esquema</h2>
              <EsquemaRetangulo secoes={d.saida.secoes} ptsPorCm={d.gauge.ptsPorCm} carrPorCm={d.gauge.carrPorCm} />
            </section>
          )}
        </>
      ) : (
        <section className="cartao">
          <p>Este modelo usa o molde “{gerador.nome}”, que ganha tela própria na próxima versão. O resumo continua disponível.</p>
        </section>
      )}
    </div>
  );
}
