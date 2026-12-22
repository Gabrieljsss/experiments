import { useState, type FormEvent } from 'react';
import { entrar } from '../../storage/nuvem.ts';

export function Login() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(undefined);
    setEnviando(true);
    try {
      await entrar(email, senha);
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível entrar.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="pagina pagina--login">
      <header className="home__topo">
        <img src="./icon.svg" alt="" width="44" height="44" />
        <div>
          <h1>Tricô & Crochê</h1>
          <p className="subtitulo">Entre para ver e salvar seus modelos.</p>
        </div>
      </header>
      <form className="cartao" onSubmit={enviar}>
        <h2>Entrar</h2>
        <label className="campo">
          <span className="campo__rotulo">E-mail</span>
          <input className="campo__texto" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="campo">
          <span className="campo__rotulo">Senha</span>
          <input className="campo__texto" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
        </label>
        {erro && <p className="aviso aviso--erro" role="alert">{erro}</p>}
        <button type="submit" className="botao botao--primario botao--grande" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
        <p className="descricao">As contas são criadas no painel do Supabase; não há cadastro aberto.</p>
      </form>
    </main>
  );
}
