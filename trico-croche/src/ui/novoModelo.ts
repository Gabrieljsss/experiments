import { SCHEMA_VERSION, type ConfigPonto, type ModeloReceita, type Tecnica } from '../core/modelo.ts';
import { novoId } from '../storage/indexeddb.ts';

export function novoModelo(): ModeloReceita {
  const agora = new Date().toISOString();
  const amostraId = novoId();
  const data = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  return {
    id: novoId(),
    schemaVersion: SCHEMA_VERSION,
    nome: `Novo modelo ${data}`,
    criadoEm: agora,
    atualizadoEm: agora,
    tecnica: 'trico',
    fio: {},
    ferramenta: { diametroMm: 4 },
    ponto: { codigo: 'meia' },
    // 0 = ainda não medido. A amostra real é sempre a fonte dos números.
    amostras: [{ id: amostraId, papel: 'principal', larguraCm: 10, pontos: 0, alturaCm: 10, carreiras: 0 }],
    amostraPrincipalId: amostraId,
    tamanhos: [{ id: 'unico', rotulo: 'Único' }],
    tamanhoAtivoId: 'unico',
    medidas: { unico: {} },
    molde: { tipo: 'retangulo', versao: 1, params: { ourelas: 1, carreirasPares: true } },
    secoes: [],
    regras: [],
  };
}

/** Trocar de técnica: mantém amostra e medidas; troca o ponto básico; preserva o fantasia. */
export function trocarTecnica(m: ModeloReceita, tecnica: Tecnica): ModeloReceita {
  if (m.tecnica === tecnica) return m;
  const ponto: ConfigPonto = m.ponto.codigo === 'fantasia'
    ? { codigo: 'fantasia', fantasia: m.ponto.fantasia }
    : { codigo: tecnica === 'trico' ? 'meia' : 'pb' };
  const molde = m.molde.tipo === 'retangulo'
    ? { ...m.molde, params: { ...m.molde.params, ourelas: tecnica === 'trico' ? 1 : 0, barra: undefined } }
    : m.molde;
  return {
    ...m,
    tecnica,
    ponto,
    ferramenta: { ...m.ferramenta, tipo: tecnica === 'croche' ? 'croche' : undefined },
    molde,
  };
}
