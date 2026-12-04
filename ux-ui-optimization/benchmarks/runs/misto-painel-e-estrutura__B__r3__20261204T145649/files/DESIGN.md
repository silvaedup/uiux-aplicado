# DESIGN.md: Painel de sinistros abertos

> Status: proposta. Ainda não há código nem stack definida no repositório.
> Suposições marcadas com **(S)** devem ser confirmadas com a equipe.

## Público e tarefa

- **Quem usa:** analistas de sinistro (uso diário, várias horas, desktop) e supervisores (visão da equipe, redistribuição). **(S)**
- **Pergunta que o painel responde:** "o que precisa da minha ação agora?"
- **Caminho mínimo:** abrir o painel → já vem em "Meus sinistros", ordenado por prazo → clicar na linha → detalhe.
- **Dispositivo:** desktop primeiro (1280–1920 px). Em telas estreitas a tabela vira lista de cartões, sem rolagem horizontal em 320 px.

## Modelo de status (o que é "aberto")

Aberto = qualquer status antes de **Encerrado**. O nome que aparece na tela é o que a equipe usa no dia a dia: **(S)**

| Status | Ícone | Quem age |
|---|---|---|
| Novo (sem responsável) | `inbox` | supervisor |
| Em análise | `search` | analista |
| Aguardando documentos | `file-clock` | segurado |
| Aguardando perícia/vistoria | `clipboard-check` | perito |
| Aprovado: aguardando pagamento | `banknote` | financeiro |
| Reaberto | `rotate-ccw` | analista |

Status é sempre **texto + ícone**; a cor só reforça (WCAG 1.4.1).
"Quem age" ajuda a separar o que está parado *comigo* do que está parado *com terceiros*.

## Layout

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Sinistros abertos                                   [Exportar CSV]       │
│ [Meus 23] [Da equipe 184] [Prazo vencendo 7] [Sem responsável 12]        │  ← visões salvas (abas)
├──────────────────────────────────────────────────────────────────────────┤
│ [🔍 Nº sinistro, apólice ou CPF ]  Status ▾  Ramo ▾  Responsável ▾       │
│ Abertura ▾  Prazo ▾                                                      │
│ Filtros: Status: Aguardando documentos ✕ · Ramo: Auto ✕   Limpar filtros │
├──────────────────────────────────────────────────────────────────────────┤
│ 184 sinistros · ordenado por prazo ▾                                     │
│ Nº          Segurado        Ramo   Status            Resp.   Prazo    Valor est. │
│ SIN-2026-08812 Maria S.     Auto   ⏳ Aguard. docs   Ana    ▓▓▓▓░ 2d   R$ 18.450,00 │
│ SIN-2026-08790 Pedro A.     Resid. 🔍 Em análise     Ana    ▓▓▓▓▓ venceu há 1d │
│ ...                                                                      │
│                                          ‹ Anterior  1–50 de 184  Próxima › │
└──────────────────────────────────────────────────────────────────────────┘
```

Opções comparadas:
1. **Tabela densa com visões salvas** (escolhida): a equipe compara e varre dezenas de linhas; tabela é o formato certo para isso.
2. Kanban por status: bom para ver gargalo, ruim com 150+ itens e para ordenar por prazo. Fica como visão futura para supervisor.

Detalhe abre em **rota própria** (`/sinistros/:id`), não modal: dá para abrir em nova aba e compartilhar link. Voltar preserva filtros, página e rolagem.

## Elemento-assinatura: régua de prazo

Cada linha mostra uma barra curta com o tempo consumido do prazo (SLA regulatório ou interno) e o texto "faltam 2 dias" / "venceu há 1 dia". É o dado que mais decide prioridade num balcão de sinistros, então ganha o destaque. Texto sempre presente; a barra é reforço.

## Plano visual

| Token | Valor | Função | Contraste |
|---|---|---|---|
| `--bg` | `#F5F6F4` | fundo | — |
| `--surface` | `#FFFFFF` | tabela, painéis | — |
| `--text` | `#1D2421` | texto principal | 15,8:1 em surface · 14,6:1 em bg |
| `--muted` | `#5A6460` | texto secundário | 6,1:1 em surface · 5,7:1 em bg |
| `--brand` | `#1F5F5B` | ação primária, aba ativa | 7,4:1 em surface · 6,8:1 em bg |
| `--danger` | `#B42318` | prazo vencido | 6,6:1 em surface · 6,1:1 em bg |
| `--warning` | `#8A5A00` | prazo < 20% | 5,9:1 em surface · 5,5:1 em bg |
| `--focus` | `#1F5F5B` anel 2 px + offset 2 px | foco | ≥ 3:1 |

Contrastes calculados pela fórmula WCAG 2.x (todos ≥ 4,5:1). Medir de novo se a paleta mudar.

- **Tipografia:** IBM Plex Sans (interface) e IBM Plex Mono só para nº de sinistro/apólice. Escala 13 / 14 / 16 / 20 / 24. Valores com `font-variant-numeric: tabular-nums`, alinhados à direita, formato `R$ 18.450,00`.
- **Espaçamento:** 4 / 8 / 12 / 16 / 24 / 32. Linha da tabela 44 px (densa, mas alvo confortável).
- **Raios:** 4 px (controles) e 8 px (painéis). Uma sombra só, para menus.
- **Ícones:** Lucide.

## Estados obrigatórios da lista

| Estado | O que mostrar |
|---|---|
| Carregando (1ª vez) | esqueleto de 8 linhas; após 400 ms, sem spinner de tela cheia |
| Recarregando ao filtrar | manter linhas antigas esmaecidas + barra fina no topo (não piscar vazio) |
| Vazio, sem filtro | "Nenhum sinistro aberto com você. Veja os sem responsável." + link |
| Vazio por filtro | "Nenhum sinistro com esses filtros." + botão **Limpar filtros** |
| Erro | "Não foi possível carregar os sinistros. Tentar de novo" — filtros mantidos |
| Parcial (ex.: contagens das abas falharam) | lista funciona; contagem mostra "—" |
| Sem permissão | mensagem com quem procurar, não tela em branco |

## Comportamento

- Filtros, ordenação e página ficam **na URL** (`?visao=meus&status=aguard_docs&ramo=auto&pagina=2`): link compartilhável e "voltar" funciona.
- Busca com debounce de 300 ms; Enter busca na hora.
- Contador de resultados é região `aria-live="polite"`.
- Tabela semântica (`<table>`, `<th scope="col">`, `aria-sort` no cabeçalho ordenado). Linha inteira clicável **e** o nº do sinistro é um link real (teclado e "abrir em nova aba").
- CPF mascarado na lista (`***.456.789-**`); completo só no detalhe, para quem tem permissão (LGPD).

## O que evitar

- Status só por cor; badges coloridos demais (no máximo vermelho = vencido, âmbar = perto de vencer).
- Paginação/filtragem no cliente carregando tudo (ver ADR 0001).
- Cards dentro de cards, KPIs gigantes no topo: a lista é o produto.
- Filtros "avançados" escondidos que mudam o resultado sem aparecer nos chips.
