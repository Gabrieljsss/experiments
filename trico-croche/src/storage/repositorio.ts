/**
 * Persistência local. A UI só conhece esta interface; a implementação v1 usa
 * IndexedDB (via `idb`/Dexie) e uma futura pode sincronizar com a nuvem sem
 * mudar as telas.
 */
import { SCHEMA_VERSION, type Id, type ModeloReceita } from '../core/modelo.ts';

export interface ResumoLista {
  id: Id;
  nome: string;
  tecnica: ModeloReceita['tecnica'];
  molde: ModeloReceita['molde']['tipo'];
  atualizadoEm: string;
}

export interface RepositorioModelos {
  listar(): Promise<ResumoLista[]>;
  obter(id: Id): Promise<ModeloReceita | undefined>;
  salvar(m: ModeloReceita): Promise<void>; // upsert + atualizadoEm
  excluir(id: Id): Promise<void>;
  duplicar(id: Id): Promise<ModeloReceita>;
  exportar(ids?: Id[]): Promise<Blob>; // arquivo .json de backup
  importar(arquivo: Blob): Promise<{ importados: number; ignorados: number }>;
}

/** Arquivo de backup: envelope versionado. */
export interface ArquivoBackup {
  app: 'trico-croche';
  schemaVersion: number;
  exportadoEm: string;
  modelos: ModeloReceita[];
}

/** Migrações encadeadas: cada função leva a versão N → N+1. */
export const MIGRACOES: Record<number, (doc: any) => any> = {
  // 1: (doc) => ({ ...doc, schemaVersion: 2, /* novo campo */ }),
};

export function migrar(doc: any): ModeloReceita {
  let d = doc;
  while (d.schemaVersion < SCHEMA_VERSION) {
    const f = MIGRACOES[d.schemaVersion];
    if (!f) throw new Error(`Sem migração a partir da versão ${d.schemaVersion}`);
    d = f(d);
  }
  if (d.schemaVersion > SCHEMA_VERSION) throw new Error('Arquivo criado por uma versão mais nova do app');
  return d as ModeloReceita;
}
