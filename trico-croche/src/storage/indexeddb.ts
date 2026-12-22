/**
 * Cópia local (IndexedDB) dos modelos + fila de alterações a enviar ao Supabase.
 *
 * Stores:
 * - `modelos`: os documentos (o app lê sempre daqui, então funciona offline);
 * - `fila`: a última alteração de cada modelo ainda não confirmada pelo servidor;
 * - `meta`: dados da cópia local (ex.: de qual conta ela é).
 */
import { SCHEMA_VERSION, type Id, type ModeloReceita } from '../core/modelo.ts';
import type { Pendencia } from './mesclagem.ts';
import { migrar, type ArquivoBackup, type RepositorioModelos, type ResumoLista } from './repositorio.ts';

const DB = 'trico-croche';
const MODELOS = 'modelos';
const FILA = 'fila';
const META = 'meta';
type Store = typeof MODELOS | typeof FILA | typeof META;

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, falha) => {
    const req = indexedDB.open(DB, 2);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains(MODELOS)) {
        d.createObjectStore(MODELOS, { keyPath: 'id' }).createIndex('atualizadoEm', 'atualizadoEm');
      }
      if (!d.objectStoreNames.contains(FILA)) d.createObjectStore(FILA, { keyPath: 'id' });
      if (!d.objectStoreNames.contains(META)) d.createObjectStore(META);
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => falha(req.error);
  });
}

let conexao: Promise<IDBDatabase> | undefined;
const db = () => (conexao ??= abrir());

/** Uma transação sobre um ou mais stores; resolve com o valor do último pedido. */
async function tx<T>(stores: Store[], modo: IDBTransactionMode, f: (s: Record<Store, IDBObjectStore>) => IDBRequest<T> | void): Promise<T> {
  const d = await db();
  return new Promise((ok, falha) => {
    const t = d.transaction(stores, modo);
    const s = Object.fromEntries(stores.map((n) => [n, t.objectStore(n)])) as Record<Store, IDBObjectStore>;
    const req = f(s);
    t.oncomplete = () => ok(req ? req.result : (undefined as T));
    t.onerror = () => falha(t.error);
    t.onabort = () => falha(t.error);
  });
}

/** UUID v4 (o Supabase guarda o id como uuid). */
export function novoId(): Id {
  if (typeof globalThis.crypto?.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

let pediuPersistencia = false;
async function pedirPersistencia() {
  if (pediuPersistencia) return;
  pediuPersistencia = true;
  try { await navigator.storage?.persist?.(); } catch { /* opcional */ }
}

/** Avisado a cada alteração local (a sincronização usa para agendar o envio). */
let aoAlterar: () => void = () => {};
export function quandoAlterar(f: () => void) { aoAlterar = f; }

// ---------------------------------------------------------------------------
// Acesso de baixo nível, usado pela sincronização
// ---------------------------------------------------------------------------

export const local = {
  todos: () => tx<ModeloReceita[]>([MODELOS], 'readonly', (s) => s.modelos.getAll()),
  fila: () => tx<Pendencia[]>([FILA], 'readonly', (s) => s.fila.getAll()),
  /** Grava um documento vindo do servidor (não entra na fila). */
  gravarDoServidor: (m: ModeloReceita) => tx([MODELOS, FILA], 'readwrite', (s) => { s.modelos.put(m); s.fila.delete(m.id); }),
  apagarDoServidor: (id: Id) => tx([MODELOS, FILA], 'readwrite', (s) => { s.modelos.delete(id); s.fila.delete(id); }),
  enfileirar: (p: Pendencia) => tx([FILA], 'readwrite', (s) => { s.fila.put(p); }),
  /** Tira da fila só se ninguém alterou o modelo de novo enquanto ele era enviado. */
  async confirmar(p: Pendencia) {
    await tx([FILA], 'readwrite', (s) => {
      const r = s.fila.get(p.id);
      r.onsuccess = () => { if (r.result?.atualizadoEm === p.atualizadoEm) s.fila.delete(p.id); };
    });
  },
  meta: <T>(chave: string) => tx<T | undefined>([META], 'readonly', (s) => s.meta.get(chave)),
  setMeta: (chave: string, valor: unknown) => tx([META], 'readwrite', (s) => { s.meta.put(valor, chave); }),
  /** Apaga a cópia local inteira (ao sair da conta ou trocar de conta). */
  limpar: () => tx([MODELOS, FILA, META], 'readwrite', (s) => { s.modelos.clear(); s.fila.clear(); s.meta.clear(); }),
};

// ---------------------------------------------------------------------------
// Repositório usado pelas telas
// ---------------------------------------------------------------------------

export const repositorio: RepositorioModelos = {
  async listar(): Promise<ResumoLista[]> {
    const todos = await local.todos();
    return todos
      .map((m) => ({ id: m.id, nome: m.nome, tecnica: m.tecnica, molde: m.molde.tipo, atualizadoEm: m.atualizadoEm }))
      .sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm));
  },
  async obter(id) {
    const m = await tx<ModeloReceita | undefined>([MODELOS], 'readonly', (s) => s.modelos.get(id));
    return m ? migrar(m) : undefined;
  },
  async salvar(m) {
    const pend: Pendencia = { id: m.id, tipo: 'salvar', atualizadoEm: m.atualizadoEm, documento: m };
    await tx([MODELOS, FILA], 'readwrite', (s) => { s.modelos.put(m); s.fila.put(pend); });
    void pedirPersistencia();
    aoAlterar();
  },
  async excluir(id) {
    const m = await this.obter(id);
    await tx([MODELOS, FILA], 'readwrite', (s) => {
      s.modelos.delete(id);
      // A exclusão também vai para o servidor, para sumir dos outros aparelhos.
      if (m) s.fila.put({ id, tipo: 'excluir', atualizadoEm: new Date().toISOString(), documento: m } satisfies Pendencia);
    });
    aoAlterar();
  },
  async duplicar(id) {
    const m = await this.obter(id);
    if (!m) throw new Error('Modelo não encontrado');
    const agora = new Date().toISOString();
    const copia: ModeloReceita = { ...structuredClone(m), id: novoId(), nome: `${m.nome} (cópia)`, criadoEm: agora, atualizadoEm: agora };
    await this.salvar(copia);
    return copia;
  },
  async exportar(ids) {
    const todos = await local.todos();
    const arquivo: ArquivoBackup = {
      app: 'trico-croche',
      schemaVersion: SCHEMA_VERSION,
      exportadoEm: new Date().toISOString(),
      modelos: ids ? todos.filter((m) => ids.includes(m.id)) : todos,
    };
    return new Blob([JSON.stringify(arquivo, null, 2)], { type: 'application/json' });
  },
  async importar(arquivo) {
    const dados = JSON.parse(await arquivo.text()) as Partial<ArquivoBackup>;
    if (dados.app !== 'trico-croche' || !Array.isArray(dados.modelos)) throw new Error('Arquivo não é um backup deste app.');
    const existentes = new Set((await this.listar()).map((m) => m.id));
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    let importados = 0;
    let ignorados = 0;
    for (const bruto of dados.modelos) {
      try {
        const m = migrar(bruto);
        // Mesmo id já salvo (ou id fora do padrão): entra como cópia, sem apagar o que existe.
        if (existentes.has(m.id) || !uuid.test(m.id)) {
          if (existentes.has(m.id)) m.nome = `${m.nome} (importado)`;
          m.id = novoId();
        }
        m.atualizadoEm = new Date().toISOString();
        await this.salvar(m);
        importados++;
      } catch {
        ignorados++;
      }
    }
    return { importados, ignorados };
  },
};
