# Tricô & Crochê: receitas a partir da amostra

PWA para montar receitas de tricô e crochê a partir da amostra. Funciona offline e guarda os
modelos só no navegador (com backup em JSON).

**v1.0:** Home com lista de modelos · Setup (técnica, fio e agulha, ponto com fantasia e barra,
amostra, simulador de caimento) · molde Retângulo/painel com conversão e arredondamento visível ·
resumo copiável.

- [docs/ARQUITETURA.md](docs/ARQUITETURA.md): telas e componentes, modelo de dados, ganchos v2/v3, viabilidade × risco
- [docs/FORMULAS.md](docs/FORMULAS.md): amostra, arredondamento, múltiplos, índice de caimento, raglan
- [src/core/modelo.ts](src/core/modelo.ts): modelo de dados
- [docs/capturas/](docs/capturas/): telas da v1.0 no celular

```bash
npm install
npm run dev        # abre o app em modo desenvolvimento
npm test           # testes do núcleo de cálculo (node ≥ 22.6)
npm run typecheck  # tsc --strict
npm run build      # gera dist/ (PWA)
npm run exemplo    # imprime o resumo copiável de 3 modelos de exemplo
```
