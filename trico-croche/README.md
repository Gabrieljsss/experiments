# Tricô & Crochê: receitas a partir da amostra

PWA para montar receitas de tricô e crochê a partir da amostra. Os modelos ficam no **Supabase**
(projeto `fwbzoqesfpdqihfhhhhn`), com login por e-mail e senha, e numa cópia no aparelho para
funcionar sem internet. A chave pública já está em `src/config.ts` (sem ela, o app funciona só no navegador).

**v1.0:** Home com lista de modelos · Setup (técnica, fio e agulha, ponto com fantasia e barra,
amostra, simulador de caimento) · molde Retângulo/painel com conversão e arredondamento visível ·
resumo copiável.

- [docs/ARQUITETURA.md](docs/ARQUITETURA.md): telas e componentes, modelo de dados, ganchos v2/v3, viabilidade × risco
- [docs/FORMULAS.md](docs/FORMULAS.md): amostra, arredondamento, múltiplos, índice de caimento, raglan
- [src/core/modelo.ts](src/core/modelo.ts): modelo de dados
- [docs/capturas/](docs/capturas/): telas da v1.0 no celular
- [supabase/schema.sql](supabase/schema.sql): estrutura do banco

```bash
npm install
npm run dev        # abre o app em modo desenvolvimento
npm test           # testes do núcleo de cálculo (node ≥ 22.6)
npm run typecheck  # tsc --strict
npm run build      # gera dist/ (PWA)
npm run exemplo    # imprime o resumo copiável de 3 modelos de exemplo
```

## Banco de dados (Supabase)

Projeto: `fwbzoqesfpdqihfhhhhn` (https://fwbzoqesfpdqihfhhhhn.supabase.co).

1. **Tabela e regras de acesso.** No painel do Supabase: **SQL Editor** → **New query** → colar
   todo o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) → **Run**. Deve aparecer
   "Success. No rows returned". Pode rodar de novo quando o arquivo mudar: não apaga dados.
2. **Sua conta.** **Authentication** → **Users** → **Add user** → **Create new user**: e-mail e
   senha, marque **Auto Confirm User** e clique em **Create user**. Repita para cada pessoa.
3. **Fechar o cadastro.** **Authentication** → **Sign In / Providers**: deixe **Email** ligado e
   desligue **"Allow new users to sign up"**. Assim só entra quem você criou.
4. **Chave pública.** **Project Settings** → **API Keys**: copie a chave **publishable**
   (`sb_publishable_…`; ou a **anon** em "Legacy API keys") para `SUPABASE_KEY` em
   [`src/config.ts`](src/config.ts). Essa chave é feita para ficar no site. **Nunca** use a chave
   `secret` / `service_role`.

Como fica protegido:
- Cada pessoa logada lê e altera só os próprios modelos (row-level security por `user_id`).
- Sem login, a chave pública não lê nem grava nada.
- O app grava pela função `trico_salvar`, que só substitui a versão do banco se a que chega for
  mais nova. Um aparelho que ficou offline com uma versão antiga não apaga a edição feita depois
  em outro.

Como sincroniza:
- Toda alteração é gravada primeiro no aparelho e entra numa fila. A fila vai para o Supabase
  ~1,5 s depois, ao abrir o app, ao voltar para a aba e quando a internet volta.
- Depois de enviar, o app baixa os modelos da conta e aplica o que for mais novo, por modelo.
- Excluir marca o modelo como excluído no banco (`excluido_em`), para sumir dos outros aparelhos.
- No primeiro login, modelos que já estavam só no navegador sobem para a conta.
- Sair da conta apaga a cópia do aparelho; se houver algo ainda não enviado, o app avisa antes.
