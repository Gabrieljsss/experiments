// Imprime o resumo copiável dos três modelos de exemplo.
import { gerarResumo } from '../src/core/resumo.ts';
import { cachecol, manta, raglan } from '../test/exemplos.ts';

for (const m of [cachecol(), manta(), raglan()]) {
  console.log(gerarResumo(m));
  console.log('\n' + '-'.repeat(60) + '\n');
}
