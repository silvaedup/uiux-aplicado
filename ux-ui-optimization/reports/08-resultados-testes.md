# 08 — Resultados de testes

## Testes unitários e de integração da skill
| Suíte | Comando | Resultado |
|---|---|---|
| Scripts Python | `python3 -m pytest -q tests/` | **40/40** |
| Padrões JS + browser_audit | `node --test tests/*.test.mjs` | **27/27** (money 10, deferred-delete 14, browser_audit 3) — 2.0.2, após a revisão adversarial |
| Mutação do parser monetário | `benchmarks/phase2` / testes | 6/6 mutantes mortos |
| Estrutura | `python3 scripts/validate_skill.py --strict` | 0 erros, 0 avisos |

## Validade dos avaliadores (os avaliadores também foram testados)
| Avaliador | Controle positivo | Controle negativo | Observações |
|---|---|---|---|
| `gastos-checks.cjs` | referência nova 25/25 (estável em 4 execuções) | app original 5/25 (2 críticos); referência 1.x com 2 críticos | Calibração no piloto (aceitar vs formatar milhar) antes dos grupos A/B |
| `grade_react.cjs` | referência 18/18 | original 7/18 (4 críticos) | 2 correções durante o benchmark: `requestAnimationFrame` ausente e regex de mensagem estreita (falso negativo); controles revalidados após cada correção |
| `browser_audit.cjs` | 8/8 defeitos plantados detectados | referência sem falso positivo | — |
| `a11y_static_audit.py` | 9 tipos de achado detectados | página limpa sem erro | — |
| Juiz LLM (sonnet, cego, rubrica binária) | — | — | Concordância consigo mesmo em reavaliação: **92,7%** (89/96 critérios, 12 execuções do holdout); 6 das 7 divergências em critérios subjetivos do checkout |

## Evals preservadas da 1.x
Os 7 casos originais foram mantidos com prompt e arquivos idênticos (`benchmarks/harness/cases.json` gerado
dos `prompt.md`). O expected_outcome original de cada um está preservado em `benchmarks/graders/rubrics.json`
junto com a rubrica revisada e a justificativa de cada mudança.

## Novos casos
- 2 casos de **holdout pré-registrados** (commit `5ace448`, antes da correção 2.0.1): SaaS veterinário (arquitetura multi-tenant) e checkout de assinatura (design com pagamento).
- 20 casos de **ativação/roteamento** (12 devem acionar, 8 não): ver seção abaixo.

## Ativação e roteamento
Ver relatório 09, seção "Ativação" (preenchida com os dados finais).

## Limitações
- n=2 por célula (C1 tem 4 células com n=1: erro-formulario, exclusao, melhora-ux, react); IC degenerados, estatística descritiva; ver relatório 09.
- Os testes da 2.0.0/2.0.1 passavam com 2 caminhos de perda de dados no padrão de exclusão: a suíte não cobria
  falha tardia nem expurgo multi-aba. Achados pela revisão adversarial (relatório 04, R1–R2), não pelos testes.
- Juiz de modelo único; a concordância mede estabilidade, não acerto. Critérios determinísticos (navegador,
  render React) não dependem do juiz.
- O caso React satura (A, B e C passam 18/18 no comportamento): não discrimina versões.
