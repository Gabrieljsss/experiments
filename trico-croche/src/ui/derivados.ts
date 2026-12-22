import { calcularGauge, indiceCaimento, type Caimento, type Gauge } from '../core/calculos.ts';
import type { Amostra, Aviso, ModeloReceita } from '../core/modelo.ts';
import { aplicarSaida, gerarMolde, type SaidaMolde } from '../core/moldes.ts';
import { gerarResumo } from '../core/resumo.ts';

export function amostraPrincipal(m: ModeloReceita): Amostra {
  return m.amostras.find((a) => a.id === m.amostraPrincipalId) ?? m.amostras[0];
}

export function gaugeOuNada(a: Amostra): Gauge | undefined {
  try { return calcularGauge(a); } catch { return undefined; }
}

export interface Derivados {
  gauge?: Gauge;
  caimento: Caimento;
  saida?: SaidaMolde;
  resumo?: string;
  /** Mensagem quando ainda não dá para calcular o molde. */
  bloqueio?: Aviso;
}

export function derivar(m: ModeloReceita): Derivados {
  const gauge = gaugeOuNada(amostraPrincipal(m));
  const caimento = indiceCaimento({ tecnica: m.tecnica, ferramenta: m.ferramenta, fio: m.fio, ponto: m.ponto, gauge });
  if (!gauge) {
    return { caimento, bloqueio: { nivel: 'erro', codigo: 'amostra_incompleta', mensagem: 'Preencha a amostra no Setup (largura, pontos, altura e carreiras).' } };
  }
  const saida = gerarMolde(m);
  const bloqueio = saida.instrucoes.length === 0 ? saida.avisos.find((a) => a.nivel === 'erro') : undefined;
  return { gauge, caimento, saida, bloqueio, resumo: bloqueio ? undefined : gerarResumo(m, saida) };
}

/** Prepara o documento para salvar: persiste seções/regras geradas e o cache do resultado. */
export function paraSalvar(m: ModeloReceita): ModeloReceita {
  const d = derivar(m);
  const base = { ...m, atualizadoEm: new Date().toISOString() };
  if (!d.saida || d.bloqueio) return { ...base, resultado: undefined };
  return {
    ...aplicarSaida(base, d.saida),
    resultado: { geradoEm: base.atualizadoEm, avisos: d.saida.avisos, resumoTexto: d.resumo ?? '' },
  };
}
