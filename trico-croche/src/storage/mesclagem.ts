/**
 * Decide o que fazer com cada modelo ao juntar a cópia local, a fila de envio e
 * o que veio do servidor. Regra: por modelo, a edição mais recente vence
 * (o servidor aplica a mesma regra em trico_salvar).
 */
import type { Id, ModeloReceita } from '../core/modelo.ts';

/** Alteração local ainda não confirmada pelo servidor. */
export interface Pendencia {
  id: Id;
  tipo: 'salvar' | 'excluir';
  atualizadoEm: string;
  /** Último documento (na exclusão, o que foi apagado: o banco exige nome e técnica). */
  documento: ModeloReceita;
}

/** Linha de public.trico_modelos. */
export interface Remota {
  id: Id;
  documento: ModeloReceita;
  atualizadoEm: string;
  excluidoEm: string | null;
}

export type Acao =
  | { tipo: 'gravarLocal'; modelo: ModeloReceita }
  | { tipo: 'apagarLocal'; id: Id }
  | { tipo: 'enviar'; pendencia: Pendencia };

const t = (iso: string) => Date.parse(iso) || 0;

export function planejar(locais: ModeloReceita[], remotas: Remota[], fila: Pendencia[]): Acao[] {
  const L = new Map(locais.map((m) => [m.id, m]));
  const R = new Map(remotas.map((r) => [r.id, r]));
  const F = new Map(fila.map((p) => [p.id, p]));
  const ids = new Set([...L.keys(), ...R.keys(), ...F.keys()]);
  const acoes: Acao[] = [];

  for (const id of ids) {
    const l = L.get(id);
    const r = R.get(id);
    const p = F.get(id);

    if (p) {
      // Há alteração local pendente: só perde se o servidor tiver algo mais novo.
      if (r && t(r.atualizadoEm) > t(p.atualizadoEm)) {
        acoes.push(r.excluidoEm ? { tipo: 'apagarLocal', id } : { tipo: 'gravarLocal', modelo: r.documento });
      } else {
        acoes.push({ tipo: 'enviar', pendencia: p });
      }
      continue;
    }
    if (r) {
      if (r.excluidoEm) {
        if (l) acoes.push({ tipo: 'apagarLocal', id });
      } else if (!l || t(r.atualizadoEm) > t(l.atualizadoEm)) {
        acoes.push({ tipo: 'gravarLocal', modelo: r.documento });
      } else if (t(l.atualizadoEm) > t(r.atualizadoEm)) {
        acoes.push({ tipo: 'enviar', pendencia: { id, tipo: 'salvar', atualizadoEm: l.atualizadoEm, documento: l } });
      }
      continue;
    }
    // Só existe aqui (ex.: criado antes do primeiro login): sobe para a conta.
    if (l) acoes.push({ tipo: 'enviar', pendencia: { id, tipo: 'salvar', atualizadoEm: l.atualizadoEm, documento: l } });
  }
  return acoes;
}
