/**
 * Catálogo de pontos e constantes calibráveis.
 * As constantes do simulador são estimativas empíricas: ajuste com amostras reais.
 */
import type { CategoriaFio, CodigoPonto, Multiplo, Tecnica } from './modelo.ts';

export interface InfoPonto {
  codigo: CodigoPonto;
  nome: string;
  abreviacao?: string;
  /** Quanto o ponto tende a abrir o tecido (1 = referência). */
  fatorAbertura: number;
  /** Crochê: correntinhas de subida e se contam como 1º ponto. */
  subida?: { correntinhas: number; contaComoPonto: boolean };
  descricao: string;
}

/**
 * Nomenclatura brasileira mais comum. Ela varia por região/autora:
 * a descrição de cada ponto aparece na UI para evitar ambiguidade.
 */
export const PONTOS: Record<Tecnica, InfoPonto[]> = {
  trico: [
    {
      codigo: 'meia',
      nome: 'Ponto meia',
      fatorAbertura: 1.0,
      descricao: 'Jersey: carreiras alternadas em meia e tricô (liso de um lado).',
    },
    {
      codigo: 'trico',
      nome: 'Ponto tricô',
      fatorAbertura: 0.95,
      descricao: 'Liga (garter): todas as carreiras iguais no plano; tecido com relevo, mais compacto na altura.',
    },
    {
      codigo: 'fantasia',
      nome: 'Ponto fantasia',
      fatorAbertura: 1.0, // neutro; a usuária informa se é rendado (>1) ou fechado (<1)
      descricao: 'Padrão livre com legenda e múltiplo opcional.',
    },
  ],
  croche: [
    {
      codigo: 'pbx',
      nome: 'Ponto baixíssimo',
      abreviacao: 'pbx',
      fatorAbertura: 0.8,
      subida: { correntinhas: 1, contaComoPonto: false },
      descricao: 'Ponto mais baixo e fechado; usado em acabamentos e uniões.',
    },
    {
      codigo: 'pb',
      nome: 'Ponto baixo',
      abreviacao: 'pb',
      fatorAbertura: 0.9,
      subida: { correntinhas: 1, contaComoPonto: false },
      descricao: 'Tecido denso e firme.',
    },
    {
      codigo: 'mpa',
      nome: 'Ponto médio (meio ponto alto)',
      abreviacao: 'pm/mpa',
      fatorAbertura: 1.0,
      subida: { correntinhas: 2, contaComoPonto: false },
      descricao: 'Intermediário entre pb e pa.',
    },
    {
      codigo: 'pa',
      nome: 'Ponto alto',
      abreviacao: 'pa',
      fatorAbertura: 1.15,
      subida: { correntinhas: 3, contaComoPonto: true },
      descricao: 'Mais alto e aberto; tecido com mais caimento.',
    },
    {
      codigo: 'fantasia',
      nome: 'Ponto fantasia',
      fatorAbertura: 1.0, // neutro; a usuária informa se é rendado (>1) ou fechado (<1)
      subida: { correntinhas: 1, contaComoPonto: false },
      descricao: 'Padrão livre com legenda e múltiplo opcional.',
    },
  ],
};

export const BARRAS: Record<string, { nome: string; multiplo: Multiplo }> = {
  sanfona_1x1: { nome: 'Sanfona 1x1', multiplo: { de: 2, mais: 1 } },
  sanfona_2x2: { nome: 'Sanfona 2x2', multiplo: { de: 4, mais: 2 } },
  tricot_liga: { nome: 'Ponto tricô (liga)', multiplo: { de: 1, mais: 0 } },
};

/**
 * Diâmetro típico do fio (mm) por categoria, e faixas de agulha sugeridas (mm).
 * Usado só quando não há TEX nem amostra.
 */
export const CATEGORIAS: Record<
  Exclude<CategoriaFio, 'nao_sei'>,
  { nome: string; diametroMm: number; agulhaTrico: [number, number]; agulhaCroche: [number, number] }
> = {
  lace: { nome: 'Lace / linha', diametroMm: 1.0, agulhaTrico: [1.5, 2.25], agulhaCroche: [1.5, 2.25] },
  superfino: { nome: 'Superfino', diametroMm: 1.5, agulhaTrico: [2.25, 3.25], agulhaCroche: [2.25, 3.5] },
  fino: { nome: 'Fino', diametroMm: 1.9, agulhaTrico: [3.25, 3.75], agulhaCroche: [3.5, 4.5] },
  leve: { nome: 'Leve', diametroMm: 2.2, agulhaTrico: [3.75, 4.5], agulhaCroche: [4.5, 5.5] },
  medio: { nome: 'Médio', diametroMm: 2.6, agulhaTrico: [4.5, 5.5], agulhaCroche: [5.5, 6.5] },
  grosso: { nome: 'Grosso', diametroMm: 3.4, agulhaTrico: [5.5, 8], agulhaCroche: [6.5, 9] },
  supergrosso: { nome: 'Supergrosso', diametroMm: 4.8, agulhaTrico: [8, 12.75], agulhaCroche: [9, 15] },
  jumbo: { nome: 'Jumbo', diametroMm: 7.0, agulhaTrico: [12.75, 25], agulhaCroche: [15, 25] },
};

/** Constantes do índice de caimento (ver docs/FORMULAS.md §5). */
export const CAIMENTO = {
  /** d(mm) ≈ K × √tex — calibrado contra WPI (voltas por polegada). */
  kDiametroTex: 0.113,
  /** Razão "ideal" agulha ÷ diâmetro do fio. */
  razaoAgulhaIdeal: { trico: 1.8, croche: 2.0 } as Record<Tecnica, number>,
  /** Razão "ideal" largura do ponto ÷ diâmetro do fio (com amostra). */
  razaoPontoIdeal: { trico: 2.1, croche: 2.4 } as Record<Tecnica, number>,
  /** Limites das classes do índice. */
  limites: { duro: 0.8, firme: 0.92, equilibrado: 1.1, solto: 1.3 },
};
