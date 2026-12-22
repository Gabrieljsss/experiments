# Arquitetura — app de receitas de tricô e crochê (v1)

PWA *offline-first*, sem login. A v1 cobre: setup (técnica, fio, agulha, ponto, amostra),
**um** molde base e um resumo copiável. Tudo fica no aparelho (IndexedDB), com backup em JSON.

Os entregáveis estão divididos assim:

| # | Entregável | Onde |
|---|---|---|
| 1 | Árvore de telas e componentes | este documento, §2 |
| 2 | Modelo de dados com ganchos v2/v3 | [`src/core/modelo.ts`](../src/core/modelo.ts) + §4 |
| 3 | Fórmulas | [`FORMULAS.md`](FORMULAS.md), implementadas em [`src/core/calculos.ts`](../src/core/calculos.ts) e [`src/core/moldes.ts`](../src/core/moldes.ts) |
| 4 | Viável na v1 × risco | §6 |

O núcleo de cálculo está em TypeScript puro e testado (`npm test`, 15 testes; `tsc --strict` limpo).
**A interface da v1.0 está construída** em `src/ui/` (`npm run dev` para abrir; ver o README).
`npm run exemplo` imprime o resumo de três modelos de exemplo (cachecol, manta de crochê, raglan).

### Decisões fechadas na revisão

| Tema | Decisão |
|---|---|
| Nomenclatura | **Ponto meia = jersey** (meia e tricô alternados) e **ponto tricô = liga** (todas as carreiras iguais). Cada ponto mostra uma descrição curta na tela |
| Molde da v1.0 | **Retângulo/Painel**. Raglan top-down simples na **v1.1** |
| Onde mora | **PWA separado** em `trico-croche/` (Vite + React + TS), com URL própria. Não entra na troca de apps pelo logo do site atual |
| Carreiras no plano | **Par por padrão** em cada parte (barra, corpo), mostrando a outra opção; a usuária pode desligar (`carreirasPares: false`) |
| Fator do ponto fantasia | **Neutro (1,0)** por padrão; a usuária indica se é rendado (> 1) ou fechado (< 1) |
| Onde ficam os dados | **Supabase**, projeto `fwbzoqesfpdqihfhhhhn` (separado do consultório e dos apps de estudo), com login por **e-mail e senha** e cadastro fechado, como no consultório. Cópia no aparelho para funcionar offline |

---

## 1. Camadas e módulos

```
trico-croche/
├─ src/
│  ├─ core/            ← TS puro: sem DOM, sem armazenamento. 100% testável.
│  │  ├─ modelo.ts     tipos do documento (ModeloReceita, Secao, Regra…)
│  │  ├─ catalogo.ts   pontos por técnica, barras, categorias de fio, constantes calibráveis
│  │  ├─ calculos.ts   amostra, conversão cm→pts/carr, múltiplos, fio, índice de caimento
│  │  ├─ moldes.ts     registro de moldes + Retângulo (v1.0) + Raglan simples (v1.1)
│  │  └─ resumo.ts     texto copiável
│  ├─ storage/
│  │  ├─ repositorio.ts    interface RepositorioModelos + backup + migrações
│  │  ├─ indexeddb.ts      cópia local (IndexedDB) + fila de alterações a enviar
│  │  ├─ mesclagem.ts      decide, por modelo, o que vence (pura, testada)
│  │  ├─ nuvem.ts          cliente Supabase: login, baixar, enviar (trico_salvar)
│  │  └─ sincronizacao.ts  envia a fila, baixa a conta, aplica; status para a UI
│  ├─ config.ts           URL e chave pública do Supabase (vazia = só local)
│  ├─ ui/
│  │  ├─ App.tsx, rotas.ts      roteador por hash (#/, #/modelo/:id/setup|molde|resumo)
│  │  ├─ useModelo.ts           carrega + salva automaticamente (400 ms após cada alteração)
│  │  ├─ derivados.ts           gauge, caimento, molde e resumo calculados a cada render
│  │  ├─ novoModelo.ts          padrões do modelo novo e troca de técnica
│  │  ├─ telas/                 Home, ModeloLayout, Setup, Molde, Resumo
│  │  ├─ componentes/           CampoNumero, Escolha, Avisos, Simulador, TabelaConversao, EsquemaRetangulo
│  │  └─ estilos.css            celular primeiro, tema claro/escuro
│  └─ main.tsx                  monta o app e registra o service worker
├─ test/
└─ docs/
```

Regras de dependência: `ui → core`, `ui → storage`, `storage → core (tipos)`. O `core` não
importa nada de fora. Assim o mesmo núcleo serve a PWA, um futuro app nativo e testes.

**Stack:** Vite + React + TypeScript, `vite-plugin-pwa` (service worker e manifest). IndexedDB
sem biblioteca e estado com um hook próprio (`useModelo`), sem Zustand: um modelo aberto por vez
não pede mais que isso. Sem backend.

**Publicação:** o workflow do GitHub Pages (`.github/workflows/pages.yml`) roda os testes, faz o
build em `trico-croche/` e copia `dist/` para `_site/trico-croche/`. O Vite usa `base: './'`, então
o app funciona em qualquer subpasta, e o service worker fica restrito a `trico-croche/`, sem
interferir nos outros apps do site.

### Fluxo de dados

```
 UI (formulários) ──edita──▶ ModeloReceita (rascunho no store)
                                  │  debounce 500 ms
                                  ├──▶ repositorio.salvar()          (autosave, IndexedDB)
                                  ▼
                     core.gerarMolde(modelo) ──▶ SaidaMolde
                                  │               { secoes, regras, conversoes, avisos, instrucoes }
                                  ├──▶ aplicarSaida(modelo, saida)  (persiste secoes/regras)
                                  ├──▶ TabelaConversao / ListaAvisos (tela Molde)
                                  └──▶ gerarResumo() ──▶ CaixaResumo (tela Resumo)
```

O cálculo é síncrono e barato (microssegundos), então roda a cada alteração. Nada de
"botão calcular".

---

## 2. Árvore de telas e componentes

```
<App>                                   shell PWA, roteador, provider do repositório, tema
├─ HomeScreen                 /
│  ├─ BotaoNovoModelo                   cria modelo com padrões e abre o Setup
│  ├─ ListaModelos
│  │  └─ CartaoModelo                   nome · técnica · molde · "editado há 2 dias"
│  │     └─ MenuAcoes                   abrir · duplicar · exportar · excluir (confirma)
│  ├─ EstadoVazio                       "Crie seu primeiro modelo"
│  └─ MenuBackup                        exportar todos (.json) · importar
│
├─ ModeloLayout               /modelo/:id    (cabeçalho com nome editável + Stepper + autosave)
│  ├─ Stepper                           Setup → Molde → Resumo (navegação livre)
│  │
│  ├─ SetupScreen             /modelo/:id/setup
│  │  ├─ SeletorTecnica                 segmentado: Tricô | Crochê (troca catálogo e textos)
│  │  ├─ SecaoFioAgulha
│  │  │  ├─ CampoAgulha                 mm, com sugestões comuns (2 … 12)
│  │  │  ├─ SeletorEspessura            chips: Lace … Jumbo + "Não sei/Outro"
│  │  │  └─ DetalhesFio (recolhível)    TEX  ou  metros + gramas → TEX calculado
│  │  ├─ SecaoPonto
│  │  │  ├─ SeletorPonto                lista filtrada pela técnica, com descrição de cada ponto
│  │  │  ├─ PainelPontoFantasia         nome · legenda livre · múltiplo "de X + Y" · repetição vertical
│  │  │  └─ SeletorBarra (opcional)     sanfona 1x1 / 2x2 / liga / outra + altura (cm)
│  │  ├─ SecaoAmostra
│  │  │  ├─ FormAmostra                 largura · pontos · altura · carreiras · lavada? (padrão 10×10)
│  │  │  └─ LeituraGauge                "1,8 pts/cm · 2,4 carr/cm (18 × 24 em 10 cm)"
│  │  └─ SimuladorCaimento              quadradinho SVG + classe + confiança + aviso "estimativa"
│  │
│  ├─ MoldeScreen             /modelo/:id/molde
│  │  ├─ SeletorMolde                   cards: Retângulo (v1.0) · Raglan simples (v1.1) · "em breve"
│  │  ├─ FormMedidas                    gerado a partir de GeradorMolde.medidas
│  │  ├─ FormParametrosMolde            ourelas, barras, folgas…
│  │  ├─ TabelaConversao                medida → exato → escolhido → cm real → desvio
│  │  │  └─ EscolhaArredondamento       [44 pts = 24,4 cm] [48 pts = 26,7 cm]
│  │  ├─ ListaAvisos                    info / atenção / erro, ligados à seção
│  │  └─ EsquemaPeca                    SVG simples com as cotas (retângulo / pala em 4 partes)
│  │
│  └─ ResumoScreen            /modelo/:id/resumo
│     ├─ CaixaResumo                    <textarea readonly> com o texto de gerarResumo()
│     ├─ BotaoCopiar                    Clipboard API, com toast
│     ├─ BotaoCompartilhar              Web Share API (quando houver) · baixar .txt
│     └─ BotaoExportarJSON              backup só deste modelo
│
└─ compartilhados
   CampoNumero (aceita vírgula, unidade, mín/máx) · Aviso · Toast · DialogoConfirmacao · Chip
```

### Comportamentos que valem desde a v1

- **Autosave** com debounce; nada de "Salvar". O cartão na Home mostra a data de edição.
- **Validação suave:** campos vazios não travam a navegação; os avisos dizem o que falta
  (`medidas_faltando`).
- **Trocar a técnica** mantém amostra e medidas, troca o ponto para o padrão da técnica
  (meia / pb) e preserva o ponto fantasia se houver.
- **Simulador:** recalcula a cada tecla. Sem dados suficientes, mostra um quadrado neutro e o texto
  "Informe a espessura ou faça a amostra".
- **Acessibilidade:** o simulador também mostra a classe em texto; nada depende só de cor.

---

## 3. Simulador de caimento (componente)

Entrada: `indiceCaimento()` → `{ indice, classe, fonte, confianca }`. Desenho em SVG 120×120:

- grade de 6×6 "V" (tricô) ou "T" (crochê);
- espessura do traço ∝ diâmetro do fio; espaçamento ∝ `indice` (em `indice > 1,3` aparecem
  vãos; abaixo de 0,8 os laços se sobrepõem e escurecem);
- legenda: **Duro/fechado · Firme · Equilibrado · Solto · Esburacado**;
- selo de fonte: "pela amostra" (prevalece) ou "estimado pelo fio e agulha", com a confiança;
- sempre o aviso: *"Estimativa visual. A sua amostra real sempre prevalece."*

Fórmula em [FORMULAS.md §5](FORMULAS.md#5-índice-visual-de-caimento).

---

## 4. Modelo de dados

O documento completo está tipado em [`src/core/modelo.ts`](../src/core/modelo.ts). Visão geral:

```
ModeloReceita
├─ id, schemaVersion, nome, criadoEm, atualizadoEm
├─ tecnica: 'trico' | 'croche'
├─ fio: { categoria?, tex?, rotulo?: {metros, gramas}, nome?, composicao? }
├─ ferramenta: { diametroMm, tipo? }
├─ ponto: { codigo, fantasia?: {legenda, multiploPontos?, multiploCarreiras?, fatorAbertura?}, barra? }
├─ amostras: Amostra[]            ← separadas; v1 usa a principal (+ opcional a da barra)
├─ amostraPrincipalId
├─ tamanhos: [{id:'unico'}]        ← gancho multi-tamanho
├─ medidas: { [tamanhoId]: { largura, comprimento, pescoco, busto, … } }
├─ molde: { tipo, versao, params } ← gerador procedural da v1
├─ secoes: Secao[]                ← separadas; cada uma aponta para a sua amostra
├─ regras: Regra[]                ← separadas: montar · reto · aumento · diminuicao · divisao · arremate
├─ eventos?: EventoCarreira[]      ← v3: tabela carreira a carreira (compilada das regras)
└─ resultado?: { avisos, resumoTexto, geradoEm }   ← cache derivado, recalculável
```

Exemplo resumido (cachecol do `test/exemplos.ts`, após gerar):

```json
{
  "id": "m1", "schemaVersion": 1, "nome": "Cachecol canelado", "tecnica": "trico",
  "fio": { "categoria": "medio", "rotulo": { "metros": 200, "gramas": 100 } },
  "ferramenta": { "diametroMm": 5 },
  "ponto": {
    "codigo": "fantasia",
    "fantasia": { "nome": "Ponto canelado", "legenda": "C1: *2 m, 2 tr*, 2 m…", "multiploPontos": { "de": 4, "mais": 2 } },
    "barra": { "codigo": "sanfona_2x2", "alturaCm": 4 }
  },
  "amostras": [{ "id": "a1", "papel": "principal", "larguraCm": 10, "pontos": 18, "alturaCm": 10, "carreiras": 24, "lavadaBloqueada": true }],
  "amostraPrincipalId": "a1",
  "tamanhos": [{ "id": "unico", "rotulo": "Único" }], "tamanhoAtivoId": "unico",
  "medidas": { "unico": { "largura": 25, "comprimento": 160 } },
  "molde": { "tipo": "retangulo", "versao": 1, "params": { "ourelas": 1, "barra": { "onde": "inferior_superior" } } },
  "secoes": [
    { "id": "barra-inf", "papel": "barra",  "origem": "molde", "amostraId": "a1", "pontos": 44, "carreiras": 10, "…": "…" },
    { "id": "painel",    "papel": "painel", "origem": "molde", "amostraId": "a1", "pontos": 44, "carreiras": 364 },
    { "id": "barra-sup", "papel": "barra",  "origem": "molde", "amostraId": "a1", "pontos": 44, "carreiras": 10 }
  ],
  "regras": [
    { "id": "montar", "secaoId": "barra-inf", "tipo": "montar", "pontos": 44, "origem": "molde", "ordem": 0 },
    { "id": "barra-inf-reto", "secaoId": "barra-inf", "tipo": "reto", "carreiras": 10, "ponto": "barra" },
    { "id": "painel-reto", "secaoId": "painel", "tipo": "reto", "carreiras": 364, "ponto": "fantasia" },
    { "id": "barra-sup-reto", "secaoId": "barra-sup", "tipo": "reto", "carreiras": 10, "ponto": "barra" },
    { "id": "arremate", "secaoId": "barra-sup", "tipo": "arremate", "pontos": 44 }
  ]
}
```

### Decisões de modelagem e os ganchos

| Decisão | Por quê | Gancho para |
|---|---|---|
| `amostras[]` em vez de um único gauge, e `Secao.amostraId` | Barra, gola ou ponto diferente por seção têm gauge próprio | v2: seções com pontos diferentes |
| `secoes` e `regras` separadas da amostra e do molde | O molde *gera*; o documento *guarda*. Trocar a amostra regenera sem perder o resto | v2: editor que cria/edita seções e regras |
| `origem: 'molde' \| 'usuario'` e `travada` em cada regra | `aplicarSaida()` regenera o que é do molde e preserva o que o usuário fez | v2: ajuste manual sem ser apagado |
| `Regra.ritmos: [{aCadaCarreiras, vezes}]` | Representa "10× em toda volta, depois 23× a cada 2" sem listar carreira por carreira | v3: `EventoCarreira[]` é compilado daqui |
| `Secao.marcadores`, `simetria`, `geometria` (opcionais) | O raglan já usa marcadores e `simetria: espelho` na manga direita | v2: planta com marcadores, espelhamento e centralização |
| `tamanhos[]` + `medidas[tamanhoId]` | A v1 grava só `unico`; multi-tamanho vira só mais uma chave | v3: PP/P/M/G |
| `molde: {tipo, versao, params}` + registro `MOLDES` | Novo molde = novo arquivo que implementa `GeradorMolde`; a UI de medidas é gerada pela lista `medidas` | Moldes futuros sem mudar telas |
| `schemaVersion` + `MIGRACOES` | Dados ficam no aparelho por anos; migrações encadeadas na leitura | Toda evolução de schema |
| `resultado` é cache | Fonte da verdade são as entradas; o cache só acelera a Home | Sincronização futura (não conflita) |

### Persistência

- **Fonte da verdade: Supabase**, tabela `public.trico_modelos` (uma linha por modelo; o
  `ModeloReceita` inteiro em `documento jsonb`, com `nome`, `tecnica`, `molde` e
  `atualizado_em` ao lado para listar). Estrutura e regras em `supabase/schema.sql`.
- **Login** por e-mail e senha (Supabase Auth). O app só abre depois de entrar.
- **Cópia local** em IndexedDB (`modelos`, `fila`, `meta`): as telas leem sempre dela, então tudo
  funciona sem internet. Cada gravação entra na `fila` e é enviada depois (ver README).
- **Conflitos:** por modelo, a edição mais recente vence, no app (`mesclagem.ts`) e no banco
  (`trico_salvar`). Um modelo aberto em dois aparelhos ao mesmo tempo fica com a última edição.
- **Exclusão** é lógica (`excluido_em`), para propagar entre aparelhos.
- **Troca de conta:** a cópia local guarda o dono; sair ou entrar com outra conta apaga a cópia.
- O backup em arquivo (`ArquivoBackup`) continua disponível. Ao importar, um modelo com `id` já
  existente entra como cópia (“(importado)”), nunca apaga o que já está salvo.

---

## 5. Molde base na v1

**Decidido:** a **v1.0 sai com Retângulo/Painel** e o **Raglan top-down simples entra na
v1.1**, com o mesmo motor. As duas coisas já estão implementadas no núcleo; a diferença é o
esforço de UI e de validação com tricoteiras reais.

- **Retângulo** (cachecol, manta, frente/costas retas): largura e comprimento, ourelas, barra
  inferior ou inferior e superior, ponto fantasia com múltiplo. Se barra e corpo não fecham no
  mesmo número, gera a carreira de transição com aumentos ou diminuições distribuídos. As
  carreiras de cada parte saem pares por padrão.
- **Raglan simples:** decote, busto, braço, profundidade, axila e folgas. Divide em
  costas/manga/frente/manga (1/3, 1/6, 1/3, 1/6), calcula as voltas de aumento do corpo e das
  mangas **separadamente** (as mangas param antes) e o ritmo que cabe na profundidade. Fica
  de fora: carreiras encurtadas no decote, afinamento de manga, comprimento do corpo e tabela
  carreira a carreira (v2/v3).

---

## 6. Viável na v1 × risco de complexidade

### Viável direto na v1 (baixo risco)

| Item | Observação |
|---|---|
| Home, CRUD local, duplicar, autosave | IndexedDB + lista simples |
| Setup completo (técnica, fio híbrido, agulha, pontos, amostra) | Formulários; catálogo em `catalogo.ts` |
| Cálculo de `pts/cm` e `carr/cm` | Trivial e exato |
| Conversão cm → pontos/carreiras com arredondamento **visível** e candidatos | Pronto em `converter()` |
| Múltiplo do ponto fantasia + ourelas + barra, com aviso quando não fecha | Pronto (busca por candidatos, inclui caso incompatível) |
| Correntinha base do crochê | Pronto; convenção da subida é configurável no catálogo |
| Molde Retângulo | Pronto |
| Resumo copiável, baixar .txt, compartilhar | Clipboard e Web Share API |
| Backup/importação JSON | Essencial sem nuvem |
| PWA instalável e offline | `vite-plugin-pwa` |

### Viável com cuidado (risco médio)

| Item | Risco | Mitigação |
|---|---|---|
| **Simulador de caimento** | Parecer "científico" sem ser. As constantes são empíricas | Constantes isoladas em `CAIMENTO`, 5 classes largas, selo de confiança, aviso fixo; com amostra o índice usa a largura real do ponto. Calibrar com 10–20 amostras reais antes de lançar |
| **Seletor de espessura "Não sei/Outro"** | Sem dado não há estimativa | Cair para a amostra (comparação com a agulha, confiança baixa) ou ocultar o índice |
| **Raglan simples** | Proporções 1/3–1/6 não servem a todos os corpos; decote sem elevação nas costas | Lançar na v1.1, avisos de desvio de corpo/manga, texto "molde básico" |
| **Raglan em crochê** | Carreiras altas deixam o ritmo grosseiro | Aviso `raglan_croche`; deixar ajuste manual para a v2 |
| **Nomenclatura regional** | "ponto meia" e "ponto tricô" variam entre regiões e autoras | Convenção fixada (meia = jersey, tricô = liga), com descrição de cada ponto na UI; textos em catálogo (fácil trocar ou traduzir) |
| **Perda de dados locais** | Usuária limpa o navegador | `storage.persist()`, lembrete de backup após N edições |

### Alto risco. Fora da v1 (já é o escopo cortado)

| Item | Por que é caro |
|---|---|
| Editor geométrico/paramétrico ("planta com marcadores") | Geometria, edição por toque, restrições entre seções, desfazer/refazer |
| Espelhamento e centralização automática | Depende do editor; o modelo já tem `simetria` e `marcadores` |
| Top-down completo com tabela de eventos | Compilar regras → eventos por carreira, conflitos entre regras, várias peças em paralelo |
| Multi-tamanho | Toda a UI vira matriz; graduação entre tamanhos |
| Gráfico ponto a ponto / jacquard, PDF diagramado, voz/IA, nuvem | Produtos à parte |

### Armadilhas a evitar já na v1

1. **Não guardar só os números finais.** Guardar as entradas e recalcular; senão, mudar a amostra
   vira retrabalho manual.
2. **Não esconder o arredondamento.** Mostrar sempre o valor exato, o escolhido e o que ele dá em cm.
3. **Não acoplar fórmula à UI.** Tudo no `core`, com testes. É onde moram os bugs caros.
4. **Não deixar o múltiplo "sempre fechar" em silêncio.** Quando o ajuste muda a medida além de 3%,
   avisar.

---

## 7. Roteiro sugerido

| Fase | Conteúdo |
|---|---|
| **v1.0** ✅ | Home, Setup, simulador, Retângulo, Resumo, backup JSON, PWA (construída) |
| **v1.1** | Raglan top-down simples; amostra separada da barra na UI; calibrar o simulador |
| **v2** | Editor de seções (`geometria`, `marcadores`), espelhamento, regras manuais (`origem: 'usuario'`), afinamento de mangas |
| **v3** | Top-down completo, `EventoCarreira[]` (tabela carreira a carreira com contagem), multi-tamanho, PDF, nuvem opcional |
