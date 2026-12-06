# Registro do ambiente e das dependências

**Como foi obtido:** comandos de versão executados em 2026-12-06 no mesmo contêiner da sessão de
desenvolvimento (abaixo), mais os campos gravados pelo próprio CLI nos eventos das execuções do benchmark.
O registro não foi feito no início do trabalho (2026-12-04); as versões do sistema abaixo são as do momento da
captura. A versão do CLI durante o benchmark vem dos eventos e é a que vale para os resultados.

## Sistema (capturado em 2026-12-06)
| Item | Versão |
|---|---|
| SO | Ubuntu 24.04.5 LTS, Linux 6.18.44 x86_64 (contêiner em nuvem) |
| Python | 3.13.18 (pytest 9.1.1; PyYAML 6.0.3 presente, opcional) |
| Node | 22.23.5 (npm 10.9.9) |
| Playwright (Node) | 1.63.0, Chromium build 1243 em `/opt/pw-browsers` (pré-instalado; nada instalado pelo projeto) |
| TypeScript (global) | 6.0.2 — usado só por `benchmarks/graders/grade_react.cjs` (`transpileModule`) |
| Claude Code CLI | 2.1.337 na captura |
| git 2.43.0 · Info-ZIP 3.0 | empacotamento |

## Durante o benchmark (dos eventos `init` em `benchmarks/runs/*/events.jsonl`)
| Item | Valor |
|---|---|
| Claude Code CLI | 2.1.336 em 66 execuções, 2.1.337 em 10 (atualização do contêiner no meio do benchmark) |
| Modelo avaliado | modelo padrão da conta, o mesmo nas 76 execuções válidas (identificador no evento `init`) |
| Juiz | `--model sonnet`, sem ferramentas, com `--json-schema` (campo `model` em cada `judge.json`) |
| Ferramentas permitidas | Read, Glob, Grep, Skill, Write, Edit, Bash; `--strict-mcp-config`; `acceptEdits`; ≤ 40 turnos; ≤ US$ 4 |

## Dependências do projeto
| Onde | Dependência | Versão | Por quê |
|---|---|---|---|
| Skill | nenhuma obrigatória | — | scripts Python só com biblioteca padrão; Playwright usado se já existir |
| `benchmarks/graders/` | react, react-dom, jsdom | 18.3.1, 18.3.1, 25.0.1 (`package-lock.json`) | renderizar o componente do caso React |
| `original/` (auditoria) | playwright (Python) | 1.63.0 em venv descartável | executar o `verificar.py` original; venv não preservado |

## Não registrado
- Hash da skill instalada em cada execução: o `meta.json` guarda só o caminho de origem. A versão é inferida
  pelo grupo e pelo horário (2.0.0 = commit `5ace448`; 2.0.1 = `ff5387c`). As primeiras execuções C (antes de
  14:58 UTC de 2026-12-04) rodaram sem o `README.md` da skill, adicionado no commit `e5acee4`.
