# Tricô & Crochê: receitas a partir da amostra

Arquitetura e núcleo de cálculo (TypeScript puro) de um PWA para montar receitas de tricô e crochê
a partir da amostra. Ainda não tem interface: aqui ficam o desenho da v1 e as fórmulas, já testadas.

- [docs/ARQUITETURA.md](docs/ARQUITETURA.md): telas e componentes, modelo de dados, ganchos v2/v3, viabilidade × risco
- [docs/FORMULAS.md](docs/FORMULAS.md): amostra, arredondamento, múltiplos, índice de caimento, raglan
- [src/core/modelo.ts](src/core/modelo.ts): modelo de dados

```bash
npm test          # node ≥ 22.6, sem dependências
npm run exemplo   # imprime o resumo copiável de 3 modelos de exemplo
```
