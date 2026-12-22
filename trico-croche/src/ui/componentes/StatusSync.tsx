import type { EstadoSync } from '../../storage/sincronizacao.ts';

export function textoSync(e: EstadoSync): string {
  switch (e.fase) {
    case 'sincronizando': return 'Sincronizando…';
    case 'ok': return e.pendentes ? `${e.pendentes} alteração(ões) aguardando envio` : 'Tudo salvo na nuvem';
    case 'offline': return e.pendentes ? `Sem conexão: ${e.pendentes} alteração(ões) guardada(s) neste aparelho` : 'Sem conexão';
    case 'erro': return `Erro ao sincronizar: ${e.erro ?? 'tente de novo'}`;
    default: return '';
  }
}

export function StatusSync({ estado, onTentar }: { estado: EstadoSync; onTentar: () => void }) {
  if (estado.fase === 'desligado') return null;
  return (
    <p className={`status-sync status-sync--${estado.fase}`} role="status" aria-live="polite">
      <span className="status-sync__texto"><span className="status-sync__ponto" aria-hidden="true" />{textoSync(estado)}</span>
      {(estado.fase === 'erro' || estado.fase === 'offline') && (
        <button type="button" className="link" onClick={onTentar}>Tentar de novo</button>
      )}
    </p>
  );
}
