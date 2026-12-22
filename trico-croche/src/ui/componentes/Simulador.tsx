import type { ReactElement } from 'react';
import { fmt, type Caimento, type ClasseCaimento } from '../../core/calculos.ts';
import type { Tecnica } from '../../core/modelo.ts';

const ROTULO: Record<ClasseCaimento, string> = {
  duro: 'Duro / fechado',
  firme: 'Firme',
  equilibrado: 'Equilibrado',
  solto: 'Solto / fluido',
  esburacado: 'Esburacado',
};
const EXPLICA: Record<ClasseCaimento, string> = {
  duro: 'Tecido rígido e pesado. Experimente uma agulha maior.',
  firme: 'Tecido encorpado, bom para bolsas, almofadas e peças estruturadas.',
  equilibrado: 'Boa relação entre fio, agulha e ponto.',
  solto: 'Tecido macio, com caimento. Bom para xales e peças fluidas.',
  esburacado: 'Os pontos tendem a abrir. Experimente uma agulha menor.',
};
const FONTE = { amostra: 'pela sua amostra', estimativa: 'estimado pelo fio e agulha', indisponivel: '' };
const CONF = { alta: 'alta', media: 'média', baixa: 'baixa', nenhuma: '' };

const ESCALA: ClasseCaimento[] = ['duro', 'firme', 'equilibrado', 'solto', 'esburacado'];

/** Quadradinho esquemático: o espaçamento entre os pontos acompanha o índice. */
export function Simulador({ caimento, tecnica }: { caimento: Caimento; tecnica: Tecnica }) {
  const { indice, classe } = caimento;
  const T = 132; // lado do quadrado em px (viewBox)
  const laco = 18; // tamanho fixo do ponto
  const passo = indice ? Math.min(34, Math.max(11, laco * indice)) : laco;
  const n = Math.ceil(T / passo) + 1;
  const tom = classe === 'duro' ? 0.95 : classe === 'firme' ? 0.85 : 0.75;

  const pontos: ReactElement[] = [];
  if (indice) {
    for (let lin = 0; lin < n; lin++) {
      for (let col = 0; col < n; col++) {
        const x = col * passo + (tecnica === 'croche' && lin % 2 ? passo / 2 : 0) - passo / 3;
        const y = lin * passo - passo / 3;
        pontos.push(
          tecnica === 'trico' ? (
            <g key={`${lin}-${col}`} transform={`translate(${x} ${y})`}>
              <ellipse cx={laco * 0.3} cy={laco * 0.5} rx={laco * 0.22} ry={laco * 0.46} transform={`rotate(-28 ${laco * 0.3} ${laco * 0.5})`} />
              <ellipse cx={laco * 0.7} cy={laco * 0.5} rx={laco * 0.22} ry={laco * 0.46} transform={`rotate(28 ${laco * 0.7} ${laco * 0.5})`} />
            </g>
          ) : (
            <g key={`${lin}-${col}`} transform={`translate(${x} ${y})`}>
              <ellipse cx={laco * 0.5} cy={laco * 0.2} rx={laco * 0.4} ry={laco * 0.16} />
              <rect x={laco * 0.4} y={laco * 0.3} width={laco * 0.2} height={laco * 0.62} rx={laco * 0.1} />
            </g>
          ),
        );
      }
    }
  }

  return (
    <div className="simulador">
      <svg className={`simulador__quadro${classe ? ` simulador--${classe}` : ''}`} viewBox={`0 0 ${T} ${T}`} role="img"
        aria-label={classe ? `Simulação: ${ROTULO[classe]}` : 'Simulação indisponível'}>
        <defs><clipPath id="sim-clip"><rect width={T} height={T} rx="10" /></clipPath></defs>
        <rect width={T} height={T} rx="10" className="simulador__fundo" />
        <g clipPath="url(#sim-clip)" className="simulador__pontos" style={{ fillOpacity: tom }}>{pontos}</g>
        {!indice && <text x={T / 2} y={T / 2 + 5} textAnchor="middle" className="simulador__vazio">?</text>}
      </svg>
      <div className="simulador__texto">
        {classe ? (
          <>
            <p className="simulador__classe">{ROTULO[classe]}</p>
            <ol className="simulador__escala" aria-label="Escala de caimento">
              {ESCALA.map((c) => <li key={c} className={c === classe ? 'is-ativa' : ''} title={ROTULO[c]} />)}
            </ol>
            <p>{EXPLICA[classe]}</p>
            <p className="simulador__meta">
              Índice {fmt(indice!, 2)} · {FONTE[caimento.fonte]} · confiança {CONF[caimento.confianca]}
            </p>
          </>
        ) : (
          <p>Informe a espessura do fio (ou TEX/metragem) ou faça a amostra para ver a simulação.</p>
        )}
        <p className="simulador__aviso">Estimativa visual. A sua amostra real sempre prevalece.</p>
      </div>
    </div>
  );
}
