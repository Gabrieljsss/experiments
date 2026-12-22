import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planejar, type Pendencia, type Remota } from '../src/storage/mesclagem.ts';
import type { ModeloReceita } from '../src/core/modelo.ts';
import { cachecol } from './exemplos.ts';

const doc = (id: string, atualizadoEm: string, nome = id): ModeloReceita => ({ ...cachecol(), id, nome, atualizadoEm });
const remota = (id: string, atualizadoEm: string, excluidoEm: string | null = null): Remota =>
  ({ id, documento: doc(id, atualizadoEm, `${id} (servidor)`), atualizadoEm, excluidoEm });
const pend = (id: string, atualizadoEm: string, tipo: Pendencia['tipo'] = 'salvar'): Pendencia =>
  ({ id, tipo, atualizadoEm, documento: doc(id, atualizadoEm) });

const T1 = '2026-12-01T10:00:00.000Z';
const T2 = '2026-12-02T10:00:00.000Z';
// O Postgres devolve com fuso "+00:00": a comparação não pode ser só de texto.
const T2pg = '2026-12-02T10:00:00+00:00';
const T3 = '2026-12-03T10:00:00.000Z';

test('modelo novo no servidor desce para o aparelho', () => {
  assert.deepEqual(planejar([], [remota('a', T1)], []).map((a) => a.tipo), ['gravarLocal']);
});

test('servidor mais novo substitui a cópia local', () => {
  const [a] = planejar([doc('a', T1)], [remota('a', T2pg)], []);
  assert.equal(a.tipo, 'gravarLocal');
});

test('mesma versão: nada a fazer', () => {
  assert.deepEqual(planejar([doc('a', T2)], [remota('a', T2pg)], []), []);
});

test('pendência local mais nova é enviada; mais velha perde', () => {
  assert.equal(planejar([doc('a', T3)], [remota('a', T2)], [pend('a', T3)])[0].tipo, 'enviar');
  assert.equal(planejar([doc('a', T1)], [remota('a', T2)], [pend('a', T1)])[0].tipo, 'gravarLocal');
});

test('exclusão no servidor apaga no aparelho', () => {
  assert.deepEqual(planejar([doc('a', T1)], [remota('a', T2, T2)], []), [{ tipo: 'apagarLocal', id: 'a' }]);
});

test('exclusão local pendente é enviada', () => {
  const [a] = planejar([], [remota('a', T1)], [pend('a', T2, 'excluir')]);
  assert.ok(a.tipo === 'enviar' && a.pendencia.tipo === 'excluir');
});

test('modelo que só existe no aparelho sobe para a conta', () => {
  const [a] = planejar([doc('a', T1)], [], []);
  assert.ok(a.tipo === 'enviar' && a.pendencia.id === 'a');
});

test('cópia local mais nova sem pendência também sobe', () => {
  assert.equal(planejar([doc('a', T3)], [remota('a', T2)], [])[0].tipo, 'enviar');
});
