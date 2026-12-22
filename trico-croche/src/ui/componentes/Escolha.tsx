/** Grupo de botões de escolha única (segmentado ou chips). */
export function Escolha<T extends string>(props: {
  rotulo: string;
  opcoes: { valor: T; texto: string; dica?: string }[];
  valor: T | undefined;
  onChange: (v: T) => void;
  estilo?: 'segmentado' | 'chips';
  ocultarRotulo?: boolean;
}) {
  return (
    <fieldset className={`escolha escolha--${props.estilo ?? 'chips'}`}>
      <legend className={props.ocultarRotulo ? 'sr-only' : 'campo__rotulo'}>{props.rotulo}</legend>
      <div className="escolha__opcoes" role="radiogroup">
        {props.opcoes.map((o) => (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={props.valor === o.valor}
            className={`escolha__opcao${props.valor === o.valor ? ' is-ativa' : ''}`}
            title={o.dica}
            onClick={() => props.onChange(o.valor)}
          >
            {o.texto}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
