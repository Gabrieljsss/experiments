/**
 * Sincronização entre a cópia local (IndexedDB) e o Supabase.
 *
 * - Toda alteração é gravada primeiro no aparelho e entra numa fila.
 * - A fila é enviada ~1,5 s depois de cada alteração, ao abrir o app, ao voltar
 *   para a aba e quando a conexão volta. Sem internet, ela espera.
 * - Depois de enviar, baixa os modelos da conta e aplica o que for mais novo.
 */
import { local, quandoAlterar } from './indexeddb.ts';
import { planejar } from './mesclagem.ts';
import { baixar, enviar, traduzirErro } from './nuvem.ts';

export interface EstadoSync {
  fase: 'desligado' | 'sincronizando' | 'ok' | 'offline' | 'erro';
  pendentes: number;
  ultimaVez?: string;
  erro?: string;
}

let estado: EstadoSync = { fase: 'desligado', pendentes: 0 };
const ouvintes = new Set<(e: EstadoSync) => void>();
const ouvintesDados = new Set<() => void>();

export const estadoAtual = () => estado;
export function observar(f: (e: EstadoSync) => void) { ouvintes.add(f); return () => { ouvintes.delete(f); }; }
/** Avisado quando a sincronização mudou a cópia local (a Home recarrega a lista). */
export function observarDados(f: () => void) { ouvintesDados.add(f); return () => { ouvintesDados.delete(f); }; }

function definir(e: Partial<EstadoSync>) {
  estado = { ...estado, ...e };
  ouvintes.forEach((f) => f(estado));
}

let usuario: string | undefined;
let rodando = false;
let deNovo = false;
let timer: ReturnType<typeof setTimeout> | undefined;

export function agendar(ms = 1500) {
  if (!usuario) return;
  clearTimeout(timer);
  timer = setTimeout(() => void sincronizar(), ms);
}

const aoVoltar = () => { if (document.visibilityState === 'visible') agendar(200); };
const aoConectar = () => agendar(200);

/** Começa a sincronizar para esta conta. Se a cópia local for de outra conta, ela é apagada. */
export async function iniciar(userId: string) {
  const dono = await local.meta<string>('dono');
  if (dono && dono !== userId) {
    await local.limpar();
    ouvintesDados.forEach((f) => f());
  }
  await local.setMeta('dono', userId);
  usuario = userId;
  quandoAlterar(() => {
    // Mostra na hora que há algo a enviar (o envio em si sai ~1,5 s depois).
    void local.fila().then((f) => definir({ pendentes: f.length }));
    agendar();
  });
  document.addEventListener('visibilitychange', aoVoltar);
  addEventListener('online', aoConectar);
  await sincronizar();
}

export function parar() {
  usuario = undefined;
  clearTimeout(timer);
  quandoAlterar(() => {});
  document.removeEventListener('visibilitychange', aoVoltar);
  removeEventListener('online', aoConectar);
  definir({ fase: 'desligado', pendentes: 0, erro: undefined });
}

export async function sincronizar(): Promise<EstadoSync> {
  if (!usuario) return estado;
  if (rodando) { deNovo = true; return estado; }
  rodando = true;
  definir({ fase: 'sincronizando', erro: undefined });
  try {
    if (!navigator.onLine) throw new Error('Failed to fetch');

    // 1) Envia o que está na fila (o servidor ignora o que for mais velho que a versão dele).
    for (const p of await local.fila()) {
      await enviar(p);
      await local.confirmar(p);
    }

    // 2) Baixa a conta e junta com a cópia local.
    const remotas = await baixar();
    const acoes = planejar(await local.todos(), remotas, await local.fila());
    let mudou = false;
    for (const a of acoes) {
      if (a.tipo === 'gravarLocal') { await local.gravarDoServidor(a.modelo); mudou = true; }
      else if (a.tipo === 'apagarLocal') { await local.apagarDoServidor(a.id); mudou = true; }
      else { await enviar(a.pendencia); await local.confirmar(a.pendencia); }
    }
    if (mudou) ouvintesDados.forEach((f) => f());

    definir({ fase: 'ok', pendentes: (await local.fila()).length, ultimaVez: new Date().toISOString() });
  } catch (e) {
    const msg = traduzirErro(e);
    const offline = !navigator.onLine || /sem conexão/i.test(msg);
    definir({ fase: offline ? 'offline' : 'erro', erro: offline ? undefined : msg, pendentes: (await local.fila()).length });
    agendar(offline ? 60_000 : 30_000); // tenta de novo mais tarde
  } finally {
    rodando = false;
    if (deNovo) { deNovo = false; agendar(300); }
  }
  return estado;
}
