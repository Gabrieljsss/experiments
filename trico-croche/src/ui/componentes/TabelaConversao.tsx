import { fmt, type Conversao } from '../../core/calculos.ts';
import type { ChaveConversaoRetangulo, ModoArredondamento } from '../../core/modelo.ts';

const LINHAS: { chave: ChaveConversaoRetangulo; rotulo: string; unidade: 'pts' | 'carr' }[] = [
  { chave: 'largura', rotulo: 'Largura', unidade: 'pts' },
  { chave: 'larguraBarra', rotulo: 'Largura da barra', unidade: 'pts' },
  { chave: 'alturaBarra', rotulo: 'Altura da barra (cada)', unidade: 'carr' },
  { chave: 'altura', rotulo: 'Altura do corpo', unidade: 'carr' },
];

/** Medida → exato → escolhido → cm real, com os candidatos para trocar o arredondamento. */
export function TabelaConversao(props: {
  conversoes: Record<string, Conversao>;
  modos: Partial<Record<ChaveConversaoRetangulo, ModoArredondamento>>;
  onModo: (chave: ChaveConversaoRetangulo, modo: ModoArredondamento | undefined) => void;
}) {
  const linhas = LINHAS.filter((l) => props.conversoes[l.chave]);
  return (
    <div className="conversoes">
      {linhas.map(({ chave, rotulo, unidade }) => {
        const c = props.conversoes[chave];
        const desvio = c.desvioPct;
        const candidatos = [c.abaixo, c.acima].filter((x, i, a): x is NonNullable<typeof x> =>
          !!x && a.findIndex((y) => y?.valor === x.valor) === i);
        const modo = props.modos[chave];
        return (
          <section className="conversao" key={chave} aria-label={rotulo}>
            <header className="conversao__topo">
              <h3>{rotulo}</h3>
              <span className="conversao__alvo">alvo {fmt(c.alvoCm)} cm</span>
            </header>
            <p className="conversao__conta">
              {fmt(c.alvoCm)} cm × amostra = <span className="conversao__exato">{fmt(c.exato, 2)}</span> →{' '}
              <strong>{c.valor} {unidade}</strong> = {fmt(c.realCm)} cm{' '}
              <span className={`conversao__desvio${Math.abs(desvio) > 3 && Math.abs(c.valor - c.exato) > 0.5 ? ' is-alto' : ''}`}>
                ({desvio >= 0 ? '+' : ''}{fmt(desvio)}%)
              </span>
            </p>
            {candidatos.length > 1 && (
              <div className="conversao__opcoes" role="radiogroup" aria-label={`Arredondamento de ${rotulo.toLowerCase()}`}>
                {candidatos.map((x) => {
                  const ativo = x.valor === c.valor;
                  const novoModo: ModoArredondamento = x.valor < c.exato ? 'baixo' : 'cima';
                  return (
                    <button key={x.valor} type="button" role="radio" aria-checked={ativo}
                      className={`chip-numero${ativo ? ' is-ativa' : ''}`}
                      onClick={() => props.onModo(chave, novoModo)}>
                      <strong>{x.valor} {unidade}</strong>
                      <span>{fmt(x.realCm)} cm</span>
                    </button>
                  );
                })}
                {modo && modo !== 'proximo' && (
                  <button type="button" className="link" onClick={() => props.onModo(chave, undefined)}>usar o mais próximo</button>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
