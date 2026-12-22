/**
 * Fórmulas puras (sem DOM, sem armazenamento). Ver docs/FORMULAS.md.
 */
import { CAIMENTO, CATEGORIAS, PONTOS } from './catalogo.ts';
import type { Amostra, Aviso, ConfigPonto, Ferramenta, Fio, ModoArredondamento, Multiplo, Tecnica } from './modelo.ts';

export type { ModoArredondamento };

// ---------------------------------------------------------------------------
// 1. Amostra
// ---------------------------------------------------------------------------

export interface Gauge {
  ptsPorCm: number;
  carrPorCm: number;
  /** Conveniência para exibir: pontos e carreiras em 10 cm. */
  pts10: number;
  carr10: number;
}

export function calcularGauge(a: Pick<Amostra, 'larguraCm' | 'pontos' | 'alturaCm' | 'carreiras'>): Gauge {
  for (const k of ['larguraCm', 'pontos', 'alturaCm', 'carreiras'] as const) {
    const v = a[k];
    if (!(typeof v === 'number' && v > 0)) throw new Error(`Amostra inválida: ${k} deve ser > 0`);
  }
  const ptsPorCm = a.pontos / a.larguraCm;
  const carrPorCm = a.carreiras / a.alturaCm;
  return { ptsPorCm, carrPorCm, pts10: ptsPorCm * 10, carr10: carrPorCm * 10 };
}

// ---------------------------------------------------------------------------
// 2. Arredondamento com restrições (múltiplos, ourelas, paridade)
// ---------------------------------------------------------------------------

/**
 * Exige que (n − fora) = de × k + mais, com k ≥ 0.
 * `fora` = pontos que não entram no padrão (ex.: 2 ourelas).
 */
export interface Restricao {
  multiplo: Multiplo;
  fora?: number;
  rotulo?: string;
}

export function satisfaz(n: number, restricoes: Restricao[]): boolean {
  return restricoes.every(({ multiplo: { de, mais }, fora = 0 }) => {
    const util = n - fora - mais;
    return util >= 0 && util % de === 0;
  });
}

export interface Conversao {
  alvoCm: number;
  /** Valor exato antes de arredondar (ex.: 87,4). */
  exato: number;
  /** Valor escolhido (inteiro que respeita as restrições). */
  valor: number;
  /** Medida que o valor escolhido realmente dá. */
  realCm: number;
  desvioCm: number;
  desvioPct: number;
  /** Candidatos mais próximos abaixo/acima, para o usuário escolher. */
  abaixo?: { valor: number; realCm: number };
  acima?: { valor: number; realCm: number };
  avisos: Aviso[];
}

/**
 * Converte cm → pontos (ou carreiras) respeitando todas as restrições.
 * Busca o menor candidato ≥ exato e o maior ≤ exato que satisfazem tudo.
 */
export function converter(
  alvoCm: number,
  porCm: number,
  opts: {
    restricoes?: Restricao[];
    modo?: ModoArredondamento;
    /** Desvio acima do qual se emite aviso (padrão 3%). */
    toleranciaPct?: number;
    minimo?: number;
    unidade?: 'pontos' | 'carreiras';
  } = {},
): Conversao {
  const { restricoes = [], modo = 'proximo', toleranciaPct = 3, minimo = 1, unidade = 'pontos' } = opts;
  const exato = alvoCm * porCm;
  // A busca cobre com folga o mmc dos múltiplos (passos pequenos na prática).
  const passo = restricoes.reduce((m, r) => mmc(m, r.multiplo.de), 1);
  const limite = Math.max(passo * 2 + 8, 16);

  const base = Math.floor(exato);
  let abaixo: number | undefined;
  let acima: number | undefined;
  for (let n = base; n >= Math.max(minimo, base - limite); n--) {
    if (n <= exato && satisfaz(n, restricoes)) { abaixo = n; break; }
  }
  for (let n = Math.max(minimo, Math.ceil(exato)); n <= Math.ceil(exato) + limite; n++) {
    if (satisfaz(n, restricoes)) { acima = n; break; }
  }

  const avisos: Aviso[] = [];
  if (abaixo === undefined && acima === undefined) {
    avisos.push({
      nivel: 'erro',
      codigo: 'multiplos_incompativeis',
      mensagem: `Não há número de ${unidade} que respeite todos os múltiplos (${descrever(restricoes)}). Ajuste com aumentos/diminuições na transição.`,
    });
    const v = Math.max(minimo, Math.round(exato));
    return { alvoCm, exato, valor: v, realCm: v / porCm, desvioCm: v / porCm - alvoCm, desvioPct: pct(v / porCm, alvoCm), avisos };
  }

  let valor: number;
  if (modo === 'cima') valor = acima ?? abaixo!;
  else if (modo === 'baixo') valor = abaixo ?? acima!;
  else if (abaixo === undefined) valor = acima!;
  else if (acima === undefined) valor = abaixo;
  else valor = exato - abaixo < acima - exato ? abaixo : acima; // empate → acima (fica mais folgado)

  const realCm = valor / porCm;
  const desvioPct = pct(realCm, alvoCm);
  if (restricoes.length && Math.abs(valor - exato) >= 1) {
    avisos.push({
      nivel: 'info',
      codigo: 'ajuste_multiplo',
      mensagem: `${fmt(exato)} ${unidade} ajustados para ${valor} para fechar ${descrever(restricoes)}.`,
    });
  }
  // Só avisa quando o desvio vem das restrições (o arredondamento puro, ≤ ½ unidade, é inevitável).
  if (Math.abs(desvioPct) > toleranciaPct && Math.abs(valor - exato) > 0.5) {
    avisos.push({
      nivel: 'atencao',
      codigo: 'desvio_medida',
      mensagem: `Com ${valor} ${unidade} a medida fica ${fmt(realCm)} cm (alvo ${fmt(alvoCm)} cm, ${desvioPct > 0 ? '+' : ''}${fmt(desvioPct)}%).`,
    });
  }
  return {
    alvoCm, exato, valor, realCm, desvioCm: realCm - alvoCm, desvioPct,
    abaixo: abaixo !== undefined ? { valor: abaixo, realCm: abaixo / porCm } : undefined,
    acima: acima !== undefined ? { valor: acima, realCm: acima / porCm } : undefined,
    avisos,
  };
}

/** Crochê: tamanho da correntinha base para N pontos na 1ª carreira. */
export function correntinhaBase(pontos: number, tecnica: Tecnica, codigo: ConfigPonto['codigo']): number | undefined {
  if (tecnica !== 'croche') return undefined;
  const info = PONTOS.croche.find((p) => p.codigo === codigo);
  const s = info?.subida ?? { correntinhas: 1, contaComoPonto: false };
  return pontos + s.correntinhas - (s.contaComoPonto ? 1 : 0);
}

/** Distribui `delta` aumentos/diminuições numa carreira de `pontos` pontos. */
export function distribuir(pontos: number, delta: number): { aCada: number; resto: number } {
  const d = Math.abs(delta);
  if (d === 0) return { aCada: 0, resto: 0 };
  return { aCada: Math.floor(pontos / d), resto: pontos % d };
}

// ---------------------------------------------------------------------------
// 3. Fio
// ---------------------------------------------------------------------------

export function texDoRotulo(metros: number, gramas: number): number {
  return (gramas / metros) * 1000;
}

export function diametroFio(fio: Fio): { mm: number; fonte: 'tex' | 'categoria' } | undefined {
  const tex = fio.tex ?? (fio.rotulo ? texDoRotulo(fio.rotulo.metros, fio.rotulo.gramas) : undefined);
  if (tex && tex > 0) return { mm: CAIMENTO.kDiametroTex * Math.sqrt(tex), fonte: 'tex' };
  if (fio.categoria && fio.categoria !== 'nao_sei') return { mm: CATEGORIAS[fio.categoria].diametroMm, fonte: 'categoria' };
  return undefined;
}

// ---------------------------------------------------------------------------
// 4. Índice visual de caimento
// ---------------------------------------------------------------------------

export type ClasseCaimento = 'duro' | 'firme' | 'equilibrado' | 'solto' | 'esburacado';

export interface Caimento {
  indice?: number;
  classe?: ClasseCaimento;
  fonte: 'amostra' | 'estimativa' | 'indisponivel';
  confianca: 'alta' | 'media' | 'baixa' | 'nenhuma';
  avisos: Aviso[];
}

export function fatorAbertura(tecnica: Tecnica, ponto: ConfigPonto): number {
  if (ponto.codigo === 'fantasia' && ponto.fantasia?.fatorAbertura) return ponto.fantasia.fatorAbertura;
  return PONTOS[tecnica].find((p) => p.codigo === ponto.codigo)?.fatorAbertura ?? 1;
}

export function classificar(indice: number): ClasseCaimento {
  const L = CAIMENTO.limites;
  if (indice < L.duro) return 'duro';
  if (indice < L.firme) return 'firme';
  if (indice <= L.equilibrado) return 'equilibrado';
  if (indice <= L.solto) return 'solto';
  return 'esburacado';
}

export function indiceCaimento(input: {
  tecnica: Tecnica;
  ferramenta: Ferramenta;
  fio: Fio;
  ponto: ConfigPonto;
  gauge?: Gauge;
}): Caimento {
  const { tecnica, ferramenta, fio, ponto, gauge } = input;
  const f = fatorAbertura(tecnica, ponto);
  const d = diametroFio(fio);
  const avisos: Aviso[] = [{
    nivel: 'info',
    codigo: 'caimento_estimativa',
    mensagem: 'Estimativa visual. A sua amostra real sempre prevalece.',
  }];

  if (d?.fonte === 'categoria' && fio.categoria && fio.categoria !== 'nao_sei') {
    const [min, max] = tecnica === 'trico' ? CATEGORIAS[fio.categoria].agulhaTrico : CATEGORIAS[fio.categoria].agulhaCroche;
    if (ferramenta.diametroMm < min || ferramenta.diametroMm > max) {
      avisos.push({
        nivel: 'atencao',
        codigo: 'agulha_fora_faixa',
        mensagem: `Agulha ${fmt(ferramenta.diametroMm, 2)} mm fora da faixa usual (${fmt(min, 2)}–${fmt(max, 2)} mm) para fio ${CATEGORIAS[fio.categoria].nome.toLowerCase()}.`,
      });
    }
  }

  let indice: number | undefined;
  let fonte: Caimento['fonte'] = 'indisponivel';
  let confianca: Caimento['confianca'] = 'nenhuma';

  if (gauge) {
    const larguraPontoMm = 10 / gauge.ptsPorCm;
    fonte = 'amostra';
    if (d) {
      indice = (larguraPontoMm / d.mm / CAIMENTO.razaoPontoIdeal[tecnica]) * f;
      confianca = d.fonte === 'tex' ? 'alta' : 'media';
    } else {
      // Sem espessura: compara a largura do ponto com a esperada para a agulha.
      const esperadaMm = ferramenta.diametroMm * (CAIMENTO.razaoPontoIdeal[tecnica] / CAIMENTO.razaoAgulhaIdeal[tecnica]);
      indice = (larguraPontoMm / esperadaMm) * f;
      confianca = 'baixa';
    }
  } else if (d) {
    indice = (ferramenta.diametroMm / d.mm / CAIMENTO.razaoAgulhaIdeal[tecnica]) * f;
    fonte = 'estimativa';
    confianca = d.fonte === 'tex' ? 'media' : 'baixa';
  } else {
    avisos.push({
      nivel: 'info',
      codigo: 'caimento_sem_dados',
      mensagem: 'Informe a espessura (ou TEX/metragem) ou faça a amostra para ver a simulação.',
    });
  }

  return { indice, classe: indice !== undefined ? classificar(indice) : undefined, fonte, confianca, avisos };
}

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

export function mdc(a: number, b: number): number {
  return b === 0 ? a : mdc(b, a % b);
}
export function mmc(a: number, b: number): number {
  return (a * b) / mdc(a, b);
}
function pct(real: number, alvo: number): number {
  return ((real - alvo) / alvo) * 100;
}
export function fmt(n: number, casas = 1): string {
  return n.toLocaleString('pt-BR', { maximumFractionDigits: casas });
}
function descrever(rs: Restricao[]): string {
  return rs
    .map((r) => r.rotulo ?? `múltiplo de ${r.multiplo.de}${r.multiplo.mais ? ` + ${r.multiplo.mais}` : ''}${r.fora ? ` (+${r.fora} fora do padrão)` : ''}`)
    .join(' e ');
}
