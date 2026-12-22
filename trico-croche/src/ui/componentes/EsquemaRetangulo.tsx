import { fmt } from '../../core/calculos.ts';
import type { Secao } from '../../core/modelo.ts';

/** Esquema da peça, em escala, com as cotas em pontos/carreiras e cm. */
export function EsquemaRetangulo({ secoes, ptsPorCm, carrPorCm }: { secoes: Secao[]; ptsPorCm: number; carrPorCm: number }) {
  if (!secoes.length) return null;
  const larguraCm = Math.max(...secoes.map((s) => (s.pontos ?? 0) / ptsPorCm));
  const alturas = secoes.map((s) => (s.carreiras ?? 0) / carrPorCm);
  const alturaCm = alturas.reduce((a, b) => a + b, 0);
  const W = 300, H = 300, margem = 54;
  const escala = Math.min((W - margem - 10) / larguraCm, (H - 40) / alturaCm);
  const w = larguraCm * escala;
  const x0 = 10 + (W - margem - 10 - w) / 2;
  let y = 20 + ((H - 40) - alturaCm * escala) / 2 + alturaCm * escala; // de baixo para cima
  const larguraSec = (s: Secao) => ((s.pontos ?? 0) / ptsPorCm) * escala;
  const topo = y - alturaCm * escala;

  return (
    <svg className="esquema" viewBox={`0 0 ${W} ${H + 24}`} role="img"
      aria-label={`Esquema: ${fmt(larguraCm)} por ${fmt(alturaCm)} centímetros`}>
      <defs>
        <pattern id="barra-hachura" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(90)">
          <rect width="6" height="6" className="esquema__barra-fundo" />
          <line x1="0" y1="0" x2="0" y2="6" className="esquema__barra-linha" />
        </pattern>
      </defs>
      {secoes.map((s, i) => {
        const h = alturas[i] * escala;
        const ws = larguraSec(s);
        y -= h;
        const xs = x0 + (w - ws) / 2;
        return (
          <g key={s.id}>
            <rect x={xs} y={y} width={ws} height={h} className={s.papel === 'barra' ? 'esquema__barra' : 'esquema__corpo'} />
            {h > 14 && (
              <text x={W - margem + 6} y={y + h / 2 + 4} className="esquema__cota">
                {s.carreiras} carr
              </text>
            )}
          </g>
        );
      })}
      <text x={x0 + w / 2} y={topo + alturaCm * escala + 18} textAnchor="middle" className="esquema__cota">
        {secoes[0].pontos} pts · {fmt(larguraCm)} cm
      </text>
      <text x={W - margem + 6} y={topo - 6} className="esquema__cota esquema__cota--total">{fmt(alturaCm)} cm</text>
    </svg>
  );
}
