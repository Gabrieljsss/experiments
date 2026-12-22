/**
 * Moldes base: geradores procedurais que transformam medidas (cm) + amostra
 * em `secoes` e `regras`. Novos moldes entram no registro sem mexer na UI.
 */
import { BARRAS, PONTOS } from './catalogo.ts';
import {
  calcularGauge, converter, correntinhaBase, distribuir, fmt,
  type Conversao, type Gauge, type Restricao,
} from './calculos.ts';
import type {
  Amostra, Aviso, ChaveConversaoRetangulo, ChaveMedida, Id, ModeloReceita, Multiplo, ParamsRaglan, ParamsRetangulo,
  NovaRegra, Regra, Ritmo, Secao, TipoMolde,
} from './modelo.ts';

export interface SaidaMolde {
  secoes: Secao[];
  regras: Regra[];
  conversoes: Record<string, Conversao>;
  avisos: Aviso[];
  /** Passo a passo em texto, usado pelo resumo copiável. */
  instrucoes: string[];
}

export interface GeradorMolde {
  tipo: TipoMolde;
  nome: string;
  disponivelEm: 'v1.0' | 'v1.1';
  medidas: { chave: ChaveMedida; rotulo: string; obrigatoria: boolean }[];
  gerar(m: ModeloReceita): SaidaMolde;
}

// ---------------------------------------------------------------------------
// Auxiliares comuns
// ---------------------------------------------------------------------------

function amostraPorId(m: ModeloReceita, id?: Id): Amostra {
  const a = m.amostras.find((x) => x.id === (id ?? m.amostraPrincipalId));
  if (!a) throw new Error('Amostra não encontrada');
  return a;
}

function multiploBarra(m: ModeloReceita, emRedondo: boolean): Multiplo | undefined {
  const b = m.ponto.barra;
  if (!b) return undefined;
  const mult = b.multiploPontos ?? BARRAS[b.codigo]?.multiplo;
  if (!mult) return undefined;
  // Em redondo a sanfona não precisa do "+ mais" de simetria das bordas.
  return emRedondo ? { de: mult.de, mais: 0 } : mult;
}

function nomePonto(m: ModeloReceita): string {
  if (m.ponto.codigo === 'fantasia') return m.ponto.fantasia?.nome ?? 'ponto fantasia';
  const p = PONTOS[m.tecnica].find((x) => x.codigo === m.ponto.codigo);
  return p ? `${p.nome}${p.abreviacao ? ` (${p.abreviacao})` : ''}` : m.ponto.codigo;
}

function nomeBarra(m: ModeloReceita): string {
  const b = m.ponto.barra!;
  return b.legenda ?? BARRAS[b.codigo]?.nome ?? 'barra';
}

function linhaMontagem(m: ModeloReceita, pontos: number, extra = ''): string {
  const base = correntinhaBase(pontos, m.tecnica, m.ponto.codigo);
  return base !== undefined
    ? `Fazer uma correntinha base de ${base} correntinhas (${pontos} pontos na 1ª carreira, já contando a subida${extra}).`
    : `Montar ${pontos} pontos${extra ? ` (${extra.replace(/^, /, '')})` : ''}.`;
}

const faltando = (chaves: string[]): SaidaMolde => ({
  secoes: [], regras: [], conversoes: {}, instrucoes: [],
  avisos: [{ nivel: 'erro', codigo: 'medidas_faltando', mensagem: `Informe: ${chaves.join(', ')}.` }],
});

function coletarAvisos(conversoes: Record<string, Conversao>, extra: Aviso[] = []): Aviso[] {
  return [...extra, ...Object.entries(conversoes).flatMap(([secaoId, c]) => c.avisos.map((a) => ({ ...a, secaoId })))];
}

// ---------------------------------------------------------------------------
// Molde 1: Retângulo / painel (cachecol, manta, frente/costas retas)
// ---------------------------------------------------------------------------

export const retangulo: GeradorMolde = {
  tipo: 'retangulo',
  nome: 'Retângulo / painel',
  disponivelEm: 'v1.0',
  medidas: [
    { chave: 'largura', rotulo: 'Largura (cm)', obrigatoria: true },
    { chave: 'comprimento', rotulo: 'Comprimento total (cm)', obrigatoria: true },
  ],
  gerar(m) {
    const med = m.medidas[m.tamanhoAtivoId] ?? {};
    const { largura, comprimento } = med;
    if (!largura || !comprimento) return faltando(['largura', 'comprimento'].filter((k) => !med[k]));
    if (m.molde.tipo !== 'retangulo') throw new Error('molde errado');
    const p: ParamsRetangulo = m.molde.params;
    const modo = (k: ChaveConversaoRetangulo) => p.arredondamento?.[k] ?? 'proximo';

    const aP = amostraPorId(m);
    const gP = calcularGauge(aP);
    const fora = 2 * p.ourelas;
    const conv: Record<string, Conversao> = {};
    const extras: Aviso[] = [];

    const restCorpo: Restricao[] = [];
    const multFant = m.ponto.codigo === 'fantasia' ? m.ponto.fantasia?.multiploPontos : undefined;
    if (multFant) restCorpo.push({ multiplo: multFant, fora, rotulo: `múltiplo de ${multFant.de} + ${multFant.mais} (+${fora} ourelas)` });

    const temBarra = !!(m.ponto.barra && p.barra);
    const multB = temBarra ? multiploBarra(m, false) : undefined;
    const restBarra: Restricao[] = multB ? [{ multiplo: multB, fora, rotulo: `${nomeBarra(m)}: múltiplo de ${multB.de} + ${multB.mais} (+${fora} ourelas)` }] : [];
    const aB = temBarra ? amostraPorId(m, m.ponto.barra!.amostraId) : aP;
    const gB = calcularGauge(aB);
    if (temBarra && !m.ponto.barra!.amostraId) {
      extras.push({ nivel: 'info', codigo: 'barra_sem_amostra', mensagem: 'A barra usa a amostra principal. Uma amostra da barra deixa a largura mais precisa.' });
    }

    // Largura: tenta um único número que sirva para barra e corpo.
    let pontosCorpo: number;
    let pontosBarra: number | undefined;
    const conjunto = temBarra && aB.id === aP.id
      ? converter(largura, gP.ptsPorCm, { restricoes: [...restCorpo, ...restBarra], modo: modo('largura') })
      : undefined;
    // Aceita o número único se não houver erro e o desvio for pequeno (ou se a usuária escolheu o arredondamento).
    const escolheuLargura = p.arredondamento?.largura !== undefined;
    if (conjunto && !conjunto.avisos.some((a) => a.nivel === 'erro' || (a.nivel === 'atencao' && !escolheuLargura))) {
      conv.largura = conjunto;
      pontosCorpo = pontosBarra = conjunto.valor;
    } else {
      conv.largura = converter(largura, gP.ptsPorCm, { restricoes: restCorpo, modo: modo('largura') });
      pontosCorpo = conv.largura.valor;
      if (temBarra) {
        conv.larguraBarra = converter(largura, gB.ptsPorCm, { restricoes: restBarra, modo: modo('larguraBarra') });
        pontosBarra = conv.larguraBarra.valor;
      }
    }

    // Altura: desconta as barras do comprimento total.
    const nBarras = temBarra ? (p.barra!.onde === 'inferior_superior' ? 2 : 1) : 0;
    // Peça no plano: carreiras pares por padrão, para terminar sempre do mesmo lado.
    const par: Restricao[] = p.carreirasPares === false ? [] : [{ multiplo: { de: 2, mais: 0 }, rotulo: 'número par de carreiras' }];
    let alturaBarraReal = 0;
    if (temBarra) {
      conv.alturaBarra = converter(m.ponto.barra!.alturaCm, gB.carrPorCm, { unidade: 'carreiras', restricoes: par, modo: modo('alturaBarra') });
      alturaBarraReal = conv.alturaBarra.realCm;
    }
    const alturaCorpo = comprimento - nBarras * alturaBarraReal;
    const multCarr = m.ponto.codigo === 'fantasia' ? m.ponto.fantasia?.multiploCarreiras : undefined;
    conv.altura = converter(alturaCorpo, gP.carrPorCm, {
      unidade: 'carreiras',
      modo: modo('altura'),
      restricoes: [...par, ...(multCarr ? [{ multiplo: multCarr, rotulo: `repetição de ${multCarr.de} carreiras` }] : [])],
    });

    // Seções e regras
    const secoes: Secao[] = [];
    const regras: Regra[] = [];
    const sec = (id: Id, nome: string, papel: Secao['papel'], alturaCm: number, pts: number, carr: number, amostraId: Id) =>
      secoes.push({ id, nome, papel, ordem: secoes.length, origem: 'molde', amostraId, direcao: 'baixo_para_cima', emRedondo: false, alvo: { larguraCm: largura, alturaCm }, pontos: pts, carreiras: carr });
    let ordem = 0;
    const regra = (r: NovaRegra) => regras.push({ ...r, ordem: ordem++, origem: 'molde' } as Regra);

    const instr: string[] = [];
    const primeira = temBarra ? pontosBarra! : pontosCorpo;
    const primeiraSecao = temBarra ? 'barra-inf' : 'painel';
    regra({ id: 'montar', secaoId: primeiraSecao, tipo: 'montar', pontos: primeira, correntinhaBase: correntinhaBase(primeira, m.tecnica, m.ponto.codigo) });
    instr.push(linhaMontagem(m, primeira, p.ourelas ? `, inclui ${p.ourelas} ourela de cada lado` : ''));

    const transicao = (de: number, para: number, id: Id, secaoId: Id) => {
      if (de === para) return;
      const delta = para - de;
      const { aCada } = distribuir(de, delta);
      regra({ id, secaoId, tipo: delta > 0 ? 'aumento' : 'diminuicao', porEvento: Math.abs(delta), ritmos: [{ aCadaCarreiras: 1, vezes: 1 }], onde: 'distribuido' });
      instr.push(`Na última carreira, ${delta > 0 ? 'aumentar' : 'diminuir'} ${Math.abs(delta)} pontos distribuídos (≈ 1 a cada ${aCada} pontos) → ${para} pontos.`);
    };

    if (temBarra) {
      const c = conv.alturaBarra!;
      sec('barra-inf', 'Barra inferior', 'barra', c.realCm, pontosBarra!, c.valor, aB.id);
      regra({ id: 'barra-inf-reto', secaoId: 'barra-inf', tipo: 'reto', carreiras: c.valor, ponto: 'barra' });
      instr.push(`Barra: ${c.valor} carreiras em ${nomeBarra(m)} (≈ ${fmt(c.realCm)} cm).`);
      transicao(pontosBarra!, pontosCorpo, 'transicao-inf', 'barra-inf');
    }
    sec('painel', 'Painel', 'painel', conv.altura.realCm, pontosCorpo, conv.altura.valor, aP.id);
    regra({ id: 'painel-reto', secaoId: 'painel', tipo: 'reto', carreiras: conv.altura.valor, ponto: m.ponto.codigo });
    instr.push(`Corpo: ${conv.altura.valor} carreiras em ${nomePonto(m)} (≈ ${fmt(conv.altura.realCm)} cm).`);
    let ultima = pontosCorpo;
    if (nBarras === 2) {
      const c = conv.alturaBarra!;
      transicao(pontosCorpo, pontosBarra!, 'transicao-sup', 'painel');
      sec('barra-sup', 'Barra superior', 'barra', c.realCm, pontosBarra!, c.valor, aB.id);
      regra({ id: 'barra-sup-reto', secaoId: 'barra-sup', tipo: 'reto', carreiras: c.valor, ponto: 'barra' });
      instr.push(`Barra superior: ${c.valor} carreiras em ${nomeBarra(m)} (≈ ${fmt(c.realCm)} cm).`);
      ultima = pontosBarra!;
    }
    regra({ id: 'arremate', secaoId: secoes[secoes.length - 1].id, tipo: 'arremate', pontos: ultima });
    instr.push(`Arrematar os ${ultima} pontos.`);

    const comprimentoReal = conv.altura.realCm + nBarras * alturaBarraReal;
    instr.push(`Medida final estimada: ${fmt(conv.largura.realCm)} × ${fmt(comprimentoReal)} cm (alvo ${fmt(largura)} × ${fmt(comprimento)} cm).`);

    return { secoes, regras, conversoes: conv, avisos: coletarAvisos(conv, extras), instrucoes: instr };
  },
};

// ---------------------------------------------------------------------------
// Molde 2: Raglan top-down simples (v1.1)
// ---------------------------------------------------------------------------

/**
 * Distribui n voltas de aumento em R voltas disponíveis.
 * Preferência: aumento a cada 2 voltas; se não couber, mistura voltas seguidas.
 */
export function ritmoAumentos(n: number, R: number): { ritmos: Ritmo[]; retoDepois: number; cabe: boolean } {
  if (n <= 0) return { ritmos: [], retoDepois: Math.max(0, R), cabe: true };
  if (2 * n <= R) return { ritmos: [{ aCadaCarreiras: 2, vezes: n }], retoDepois: R - 2 * n, cabe: true };
  if (n <= R) {
    const seguidas = 2 * n - R; // a cada volta
    const alternadas = R - n; // a cada 2 voltas
    return {
      ritmos: [{ aCadaCarreiras: 1, vezes: seguidas }, { aCadaCarreiras: 2, vezes: alternadas }].filter((r) => r.vezes > 0),
      retoDepois: 0,
      cabe: true,
    };
  }
  return { ritmos: [{ aCadaCarreiras: 1, vezes: n }], retoDepois: 0, cabe: false };
}

/** Mantém só os primeiros k eventos de uma sequência de ritmos. */
export function truncarRitmos(ritmos: Ritmo[], k: number): Ritmo[] {
  const out: Ritmo[] = [];
  for (const r of ritmos) {
    if (k <= 0) break;
    const v = Math.min(r.vezes, k);
    out.push({ ...r, vezes: v });
    k -= v;
  }
  return out;
}

const textoRitmos = (rs: Ritmo[]) =>
  rs.map((r) => (r.aCadaCarreiras === 1 ? `${r.vezes}× em todas as voltas` : `${r.vezes}× a cada ${r.aCadaCarreiras} voltas`)).join(', depois ');

export const raglanTopDown: GeradorMolde = {
  tipo: 'raglan_topdown',
  nome: 'Raglan top-down simples',
  disponivelEm: 'v1.1',
  medidas: [
    { chave: 'pescoco', rotulo: 'Circunferência do decote (cm)', obrigatoria: true },
    { chave: 'busto', rotulo: 'Busto (cm)', obrigatoria: true },
    { chave: 'braco', rotulo: 'Circunferência do braço (cm)', obrigatoria: true },
    { chave: 'profundidade_cava', rotulo: 'Profundidade do raglan (cm)', obrigatoria: true },
    { chave: 'axila', rotulo: 'Pontos de axila (cm)', obrigatoria: false },
  ],
  gerar(m) {
    const med = m.medidas[m.tamanhoAtivoId] ?? {};
    const req = ['pescoco', 'busto', 'braco', 'profundidade_cava'] as const;
    const falta = req.filter((k) => !med[k]);
    if (falta.length) return faltando([...falta]);
    if (m.molde.tipo !== 'raglan_topdown') throw new Error('molde errado');
    const p: ParamsRaglan = m.molde.params;
    const g: Gauge = calcularGauge(amostraPorId(m));
    const r = p.pontosLinhaRaglan;
    const conv: Record<string, Conversao> = {};
    const extras: Aviso[] = [];
    if (m.tecnica === 'croche') extras.push({ nivel: 'atencao', codigo: 'raglan_croche', mensagem: 'Raglan em crochê: confira a altura das carreiras; o ritmo pode precisar de ajuste manual.' });
    if (m.ponto.codigo === 'fantasia' && m.ponto.fantasia?.multiploPontos) {
      extras.push({ nivel: 'atencao', codigo: 'fantasia_na_pala', mensagem: 'O múltiplo do ponto fantasia não é mantido durante os aumentos da pala.' });
    }

    // 1) Decote
    const multB = multiploBarra(m, true);
    conv.pescoco = converter(med.pescoco!, g.ptsPorCm, {
      restricoes: multB ? [{ multiplo: multB, rotulo: `${nomeBarra(m)} em redondo: múltiplo de ${multB.de}` }] : [],
    });
    const N = conv.pescoco.valor;
    const resto = N - 4 * r;
    const manga = Math.round(resto / 6);
    const frente = Math.floor((resto - 2 * manga) / 2);
    const costas = resto - 2 * manga - frente;

    // 2) Alvos
    const axilaCm = med.axila ?? Math.max(2.5, med.busto! * 0.05);
    const U = Math.max(0, Math.round(axilaCm * g.ptsPorCm));
    const alvoCorpo = Math.round((med.busto! + p.folgaCorpoCm) * g.ptsPorCm);
    const alvoManga = Math.round((med.braco! + p.folgaBracoCm) * g.ptsPorCm);
    const nCorpo = Math.max(0, Math.ceil((alvoCorpo - 2 * U - 4 * r - frente - costas) / 4));
    const nManga = Math.max(0, Math.ceil((alvoManga - U - manga) / 2));
    const n = Math.max(nCorpo, nManga);

    // 3) Ritmo na profundidade
    conv.profundidade = converter(med.profundidade_cava!, g.carrPorCm, { unidade: 'carreiras' });
    const R = conv.profundidade.valor;
    const rit = ritmoAumentos(n, R);
    if (!rit.cabe) {
      extras.push({ nivel: 'erro', codigo: 'raglan_nao_cabe', mensagem: `São necessárias ${n} voltas de aumento, mas a profundidade só tem ${R} voltas. Aumente a profundidade, reduza a folga ou use aumentos duplos.` });
    }

    // 4) Resultado na divisão
    const frenteF = frente + 2 * nCorpo;
    const costasF = costas + 2 * nCorpo;
    const mangaF = manga + 2 * nManga;
    const corpoTotal = frenteF + costasF + 4 * r + 2 * U;
    const mangaTotal = mangaF + U;
    const desvio = (real: number, alvo: number, codigo: string, oque: string) => {
      const pct = ((real - alvo) / alvo) * 100;
      if (Math.abs(pct) > 3) extras.push({ nivel: 'atencao', codigo, mensagem: `${oque}: ${real} pontos (${fmt(real / g.ptsPorCm)} cm) vs. alvo ${alvo} (${pct > 0 ? '+' : ''}${fmt(pct)}%).` });
    };
    desvio(corpoTotal, alvoCorpo, 'desvio_corpo', 'Corpo');
    desvio(mangaTotal, alvoManga, 'desvio_manga', 'Manga');

    // Seções
    const base = { origem: 'molde' as const, amostraId: m.amostraPrincipalId, direcao: 'cima_para_baixo' as const, emRedondo: true };
    const secoes: Secao[] = [
      { ...base, id: 'pala', nome: 'Pala', papel: 'pala', ordem: 0, alvo: { alturaCm: med.profundidade_cava }, pontos: N, carreiras: R,
        marcadores: [
          { id: 'mk-1', rotulo: 'costas|manga E', pontoIndice: costas },
          { id: 'mk-2', rotulo: 'manga E|frente', pontoIndice: costas + r + manga },
          { id: 'mk-3', rotulo: 'frente|manga D', pontoIndice: costas + 2 * r + manga + frente },
          { id: 'mk-4', rotulo: 'manga D|costas', pontoIndice: costas + 3 * r + 2 * manga + frente },
        ] },
      { ...base, id: 'corpo', nome: 'Corpo', papel: 'corpo', ordem: 1, alvo: { larguraCm: med.busto! + p.folgaCorpoCm }, pontos: corpoTotal, derivaDe: 'pala' },
      { ...base, id: 'manga-e', nome: 'Manga esquerda', papel: 'manga', ordem: 2, alvo: { larguraCm: med.braco! + p.folgaBracoCm }, pontos: mangaTotal, derivaDe: 'pala' },
      { ...base, id: 'manga-d', nome: 'Manga direita', papel: 'manga', ordem: 3, alvo: { larguraCm: med.braco! + p.folgaBracoCm }, pontos: mangaTotal, derivaDe: 'pala',
        simetria: { tipo: 'espelho', de: 'manga-e', eixo: 'vertical' } },
    ];
    const regras: Regra[] = [];
    let ordem = 0;
    const add = (x: NovaRegra) => regras.push({ ...x, ordem: ordem++, origem: 'molde' } as Regra);
    const instr: string[] = [];

    add({ id: 'montar', secaoId: 'pala', tipo: 'montar', pontos: N, correntinhaBase: correntinhaBase(N, m.tecnica, m.ponto.codigo) });
    instr.push(`${linhaMontagem(m, N)} Unir em redondo.`);
    if (m.ponto.barra) {
      conv.gola = converter(m.ponto.barra.alturaCm, g.carrPorCm, { unidade: 'carreiras' });
      add({ id: 'gola', secaoId: 'pala', tipo: 'reto', carreiras: conv.gola.valor, ponto: 'barra' });
      instr.push(`Gola: ${conv.gola.valor} voltas em ${nomeBarra(m)} (≈ ${fmt(conv.gola.realCm)} cm).`);
    }
    instr.push(`Colocar marcadores: costas ${costas} | manga ${manga} | frente ${frente} | manga ${manga}${r ? ` (com ${r} ponto(s) de linha de raglan em cada marcador)` : ''}.`);
    const ritCorpo = truncarRitmos(rit.ritmos, nCorpo);
    const ritManga = truncarRitmos(rit.ritmos, nManga);
    add({ id: 'aum-corpo', secaoId: 'pala', tipo: 'aumento', porEvento: 4, ritmos: ritCorpo, onde: 'marcadores', marcadorIds: ['mk-1', 'mk-2', 'mk-3', 'mk-4'], nota: 'lado do corpo' });
    add({ id: 'aum-mangas', secaoId: 'pala', tipo: 'aumento', porEvento: 4, ritmos: ritManga, onde: 'marcadores', marcadorIds: ['mk-1', 'mk-2', 'mk-3', 'mk-4'], nota: 'lado das mangas' });
    instr.push(`Voltas de aumento: 1 aumento de cada lado de cada marcador (8 pontos por volta). Ritmo: ${textoRitmos(rit.ritmos)}.`);
    if (nCorpo !== nManga) {
      const quem = nCorpo > nManga ? 'mangas' : 'corpo';
      instr.push(`Após ${Math.min(nCorpo, nManga)} voltas de aumento, parar de aumentar no lado ${quem === 'mangas' ? 'das mangas' : 'do corpo'} (4 pontos por volta) até completar ${n}.`);
    }
    if (rit.retoDepois) instr.push(`Tricotar ${rit.retoDepois} voltas sem aumentos.`);
    add({ id: 'divisao', secaoId: 'pala', tipo: 'divisao',
      destinos: [{ secaoId: 'corpo', pontos: frenteF + costasF + 4 * r }, { secaoId: 'manga-e', pontos: mangaF }, { secaoId: 'manga-d', pontos: mangaF }],
      pontosNovos: [{ secaoId: 'corpo', pontos: 2 * U }, { secaoId: 'manga-e', pontos: U }, { secaoId: 'manga-d', pontos: U }] });
    instr.push(`Divisão: deixar ${mangaF} pontos de cada manga em espera e montar ${U} pontos em cada axila. Corpo: ${corpoTotal} pontos (≈ ${fmt(corpoTotal / g.ptsPorCm)} cm).`);
    instr.push(`Mangas: ${mangaTotal} pontos cada (≈ ${fmt(mangaTotal / g.ptsPorCm)} cm). Comprimento de corpo e mangas: seguir em reto (afinamento fica para a v2).`);

    return { secoes, regras, conversoes: conv, avisos: coletarAvisos(conv, extras), instrucoes: instr };
  },
};

// ---------------------------------------------------------------------------
// Registro e regeneração preservando edições do usuário (gancho v2)
// ---------------------------------------------------------------------------

export const MOLDES: Record<TipoMolde, GeradorMolde> = {
  retangulo,
  raglan_topdown: raglanTopDown,
};

export function gerarMolde(m: ModeloReceita): SaidaMolde {
  return MOLDES[m.molde.tipo].gerar(m);
}

/**
 * Substitui o que veio do molde e mantém o que o usuário criou/travou.
 * Na v1 não há edição manual, então isto equivale a trocar tudo.
 */
export function aplicarSaida(m: ModeloReceita, s: SaidaMolde): ModeloReceita {
  const manterSecoes = m.secoes.filter((x) => x.origem === 'usuario');
  const manterRegras = m.regras.filter((x) => x.origem === 'usuario' || x.travada);
  const idsMantidos = new Set(manterRegras.map((x) => x.id));
  return {
    ...m,
    secoes: [...s.secoes.filter((x) => !manterSecoes.some((u) => u.id === x.id)), ...manterSecoes],
    regras: [...s.regras.filter((x) => !idsMantidos.has(x.id)), ...manterRegras].sort((a, b) => a.ordem - b.ordem),
  };
}
