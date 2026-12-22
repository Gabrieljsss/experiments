/**
 * Implementação v1 do RepositorioModelos sobre IndexedDB (sem dependências).
 */
import { SCHEMA_VERSION, type Id, type ModeloReceita } from '../core/modelo.ts';
import { migrar, type ArquivoBackup, type RepositorioModelos, type ResumoLista } from './repositorio.ts';

const DB = 'trico-croche';
const STORE = 'modelos';

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, falha) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const s = req.result.createObjectStore(STORE, { keyPath: 'id' });
      s.createIndex('atualizadoEm', 'atualizadoEm');
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => falha(req.error);
  });
}

let conexao: Promise<IDBDatabase> | undefined;
const db = () => (conexao ??= abrir());

async function tx<T>(modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const d = await db();
  return new Promise((ok, falha) => {
    const t = d.transaction(STORE, modo);
    const req = f(t.objectStore(STORE));
    t.oncomplete = () => ok(req ? req.result : (undefined as T));
    t.onerror = () => falha(t.error);
    t.onabort = () => falha(t.error);
  });
}

export function novoId(): Id {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

let pediuPersistencia = false;
async function pedirPersistencia() {
  if (pediuPersistencia) return;
  pediuPersistencia = true;
  try { await navigator.storage?.persist?.(); } catch { /* opcional */ }
}

export const repositorio: RepositorioModelos = {
  async listar(): Promise<ResumoLista[]> {
    const todos = await tx<ModeloReceita[]>('readonly', (s) => s.getAll());
    return todos
      .map((m) => ({ id: m.id, nome: m.nome, tecnica: m.tecnica, molde: m.molde.tipo, atualizadoEm: m.atualizadoEm }))
      .sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm));
  },
  async obter(id) {
    const m = await tx<ModeloReceita | undefined>('readonly', (s) => s.get(id));
    return m ? migrar(m) : undefined;
  },
  async salvar(m) {
    await tx('readwrite', (s) => { s.put(m); });
    void pedirPersistencia();
  },
  async excluir(id) {
    await tx('readwrite', (s) => { s.delete(id); });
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
    const todos = await tx<ModeloReceita[]>('readonly', (s) => s.getAll());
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
    let importados = 0;
    let ignorados = 0;
    for (const bruto of dados.modelos) {
      try {
        const m = migrar(bruto);
        // Mesmo id já salvo: importa como cópia, sem apagar o que existe.
        if (existentes.has(m.id)) { m.id = novoId(); m.nome = `${m.nome} (importado)`; }
        await this.salvar(m);
        importados++;
      } catch {
        ignorados++;
      }
    }
    return { importados, ignorados };
  },
};
