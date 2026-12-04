# 06 — Melhorias implementadas

Cada item: o que mudou, onde, e a evidência. Status conforme a missão.

| # | Melhoria | Onde | Evidência | Status |
|---|---|---|---|---|
| 1 | Exclusão segura: ids estáveis, exclusão lógica persistida na hora, lote com relógio único, pausa idempotente, fila serializada contra respostas fora de ordem, falha de servidor reverte, expurgo por retenção (multi-aba) | `assets/patterns/deferred-delete.mjs`, `usability/destructive-actions.md` | 11 testes (`tests/deferred-delete.test.mjs`): consecutivas, simultâneas, desfazer lote, duplicadas, fora de ordem, falha ao excluir/restaurar/expurgar, prazo, pausa dupla, item certo | COMPROVADO |
| 2 | Entrada monetária com contrato | `assets/patterns/money.mjs`, `frontend/money-and-numbers.md` | 8 testes (todas as entradas da missão + propriedade); mutação 6/6 | COMPROVADO |
| 3 | Verificador comportamental do app de gastos | `evals/functional/gastos-checks.cjs` | Referência nova 25/25 (estável); referência 1.x com 2 críticos; app original 5/25 | COMPROVADO |
| 4 | Referência nova do gastos.html (migração do formato antigo, tombstones, toast acessível, foco, erro no campo) | `evals/functional/melhora-ux-geral/referencia/` | `gastos-checks` 25/25; `a11y_static_audit` 0 achados; `browser_audit` 0 falhas | COMPROVADO |
| 5 | Roteador com modos combináveis, profundidade por risco, registro e mapa de carregamento | `SKILL.md` | `validate_skill.py` 0 erros; ativação e roteamento medidos (relatório 08) | ver 08/09 |
| 6 | 27 referências modulares, incluindo WCAG 2.2 classificada, frameworks, multi-tenant, segurança, desempenho, pesquisa | `references/` | Revisão contra fontes (SOURCES.md); conteúdo textual | PARCIALMENTE VALIDADO (efeito medido só nos casos do benchmark) |
| 7 | Regras arbitrárias removidas; "contexto decide" com justificativa | `SKILL.md` regra 5 | Diferença 1.x→2.0; rubricas revisadas | COMPROVADO (presença/ausência no texto) |
| 8 | `contrast_check.py` | `scripts/` | Valores de referência (21, 4,54, 4,48, 3,98 derivado à mão), limiar sem arredondamento, entradas inválidas | COMPROVADO |
| 9 | `a11y_static_audit.py` | `scripts/` | 7 tipos de erro detectados em testes; página limpa sem erro; 2 erros reais no app original | COMPROVADO |
| 10 | `browser_audit.cjs` | `scripts/` | Página com 8 defeitos plantados: 8 detectados; referência: 0 falsos positivos | COMPROVADO (nos defeitos plantados) |
| 11 | `analyze_dependencies.py` | `scripts/` | Ciclo detectado em JS/TS e Python, imports falsos em comentário/string/regex ignorados, alias do tsconfig, Vue, regras de camada, saída Mermaid | COMPROVADO |
| 12 | `search_knowledge.py` + base de 67 entradas | `scripts/`, `knowledge/` | Holdout limpo P@1 0,600 vs 0,400 substring; paletas 96/96 pares AA | PARCIALMENTE VALIDADO (ajuda, erra com paráfrase) |
| 13 | `validate_skill.py` | `scripts/` | Detectou 3 templates ausentes de verdade; testes de nome, descrição > 1024, link quebrado, órfã | COMPROVADO |
| 14 | Templates PRODUCT, DESIGN, AUDIT, ADR, ARCHITECTURE | `templates/` | Citados pelas referências; validador sem links quebrados | COMPROVADO (existência) |
| 15 | Avisos de terceiros e licenças | `THIRD_PARTY_NOTICES.md`, `licenses/` | Copyrights copiados dos LICENSE originais | COMPROVADO |
| 16 | Evals: rubricas binárias com original preservado, juiz cego, graders determinísticos (navegador, render React), 20 casos de ativação | `benchmarks/graders/`, `evals/activation/` | Controles +/− do avaliador React (18/18 vs 7/18) | COMPROVADO (validade dos avaliadores) |
| 17 | Correções de segurança no avaliador | `gastos-checks.cjs` | Demonstração antes/depois (relatório 11) | COMPROVADO |

Testes atuais: `pytest` 39/39, `node --test` 22/22, `validate_skill.py --strict` 0 achados.
