import { useEffect, useId, useState } from 'react';
import { fmt } from '../../core/calculos.ts';

function ler(texto: string): number | undefined {
  const t = texto.trim().replace(/\s/g, '').replace(',', '.');
  if (t === '') return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

/** Campo numérico que aceita vírgula. `undefined` = vazio. */
export function CampoNumero(props: {
  rotulo: string;
  valor: number | undefined;
  onChange: (n: number | undefined) => void;
  unidade?: string;
  dica?: string;
  inteiro?: boolean;
  min?: number;
  placeholder?: string;
  ocultarRotulo?: boolean;
}) {
  const id = useId();
  const { valor, inteiro } = props;
  const [texto, setTexto] = useState(valor === undefined ? '' : fmt(valor, 3).replace(/\./g, ''));

  useEffect(() => {
    // Atualiza o texto só quando o valor mudou por fora (ex.: trocar de técnica).
    if (ler(texto) !== valor) setTexto(valor === undefined ? '' : String(valor).replace('.', ','));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor]);

  const n = ler(texto);
  const invalido = texto.trim() !== '' && (n === undefined || (props.min !== undefined && n < props.min) || (inteiro && !Number.isInteger(n)));

  const idDica = `${id}-dica`;
  const temDica = invalido || !!props.dica;
  return (
    <div className={`campo${invalido ? ' campo--invalido' : ''}`}>
      <label htmlFor={id} className={props.ocultarRotulo ? 'sr-only' : 'campo__rotulo'}>{props.rotulo}</label>
      <span className="campo__caixa">
        <input
          id={id}
          type="text"
          inputMode={inteiro ? 'numeric' : 'decimal'}
          autoComplete="off"
          value={texto}
          placeholder={props.placeholder}
          aria-invalid={invalido || undefined}
          aria-describedby={temDica ? idDica : undefined}
          onChange={(e) => {
            setTexto(e.target.value);
            const v = ler(e.target.value);
            const ok = v !== undefined && !(props.min !== undefined && v < props.min) && !(inteiro && !Number.isInteger(v));
            if (e.target.value.trim() === '') props.onChange(undefined);
            else if (ok) props.onChange(v);
          }}
        />
        {props.unidade && <span className="campo__unidade" aria-hidden="true">{props.unidade}</span>}
      </span>
      {invalido ? <span id={idDica} className="campo__erro">{inteiro ? 'Use um número inteiro' : 'Número inválido'}{props.min !== undefined ? ` (mín. ${props.min})` : ''}</span>
        : props.dica && <span id={idDica} className="campo__dica">{props.dica}</span>}
    </div>
  );
}
