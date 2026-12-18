/**
 * Resumo copiável: texto puro com os números finais da receita.
 */
import { BARRAS, CATEGORIAS, PONTOS } from './catalogo.ts';
import { calcularGauge, fmt, indiceCaimento, texDoRotulo } from './calculos.ts';
import { gerarMolde, MOLDES, type SaidaMolde } from './moldes.ts';
import type { ModeloReceita } from './modelo.ts';

export function gerarResumo(m: ModeloReceita, saida: SaidaMolde = gerarMolde(m)): string {
  const L: string[] = [];
  const g = calcularGauge(m.amostras.find((a) => a.id === m.amostraPrincipalId)!);
  const a = m.amostras.find((x) => x.id === m.amostraPrincipalId)!;
  const tecnica = m.tecnica === 'trico' ? 'Tricô' : 'Crochê';
  const ponto = PONTOS[m.tecnica].find((p) => p.codigo === m.ponto.codigo);

  L.push(m.nome.toUpperCase(), '');
  L.push(`Técnica: ${tecnica} · Molde: ${MOLDES[m.molde.tipo].nome}`);
  const tex = m.fio.tex ?? (m.fio.rotulo ? texDoRotulo(m.fio.rotulo.metros, m.fio.rotulo.gramas) : undefined);
  const cat = m.fio.categoria && m.fio.categoria !== 'nao_sei' ? CATEGORIAS[m.fio.categoria].nome : undefined;
  const fio = [m.fio.nome, cat, m.fio.rotulo && `${m.fio.rotulo.metros} m / ${m.fio.rotulo.gramas} g`, tex && `${fmt(tex, 0)} tex`]
    .filter(Boolean).join(' · ');
  L.push(`Fio: ${fio || 'não informado'}`);
  L.push(`Agulha: ${fmt(m.ferramenta.diametroMm, 2)} mm`);
  let p = `Ponto: ${m.ponto.codigo === 'fantasia' ? m.ponto.fantasia?.nome ?? 'Ponto fantasia' : ponto?.nome ?? m.ponto.codigo}`;
  const mult = m.ponto.fantasia?.multiploPontos;
  if (mult) p += ` (múltiplo de ${mult.de} + ${mult.mais})`;
  L.push(p);
  if (m.ponto.codigo === 'fantasia' && m.ponto.fantasia?.legenda) L.push(`  Legenda: ${m.ponto.fantasia.legenda}`);
  if (m.ponto.barra) L.push(`Barra: ${m.ponto.barra.legenda ?? BARRAS[m.ponto.barra.codigo]?.nome ?? 'barra'}, ${fmt(m.ponto.barra.alturaCm)} cm`);
  L.push(`Amostra: ${a.pontos} pts × ${a.carreiras} carr em ${fmt(a.larguraCm)} × ${fmt(a.alturaCm)} cm` +
    ` → ${fmt(g.pts10)} pts e ${fmt(g.carr10)} carr em 10 cm${a.lavadaBloqueada ? ' (lavada/bloqueada)' : ''}`);
  const c = indiceCaimento({ tecnica: m.tecnica, ferramenta: m.ferramenta, fio: m.fio, ponto: m.ponto, gauge: g });
  if (c.classe) L.push(`Caimento estimado: ${c.classe} (índice ${fmt(c.indice!, 2)}, confiança ${({ alta: 'alta', media: 'média', baixa: 'baixa', nenhuma: '—' })[c.confianca]})`);

  L.push('', 'INSTRUÇÕES');
  saida.instrucoes.forEach((t, i) => L.push(`${i + 1}. ${t}`));

  const alertas = saida.avisos.filter((x) => x.nivel !== 'info');
  if (alertas.length) {
    L.push('', 'ATENÇÃO');
    alertas.forEach((x) => L.push(`- ${x.mensagem}`));
  }
  L.push('', 'Números calculados a partir da sua amostra. Confira as medidas durante o trabalho.');
  return L.join('\n');
}
