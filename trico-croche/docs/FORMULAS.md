# Fórmulas de conversão

Implementação: [`src/core/calculos.ts`](../src/core/calculos.ts) (§1–§5) e
[`src/core/moldes.ts`](../src/core/moldes.ts) (§6–§7). Os exemplos abaixo são as saídas reais de
`npm run exemplo`.

Notação: `⌊x⌋` = arredondar para baixo, `⌈x⌉` = para cima, `round` = mais próximo.

---

## 1. Amostra (gauge)

```
pts/cm  = pontos_na_largura   / largura_cm
carr/cm = carreiras_na_altura / altura_cm
```

Exemplo: 18 pontos × 24 carreiras em 10 × 10 cm → **1,8 pts/cm** e **2,4 carr/cm**.

- Todos os valores precisam ser maiores que 0 (senão o cálculo para com erro, e a UI mostra o campo).
- A amostra real **sempre prevalece**: as estimativas por fio e agulha só alimentam o simulador
  (§5) e nunca entram na conversão de medidas.
- Recomendação na UI: amostra de pelo menos 10 × 10 cm, medida depois de lavar/bloquear
  (`lavadaBloqueada`).

## 2. Conversão de cm para pontos/carreiras com arredondamento visível

```
exato  = medida_cm × (pts/cm | carr/cm)
valor  = inteiro escolhido entre os candidatos que respeitam as restrições (§3)
real   = valor ÷ (pts/cm | carr/cm)
desvio = real − medida_cm        desvio% = desvio ÷ medida_cm × 100
```

Para cada medida, a UI mostra uma linha da `TabelaConversao`:

| Medida | Exato | Escolhido | Dá | Desvio | Outra opção |
|---|---|---|---|---|---|
| Largura 25 cm | 45,0 | **44** | 24,4 cm | −2,2% | 48 = 26,7 cm |

- **Modo** `proximo` (padrão), `cima` ou `baixo`. Em empate, `proximo` escolhe o de cima (peça um
  pouco mais folgada é mais fácil de corrigir na blocagem).
- Os candidatos `abaixo` e `acima` são sempre devolvidos, e a usuária pode tocar no outro.
- **Aviso de desvio:** só quando `|desvio%| > 3%` **e** o ajuste passou de ½ unidade. Ou seja,
  quando foi o múltiplo, e não o arredondamento normal, que afastou a medida.

## 3. Múltiplos (ponto fantasia, barra, ourelas)

Restrição "múltiplo de **M** + **R**, com **F** pontos fora do padrão (ourelas)":

```
n é válido  ⇔  (n − F − R) ≥ 0  e  (n − F − R) mod M = 0
```

Algoritmo (`converter`): a partir de `exato`, procura para baixo o maior `n ≤ exato` e para cima o
menor `n ≥ exato` que satisfazem **todas** as restrições. A janela de busca é
`2 × mmc(M₁, M₂, …) + 8`, o que sempre basta quando há solução.

Exemplo do cachecol: ponto canelado múltiplo de 4 + 2, sanfona 2x2 (4 + 2) e 1 ourela de cada
lado (F = 2):

```
exato = 25 × 1,8 = 45
45 − 2 − 2 = 41  → 41 mod 4 = 1   ✗
44 − 2 − 2 = 40  → 40 mod 4 = 0   ✓  (abaixo, 24,4 cm)
48 − 2 − 2 = 44  → 44 mod 4 = 0   ✓  (acima,  26,7 cm)
escolhido = 44 (mais próximo)
```

**Quando corpo e barra não fecham juntos** (múltiplos incompatíveis, como 2 + 0 e 2 + 1, ou
amostras diferentes): calcula cada um separadamente e gera uma regra de transição:

```
delta = pontos_corpo − pontos_barra
na última carreira da barra: aumentar (delta > 0) ou diminuir |delta| pontos,
1 a cada ⌊pontos_barra ÷ |delta|⌋ pontos
```

Se nenhuma combinação existe, aparece o erro `multiplos_incompativeis`, com a sugestão de
aumentar ou diminuir na transição.

**Em redondo**, a sanfona usa o múltiplo sem o "+ R" (2x2 em redondo = múltiplo de 4), porque
não há bordas para simetrizar.

**Carreiras:** a mesma função vale para a altura, com o múltiplo vertical do ponto fantasia
(`multiploCarreiras`, ex.: padrão de 6 carreiras).

## 4. Altura e crochê

```
carreiras_barra = converter(altura_barra × carr/cm_barra, par)
altura_corpo    = comprimento − nº_barras × (carreiras_barra ÷ carr/cm_barra)
carreiras_corpo = converter(altura_corpo, carr/cm, par + múltiplo vertical)
```

**Carreiras pares (peças no plano):** por padrão, cada parte tem número par de carreiras
(restrição "múltiplo de 2 + 0"), para terminar sempre do mesmo lado do trabalho. Ela se combina
com o múltiplo vertical do ponto fantasia (padrão de 3 carreiras + par = múltiplo de 6). Pode ser
desligada no molde. Exemplo: 101 cm × 0,6 carr/cm = 60,6 → **60** (com par) ou 61 (livre). Em
redondo (raglan) a restrição não se aplica.

Cachecol: barra 4 cm × 2,4 = 9,6 → 10 carreiras (4,17 cm); corpo 160 − 2 × 4,17 = 151,7 cm ×
2,4 = **364** carreiras. O comprimento final fecha em 160 cm porque o corpo absorve o
arredondamento das barras.

**Correntinha base (crochê):**

```
correntinha = pontos + subida − (subida conta como ponto ? 1 : 0)
```

| Ponto | Subida | Conta como ponto | 20 pontos pedem |
|---|---|---|---|
| pbx | 1 | não | 21 |
| pb | 1 | não | 21 |
| mpa | 2 | não | 22 |
| pa | 3 | sim | 22 |

A convenção varia entre autoras e por isso fica no catálogo (`PONTOS.croche[].subida`). Manta de
exemplo: 80 cm × 1,1 = 88 pa → correntinha de **90**.

## 5. Índice visual de caimento

Objetivo: dizer se o tecido **tende** a ficar duro, equilibrado ou esburacado. É uma
estimativa, e a UI sempre diz isso.

### 5.1 Espessura do fio

```
tex      = gramas ÷ metros × 1000              (ex.: 100 g / 200 m → 500 tex)
d (mm)  ≈ 0,113 × √tex                        (500 tex → 2,53 mm)
```

A constante 0,113 foi calibrada contra o WPI, as voltas por polegada que o fio dá enrolado: fio
médio tem cerca de 9–10 WPI, ou seja, 2,5–2,8 mm. Sem TEX ou metragem, usa o diâmetro típico da
categoria (`CATEGORIAS`, de 1,0 mm no lace a 7 mm no jumbo). Com "Não sei" e sem metragem não
existe `d`.

### 5.2 Índice

Dois caminhos. **Com amostra, ela prevalece:**

```
largura_ponto (mm) = 10 ÷ pts/cm

com amostra e d:   I = (largura_ponto ÷ d) ÷ razão_ponto_ideal[técnica] × fator_ponto
com amostra sem d: I = largura_ponto ÷ (agulha × razão_ponto_ideal ÷ razão_agulha_ideal) × fator_ponto
sem amostra:       I = (agulha ÷ d) ÷ razão_agulha_ideal[técnica] × fator_ponto
```

| Constante | Tricô | Crochê |
|---|---|---|
| `razão_agulha_ideal` (agulha ÷ fio) | 1,8 | 2,0 |
| `razão_ponto_ideal` (largura do ponto ÷ fio) | 2,1 | 2,4 |

| `fator_ponto` | |
|---|---|
| Tricô: meia 1,0 · tricô (liga) 0,95 · fantasia 1,0 (ou o informado) | |
| Crochê: pbx 0,8 · pb 0,9 · mpa 1,0 · pa 1,15 · fantasia 1,0 (ou o informado) | |

### 5.3 Classes

| I | Classe | Desenho no quadradinho |
|---|---|---|
| < 0,80 | Duro / fechado | laços sobrepostos, cor mais escura |
| 0,80 – 0,92 | Firme | laços encostados |
| 0,92 – 1,10 | **Equilibrado** | espaçamento regular |
| 1,10 – 1,30 | Solto / fluido | pequenos vãos |
| > 1,30 | Esburacado | vãos evidentes |

**Confiança:** amostra + TEX = alta · amostra + categoria ou TEX sem amostra = média ·
categoria sem amostra ou amostra sem fio = baixa · sem dados = o índice não aparece.

Exemplos:

| Caso | Cálculo | Resultado |
|---|---|---|
| Fio 500 tex, agulha 4,5, ponto meia, sem amostra | 4,5 ÷ 2,53 ÷ 1,8 = 0,99 | equilibrado |
| Mesmo fio, agulha 3 | 0,66 | duro |
| Mesmo fio, agulha 7 | 1,54 | esburacado |
| Agulha 7, mas amostra de 18 pts/10 cm | 5,56 ÷ 2,53 ÷ 2,1 = 1,05 | equilibrado (a amostra venceu) |
| Manta pa, fio grosso, 11 pts/10 cm | 9,09 ÷ 3,4 ÷ 2,4 × 1,15 = 1,28 | solto |

Avisos extras: agulha fora da faixa usual da categoria (`agulha_fora_faixa`).

**Calibração:** todas as constantes estão em `CAIMENTO` (`catalogo.ts`). Antes de lançar,
registrar de 10 a 20 amostras reais (fio, agulha, gauge e a percepção da tricoteira) e ajustar os
limites das classes.

## 6. Raglan top-down simples

Entradas: decote `P`, busto `B`, braço `A`, profundidade `H`, axila `X` (padrão
`max(2,5 cm, 5% de B)`), folgas `fB` e `fA`, `r` pontos por linha de raglan.

```
N        = converter(P × pts/cm, múltiplo da gola em redondo)
resto    = N − 4r
manga    = round(resto ÷ 6)
frente   = ⌊(resto − 2·manga) ÷ 2⌋
costas   = resto − 2·manga − frente

U        = round(X × pts/cm)                     pontos montados em cada axila
alvoCorpo = round((B + fB) × pts/cm)
alvoManga = round((A + fA) × pts/cm)

nCorpo   = max(0, ⌈(alvoCorpo − 2U − 4r − frente − costas) ÷ 4⌉)   +4 pts por volta no corpo
nManga   = max(0, ⌈(alvoManga − U − manga) ÷ 2⌉)                     +2 pts por volta em cada manga
n        = max(nCorpo, nManga)                   voltas de aumento
R        = round(H × carr/cm)                     voltas disponíveis
```

**Ritmo dentro de R voltas** (`ritmoAumentos`):

```
se 2n ≤ R:   n× a cada 2 voltas, depois (R − 2n) voltas sem aumento
se n ≤ R:    (2n − R)× em todas as voltas, depois (R − n)× a cada 2 voltas   → soma exatamente R
se n > R:    erro "raglan_nao_cabe" (aumentar profundidade, reduzir folga ou usar aumentos duplos)
```

O lado (corpo ou mangas) que precisa de menos aumentos para no meio do caminho
(`truncarRitmos`). Isso evita o erro clássico do raglan uniforme: mangas largas demais.

**Na divisão:**

```
corpo = frente + costas + 4·nCorpo + 4r + 2U
manga = manga + 2·nManga + U
```

Exemplo (20 pts e 28 carr em 10 cm; P 40, B 90 + 10, A 28 + 5, H 20, X 4, r 0):

```
N = 80 → costas 27 | manga 13 | frente 27 | manga 13
U = 8 · alvoCorpo = 200 · alvoManga = 66
nCorpo = ⌈(200 − 16 − 54) ÷ 4⌉ = 33 · nManga = ⌈(66 − 8 − 13) ÷ 2⌉ = 23 · n = 33
R = 56 → 10× em todas as voltas + 23× a cada 2 voltas (10 + 46 = 56)
corpo = 202 pts (101 cm, alvo 100) · manga = 67 pts (33,5 cm, alvo 33)
```

Avisos se corpo ou manga desviarem mais de 3% do alvo.

## 7. Tolerâncias e avisos (resumo)

| Código | Nível | Quando |
|---|---|---|
| `ajuste_multiplo` | info | o múltiplo mudou o número em ≥ 1 |
| `desvio_medida` | atenção | desvio > 3% causado por restrição |
| `multiplos_incompativeis` | erro | nenhum número satisfaz todas as restrições |
| `barra_sem_amostra` | info | a barra usa a amostra principal |
| `medidas_faltando` | erro | o molde não tem as medidas obrigatórias |
| `caimento_estimativa` | info | sempre, no simulador |
| `caimento_sem_dados` | info | sem fio e sem amostra |
| `agulha_fora_faixa` | atenção | agulha fora da faixa da categoria |
| `raglan_nao_cabe` | erro | aumentos não cabem na profundidade |
| `desvio_corpo` / `desvio_manga` | atenção | raglan > 3% do alvo |
| `raglan_croche` / `fantasia_na_pala` | atenção | limitações do raglan simples |
