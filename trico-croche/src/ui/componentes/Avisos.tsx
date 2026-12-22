import type { Aviso } from '../../core/modelo.ts';

const ICONE = { info: 'i', atencao: '!', erro: '×' } as const;
const NOME = { info: 'Informação', atencao: 'Atenção', erro: 'Erro' } as const;

export function Avisos({ avisos }: { avisos: Aviso[] }) {
  if (!avisos.length) return null;
  const ordem = { erro: 0, atencao: 1, info: 2 };
  return (
    <ul className="avisos">
      {[...avisos].sort((a, b) => ordem[a.nivel] - ordem[b.nivel]).map((a, i) => (
        <li key={`${a.codigo}-${i}`} className={`aviso aviso--${a.nivel}`}>
          <span className="aviso__icone" aria-hidden="true">{ICONE[a.nivel]}</span>
          <span><span className="sr-only">{NOME[a.nivel]}: </span>{a.mensagem}</span>
        </li>
      ))}
    </ul>
  );
}
