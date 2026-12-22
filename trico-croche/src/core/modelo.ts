/**
 * Modelo de dados do app de receitas de tricô e crochê.
 *
 * Regras de projeto:
 * - Tudo o que o usuário DIGITA é persistido (fio, agulha, ponto, amostras,
 *   medidas, parâmetros do molde).
 * - `secoes` e `regras` são persistidas SEPARADAMENTE da amostra. Na v1 elas
 *   são geradas pelo molde base (`origem: 'molde'`); na v2 o editor
 *   geométrico poderá criá-las ou sobrescrevê-las (`origem: 'usuario'`).
 * - Números derivados (pontos, carreiras, avisos) podem ser recalculados a
 *   qualquer momento; o snapshot em `resultado` serve só para listar e copiar
 *   sem recalcular.
 * - Campos marcados com @futuro existem só para evitar migração depois:
 *   a v1 grava valores padrão e não oferece UI para eles.
 */

export const SCHEMA_VERSION = 1;

export type Id = string;
export type ISODate = string;

// ---------------------------------------------------------------------------
// Técnica, fio e agulha
// ---------------------------------------------------------------------------

export type Tecnica = 'trico' | 'croche';

/** Categorias de espessura (alinhadas aos pesos 0–7 do Craft Yarn Council). */
export type CategoriaFio =
  | 'lace' // 0 – linha / lace
  | 'superfino' // 1 – fingering / sock
  | 'fino' // 2 – sport
  | 'leve' // 3 – DK
  | 'medio' // 4 – worsted / aran
  | 'grosso' // 5 – bulky / chunky
  | 'supergrosso' // 6 – super bulky
  | 'jumbo' // 7 – jumbo
  | 'nao_sei'; // "Não sei / Outro"

export interface Fio {
  nome?: string;
  composicao?: string;
  categoria?: CategoriaFio;
  /** TEX = gramas por 1000 m. Se informado, prevalece sobre a categoria. */
  tex?: number;
  /** Alternativa ao TEX: o que está no rótulo do novelo (tex = g / m × 1000). */
  rotulo?: { metros: number; gramas: number };
}

export interface Ferramenta {
  /** Diâmetro da agulha de tricô ou da agulha de crochê, em mm. */
  diametroMm: number;
  tipo?: 'reta' | 'circular' | 'pontas_duplas' | 'croche';
}

// ---------------------------------------------------------------------------
// Pontos
// ---------------------------------------------------------------------------

export type PontoTrico = 'meia' | 'trico' | 'fantasia';
export type PontoCroche = 'pbx' | 'pb' | 'mpa' | 'pa' | 'fantasia';
export type CodigoPonto = PontoTrico | PontoCroche;

/** Exige pontos = de × k + mais (ex.: múltiplo de 4 + 2). */
export interface Multiplo {
  de: number;
  mais: number;
}

export interface PontoFantasia {
  nome?: string;
  /** Legenda livre: "C1: *2 m, 2 tr* até o fim…" */
  legenda: string;
  multiploPontos?: Multiplo;
  /** Repetição vertical (ex.: padrão de 6 carreiras). */
  multiploCarreiras?: Multiplo;
  /** 1 = neutro (padrão); >1 = rendado/aberto; <1 = fechado/texturizado. Usado no simulador. */
  fatorAbertura?: number;
}

/** Barra (tricô): ex. sanfona 2x2 = múltiplo de 4 + 2. */
export interface Barra {
  codigo: 'sanfona_1x1' | 'sanfona_2x2' | 'tricot_liga' | 'outra';
  legenda?: string;
  multiploPontos?: Multiplo;
  alturaCm: number;
  /** Se a barra tiver amostra própria (normalmente mais estreita). */
  amostraId?: Id;
}

export interface ConfigPonto {
  codigo: CodigoPonto;
  fantasia?: PontoFantasia; // obrigatório quando codigo === 'fantasia'
  barra?: Barra; // opcional (tricô)
}

// ---------------------------------------------------------------------------
// Amostra (gauge)
// ---------------------------------------------------------------------------

export interface Amostra {
  id: Id;
  papel: 'principal' | 'barra' | 'outra';
  larguraCm: number;
  pontos: number;
  alturaCm: number;
  carreiras: number;
  /** Medida após lavar/bloquear (recomendado). */
  lavadaBloqueada?: boolean;
  medidaEm?: ISODate;
  nota?: string;
}

// ---------------------------------------------------------------------------
// Medidas e tamanhos
// ---------------------------------------------------------------------------

/** @futuro v1 grava só [{ id: 'unico' }]; multi-tamanho (PP/P/M/G) vem depois. */
export interface Tamanho {
  id: Id;
  rotulo: string;
}

export type ChaveMedida =
  | 'largura'
  | 'comprimento'
  | 'pescoco'
  | 'busto'
  | 'braco'
  | 'profundidade_cava'
  | 'axila'
  | (string & {}); // aberto para moldes futuros

/** Medidas em cm por tamanho: medidas['unico'].busto = 90 */
export type TabelaMedidas = Record<Id, Partial<Record<ChaveMedida, number>>>;

// ---------------------------------------------------------------------------
// Molde base (gerador procedural da v1)
// ---------------------------------------------------------------------------

export type TipoMolde = 'retangulo' | 'raglan_topdown';

export type ModoArredondamento = 'proximo' | 'cima' | 'baixo';

/** Chaves das conversões do retângulo (linhas da tabela de conversão). */
export type ChaveConversaoRetangulo = 'largura' | 'larguraBarra' | 'alturaBarra' | 'altura';

export interface ParamsRetangulo {
  /** Pontos de ourela em cada lado (fora do múltiplo). */
  ourelas: number;
  barra?: { onde: 'inferior' | 'inferior_superior' };
  /** Arredondar carreiras de cada parte para par (termina sempre do mesmo lado). Padrão: true. */
  carreirasPares?: boolean;
  /** Escolha da usuária na tabela de conversão (padrão: 'proximo'). */
  arredondamento?: Partial<Record<ChaveConversaoRetangulo, ModoArredondamento>>;
}

export interface ParamsRaglan {
  folgaCorpoCm: number;
  folgaBracoCm: number;
  /** Pontos de cada linha de raglan (0 = aumento direto dos dois lados do marcador). */
  pontosLinhaRaglan: number;
}

export type MoldeBase =
  | { tipo: 'retangulo'; versao: 1; params: ParamsRetangulo }
  | { tipo: 'raglan_topdown'; versao: 1; params: ParamsRaglan };

// ---------------------------------------------------------------------------
// Seções e regras (persistidas separadamente — gancho para v2/v3)
// ---------------------------------------------------------------------------

export type Origem = 'molde' | 'usuario';

export type PapelSecao =
  | 'painel'
  | 'pala'
  | 'corpo'
  | 'frente'
  | 'costas'
  | 'manga'
  | 'barra'
  | 'gola'
  | 'outra';

export interface Secao {
  id: Id;
  nome: string;
  papel: PapelSecao;
  ordem: number;
  origem: Origem;
  amostraId: Id;
  direcao: 'baixo_para_cima' | 'cima_para_baixo' | 'lateral';
  emRedondo: boolean;
  /** Alvos em cm (o que o usuário quer). */
  alvo: { larguraCm?: number; alturaCm?: number };
  /** Resultado da conversão (o que vai ser tricotado). */
  pontos?: number;
  carreiras?: number;
  /** Seção da qual esta nasce (ex.: manga nasce da pala). */
  derivaDe?: Id;
  /** @futuro v2: espelhamento esquerda ↔ direita. */
  simetria?: { tipo: 'espelho'; de: Id; eixo: 'vertical' };
  /** @futuro v2: contorno paramétrico ("planta com marcadores"). */
  geometria?: Geometria;
  marcadores?: Marcador[];
}

/** @futuro v2 */
export interface Geometria {
  /** Polígono em cm, origem no canto inferior esquerdo da seção. */
  vertices: { x: number; y: number; tipo?: 'reto' | 'curva' }[];
  centralizar?: boolean;
}

export interface Marcador {
  id: Id;
  rotulo: string;
  /** Posição em pontos a partir do início da carreira. */
  pontoIndice?: number;
  /** Ou posição relativa (0–1), resolvida em pontos no cálculo. */
  fracao?: number;
  /** @futuro v2: marcador gerado por espelhamento de outro. */
  espelhoDe?: Id;
}

/** Ritmo: "a cada N carreiras, X vezes". */
export interface Ritmo {
  aCadaCarreiras: number;
  vezes: number;
}

interface RegraBase {
  id: Id;
  secaoId: Id;
  ordem: number;
  origem: Origem;
  /** v2: regra editada à mão não é sobrescrita ao regenerar o molde. */
  travada?: boolean;
  nota?: string;
}

export type Regra =
  | (RegraBase & { tipo: 'montar'; pontos: number; correntinhaBase?: number })
  | (RegraBase & { tipo: 'reto'; carreiras: number; ponto?: CodigoPonto | 'barra' })
  | (RegraBase & {
      tipo: 'aumento' | 'diminuicao';
      /** Pontos ganhos/perdidos por carreira com evento. */
      porEvento: number;
      ritmos: Ritmo[];
      onde: 'bordas' | 'marcadores' | 'distribuido';
      marcadorIds?: Id[];
    })
  | (RegraBase & {
      tipo: 'divisao';
      destinos: { secaoId: Id; pontos: number }[];
      /** Pontos montados na divisão (ex.: axila). */
      pontosNovos?: { secaoId: Id; pontos: number }[];
    })
  | (RegraBase & { tipo: 'arremate'; pontos: number });

/** @futuro v3: tabela de eventos por carreira, compilada a partir das regras. */
export interface EventoCarreira {
  secaoId: Id;
  carreira: number;
  regraId: Id;
  acao: 'aumento' | 'diminuicao' | 'divisao' | 'marcador' | 'nota';
  pontosDepois: number;
}

// ---------------------------------------------------------------------------
// Resultado derivado e documento raiz
// ---------------------------------------------------------------------------

export interface Aviso {
  nivel: 'info' | 'atencao' | 'erro';
  codigo: string;
  mensagem: string;
  secaoId?: Id;
}

export interface Resultado {
  geradoEm: ISODate;
  avisos: Aviso[];
  resumoTexto: string;
}

export interface ModeloReceita {
  id: Id;
  schemaVersion: typeof SCHEMA_VERSION;
  nome: string;
  criadoEm: ISODate;
  atualizadoEm: ISODate;

  tecnica: Tecnica;
  fio: Fio;
  ferramenta: Ferramenta;
  ponto: ConfigPonto;

  amostras: Amostra[];
  amostraPrincipalId: Id;

  tamanhos: Tamanho[]; // v1: [{ id: 'unico', rotulo: 'Único' }]
  tamanhoAtivoId: Id;
  medidas: TabelaMedidas;

  molde: MoldeBase;
  secoes: Secao[];
  regras: Regra[];

  /** @futuro v3 */
  eventos?: EventoCarreira[];
  resultado?: Resultado;
  notas?: string;
}

/** Regra sem os campos que o gerador preenche (distribui o Omit pela união). */
export type NovaRegra = Regra extends infer R ? (R extends Regra ? Omit<R, 'ordem' | 'origem'> : never) : never;
