import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularGauge, converter, correntinhaBase, diametroFio, indiceCaimento, satisfaz, texDoRotulo } from '../src/core/calculos.ts';
import { gerarMolde, ritmoAumentos, truncarRitmos, aplicarSaida } from '../src/core/moldes.ts';
import { gerarResumo } from '../src/core/resumo.ts';
import { cachecol, manta, raglan } from './exemplos.ts';

test('gauge', () => {
  const g = calcularGauge({ larguraCm: 10, pontos: 18, alturaCm: 10, carreiras: 24 });
  assert.equal(g.ptsPorCm, 1.8);
  assert.equal(g.carrPorCm, 2.4);
  assert.throws(() => calcularGauge({ larguraCm: 0, pontos: 18, alturaCm: 10, carreiras: 24 }));
});

test('arredondamento simples mostra candidatos', () => {
  const c = converter(25, 1.8); // 45 exato
  assert.equal(c.valor, 45);
  const d = converter(24.5, 1.8); // 44,1
  assert.equal(d.valor, 44);
  assert.deepEqual([d.abaixo?.valor, d.acima?.valor], [44, 45]);
});

test('múltiplo 4 + 2 com 2 ourelas', () => {
  const r = [{ multiplo: { de: 4, mais: 2 }, fora: 2 }];
  assert.ok(satisfaz(48, r)); // 46 = 4×11 + 2
  assert.ok(!satisfaz(45, r));
  const c = converter(25, 1.8, { restricoes: r }); // 45 → 44 ou 48
  assert.deepEqual([c.abaixo?.valor, c.acima?.valor], [44, 48]);
  assert.equal(c.valor, 44); // 1 de distância vs 3
  assert.equal(converter(25, 1.8, { restricoes: r, modo: 'cima' }).valor, 48);
  assert.ok(c.avisos.some((a) => a.codigo === 'ajuste_multiplo'));
});

test('múltiplos incompatíveis', () => {
  const c = converter(10, 2, { restricoes: [{ multiplo: { de: 2, mais: 0 } }, { multiplo: { de: 2, mais: 1 } }] });
  assert.ok(c.avisos.some((a) => a.codigo === 'multiplos_incompativeis'));
});

test('correntinha base de crochê', () => {
  assert.equal(correntinhaBase(20, 'croche', 'pb'), 21);
  assert.equal(correntinhaBase(20, 'croche', 'pa'), 22);
  assert.equal(correntinhaBase(20, 'trico', 'meia'), undefined);
});

test('fio: tex e diâmetro', () => {
  assert.equal(texDoRotulo(200, 100), 500);
  const d = diametroFio({ rotulo: { metros: 200, gramas: 100 } })!;
  assert.equal(d.fonte, 'tex');
  assert.ok(d.mm > 2.4 && d.mm < 2.6);
});

test('índice de caimento', () => {
  const base = { tecnica: 'trico' as const, fio: { tex: 500 }, ponto: { codigo: 'meia' as const } };
  assert.equal(indiceCaimento({ ...base, ferramenta: { diametroMm: 4.5 } }).classe, 'equilibrado');
  assert.equal(indiceCaimento({ ...base, ferramenta: { diametroMm: 3 } }).classe, 'duro');
  assert.equal(indiceCaimento({ ...base, ferramenta: { diametroMm: 7 } }).classe, 'esburacado');
  const g = calcularGauge({ larguraCm: 10, pontos: 18, alturaCm: 10, carreiras: 24 });
  const c = indiceCaimento({ ...base, ferramenta: { diametroMm: 7 }, gauge: g });
  assert.equal(c.fonte, 'amostra'); // amostra prevalece sobre a agulha
  assert.equal(c.classe, 'equilibrado');
  const sem = indiceCaimento({ ...base, fio: { categoria: 'nao_sei' }, ferramenta: { diametroMm: 5 } });
  assert.equal(sem.fonte, 'indisponivel');
});

test('ritmo de aumentos', () => {
  assert.deepEqual(ritmoAumentos(10, 30), { ritmos: [{ aCadaCarreiras: 2, vezes: 10 }], retoDepois: 10, cabe: true });
  const r = ritmoAumentos(33, 56);
  assert.deepEqual(r.ritmos, [{ aCadaCarreiras: 1, vezes: 10 }, { aCadaCarreiras: 2, vezes: 23 }]);
  assert.equal(r.ritmos.reduce((s, x) => s + x.vezes * x.aCadaCarreiras, 0), 56);
  assert.equal(ritmoAumentos(40, 30).cabe, false);
  assert.deepEqual(truncarRitmos(r.ritmos, 12), [{ aCadaCarreiras: 1, vezes: 10 }, { aCadaCarreiras: 2, vezes: 2 }]);
});

test('retângulo com fantasia + barra fecha os dois múltiplos', () => {
  const s = gerarMolde(cachecol());
  const montar = s.regras.find((r) => r.tipo === 'montar')!;
  assert.equal(montar.tipo === 'montar' && montar.pontos, 44);
  assert.equal(s.secoes.length, 3);
  assert.ok(!s.regras.some((r) => r.id.startsWith('transicao')));
});

test('retângulo em crochê pa', () => {
  const s = gerarMolde(manta());
  const montar = s.regras.find((r) => r.tipo === 'montar')!;
  assert.ok(montar.tipo === 'montar');
  assert.equal(montar.pontos, 88);
  assert.equal(montar.correntinhaBase, 90);
});

test('raglan', () => {
  const s = gerarMolde(raglan());
  const div = s.regras.find((r) => r.tipo === 'divisao')!;
  assert.ok(div.tipo === 'divisao');
  const corpo = s.secoes.find((x) => x.id === 'corpo')!.pontos!;
  const manga = s.secoes.find((x) => x.id === 'manga-e')!.pontos!;
  assert.ok(Math.abs(corpo / 2 - 100) <= 3, `corpo ${corpo}`);
  assert.ok(Math.abs(manga / 2 - 33) <= 1.5, `manga ${manga}`);
  assert.ok(!s.avisos.some((a) => a.nivel === 'erro'));
});

test('regenerar preserva regras do usuário', () => {
  const m = cachecol();
  m.regras = [{ id: 'minha', secaoId: 'painel', ordem: 99, origem: 'usuario', tipo: 'reto', carreiras: 2 }];
  const out = aplicarSaida(m, gerarMolde(m));
  assert.ok(out.regras.some((r) => r.id === 'minha'));
  assert.ok(out.regras.some((r) => r.id === 'montar'));
});

test('resumo copiável', () => {
  const t = gerarResumo(cachecol());
  assert.match(t, /INSTRUÇÕES/);
  assert.match(t, /Montar 44 pontos/);
});

test('retângulo arredonda carreiras para par (e pode desligar)', () => {
  const m = manta();
  m.medidas = { unico: { largura: 80, comprimento: 101 } }; // 101 × 0,6 = 60,6
  const corpo = (x: typeof m) => gerarMolde(x).secoes.find((s) => s.id === 'painel')!.carreiras;
  assert.equal(corpo(m), 60);
  if (m.molde.tipo === 'retangulo') m.molde.params.carreirasPares = false;
  assert.equal(corpo(m), 61);
});

test('retângulo respeita a escolha de arredondamento', () => {
  const m = cachecol();
  if (m.molde.tipo === 'retangulo') m.molde.params.arredondamento = { largura: 'cima' };
  const montar = gerarMolde(m).regras.find((r) => r.tipo === 'montar')!;
  assert.equal(montar.tipo === 'montar' && montar.pontos, 48);
});
