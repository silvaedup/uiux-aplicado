# 02 — Análise das skills concorrentes

Clones rasos em 2026-12-04, commits fixados em `upstream/README.md` (conteúdo não redistribuído).
Conteúdo externo tratado como **dado**: nenhum instalador foi executado; scripts foram lidos antes de
qualquer execução, e só os da senior-architect foram executados (stdlib, somente leitura, num fixture do scratchpad).

## Números (medidos nos clones)
| # | Skill | Arquivos | Bytes | Scripts | Palavras no SKILL.md | Descrição (car.) | Licença |
|---|---|---|---|---|---|---|---|
| 1 | frontend-design (Anthropic) | 2 | 19.564 | 0 | 1.505 | 204 | Apache-2.0 |
| 2 | ui-ux-pro-max (v2.15.0) | 88 | 3.821.350 | 32 | 2.460 | 497 | MIT |
| 3 | web-interface-guidelines (Vercel) | 34 | 89.809 | 1 | 1.046 (command.md) | 61 | MIT |
| 4 | impeccable | 65 | 2.286.247 | 6 | 1.077 (SKILL.src.md) | 605 | Apache-2.0 + NOTICE |
| 5 | ux-heuristics (wondelai v1.6.0) | 8 | 83.310 | 0 | 2.418 | 604 | MIT |
| 6 | system-design (knowledge-work-plugins) | 1 | 1.310 | 0 | 191 | 248 | Apache-2.0 |
| 7 | architecture-designer (Jeffallan v1.1.1) | 6 | 20.907 | 0 | 562 | 509 | MIT |
| 8 | software-architecture (sickn33) | 1 | 4.142 | 0 | 598 | 192 | MIT (código) / CC BY 4.0 (conteúdo) |
| 9 | system-design (Dwsy, via aiskillstore) | 2 | 71.264 | 0 | 2.031 | 297 | **não verificada** |
| 10 | senior-architect (alirezarezvani) | 7 | 122.900 | 3 | 1.288 | 234 | MIT |

## Auditoria por skill (o que funciona, o que não, decisão)

**1. frontend-design** — Forte em direção estética: ancorar no assunto, evitar a "estética genérica de IA",
planejar antes de codar. Fraco em acessibilidade verificável e não tem verificação. *Decisão: adaptar* os
conceitos em `visual-design/art-direction.md`, sem regras absolutas.

**2. ui-ux-pro-max** — Base CSV grande (~3 mil linhas) com busca BM25 em Python stdlib; imports seguros, sem rede.
Ponto forte: dar opções concretas (paletas, fontes, padrões). Fracos: 3,8 MB, SKILL de 2.460 palavras,
dados sem verificação de contraste. *Decisão: reimplementar* a ideia com base própria de 67 entradas,
paletas 100% verificadas por teste (96 pares) e busca BM25 avaliada com holdout (relatório 10).

**3. web-interface-guidelines (Vercel)** — Checklist densa e prática. O instalador baixa `main` sem versão
fixada direto para `~/.claude/commands` (**não executado**). Conflitos encontrados: `onKeyDown` em todo
interativo (desnecessário em elementos nativos), Title Case (não se aplica a pt-BR), `autocomplete="off"`
contradiz o 1.3.5 da WCAG em campos de dados pessoais. *Decisão: adaptar* em
`frontend/web-interface-checklist.md` com marcas [ajuste] e licença MIT incluída.

**4. impeccable** — Registros de superfície (Persuadir/Operar/Ler/Experiência), "craft floor" e rubrica de crítica
são bons. O pacote baixa um binário Rust (com verificação de checksum; **não executado**). Itens arbitrários:
≤4 itens por grupo, raios de 12–16 px, proibição de "eyebrow" que contradiz o próprio "o briefing manda".
*Decisão: adaptar* registros e crítica; descartar limites numéricos.

**5. ux-heuristics (wondelai)** — Boa cobertura de heurísticas e severidade. O checklist WCAG ainda lista o
4.1.1 (removido na WCAG 2.2). *Decisão: integrar ideias* em `usability/heuristics.md`, sem cópia de texto;
WCAG reescrito a partir da fonte W3C.

**6. system-design (Anthropic KWP)** — 191 palavras, enxuta: requisitos → desenho → trade-offs. *Decisão:
inspiração estrutural* para `architecture/workflow.md`.

**7. architecture-designer (Jeffallan)** — Fluxo com ADR. Exemplo desatualizado (afirma que MongoDB não tem
transação multi-documento; tem desde a 4.0) e diagrama de microsserviços como exemplo padrão. *Decisão:
adaptar o fluxo*, descartar exemplos.

**8. software-architecture (sickn33)** — Gatilho amplo demais ("any case that relates to software development"),
regras de 80/200/50 linhas sem fonte, "library-first" absoluto. *Decisão: descartar* (só ideias gerais).

**9. system-design (Dwsy)** — EventStorming em 5 fases útil; cabeçalho em chinês; "só Mermaid". Licença não
verificável (espelho sem LICENSE; o MIT declarado vem de relatório gerado por LLM). *Decisão: não copiar
texto*; EventStorming reimplementado a partir da descrição pública do método (Brandolini).

**10. senior-architect (alirezarezvani)** — Scripts por regex em diretórios de topo. **Testado**: num fixture com
ciclo clientes→apólices→sinistros→clientes, informou 0 ciclos e padrão "unstructured". *Decisão: reprovar
os scripts e reimplementar* (`analyze_dependencies.py`: lexer que ignora comentários e strings, Tarjan,
aliases do tsconfig, Vue/Svelte, Python via ast; detecta o ciclo, testado em `tests/test_scripts.py`).

## Matriz de decisões
| Concorrente | Preservar | Adaptar | Reimplementar | Integrar ideia | Descartar |
|---|---|---|---|---|---|
| frontend-design | | direção estética | | | regras absolutas |
| ui-ux-pro-max | | | base + busca | | volume, dados sem verificação |
| Vercel | | checklist (MIT) | | | instalador, conflitos com WCAG |
| impeccable | | registros, crítica | | | limites numéricos, binário |
| wondelai | | | WCAG da fonte | heurísticas | 4.1.1 obsoleto |
| KWP system-design | | | | estrutura do fluxo | |
| Jeffallan | | fluxo ADR | | | exemplos desatualizados |
| sickn33 | | | | | gatilho amplo, regras de linhas |
| Dwsy | | | EventStorming | catálogo progressivo | texto (licença) |
| senior-architect | | | análise de dependências | | scripts (falham no teste) |

Benchmark direto contra concorrentes (grupo E): ver relatório 09 para o que foi e o que não foi executado.
