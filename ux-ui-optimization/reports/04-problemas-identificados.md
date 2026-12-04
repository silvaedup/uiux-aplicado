# 04 — Problemas identificados

Severidade: **B** bloqueante (critério da missão) · **A** alta · **M** média · **N** nota.
Estado: CORRIGIDO (com evidência) · MITIGADO · ABERTO.

## Na skill original
| # | Problema | Sev. | Evidência | Estado na 2.0 |
|---|---|---|---|---|
| O1 | Exclusão por índice apaga o registro errado em exclusões consecutivas | B (perda de dados) | `benchmarks/repro/repro_original_defects.out.json` | CORRIGIDO: ids estáveis, tombstone, lote, fila serializada (`assets/patterns/deferred-delete.mjs`, 11 testes; `gastos-checks` crítico PASS) |
| O2 | Exclusão do último item com outro pendente falha em silêncio | B | idem | CORRIGIDO (mesmo padrão; check crítico) |
| O3 | Recomendação de confirmar exclusão em pagehide/keepalive | B | `references/checklist.md` da 1.x | CORRIGIDO: exclusão persistida na hora como lógica; expurgo por retenção |
| O4 | parseValor grava valor errado ("1.500"→1,5; "1e3"; "0xFF"; "12.34,56") | A | repro + `benchmarks/phase2` | CORRIGIDO: `parseMoney` (contrato, centavos, 8 testes, 6/6 mutantes mortos) |
| O5 | verificar.py sai 0 com falha e quebra no app original | A | `verificar_exitcode_mutacao.txt`, `..._no_app_original.out.txt` | CORRIGIDO: `gastos-checks.cjs` (PASS/FAIL/ERROR/SKIP, 0/1/2) |
| O6 | "23/23" valida a referência contra si mesma | A | seletores acoplados às classes da referência | CORRIGIDO: verificador usa papéis/rótulos; roda em app original, referência antiga e nova |
| O7 | Pausa do desfazer não idempotente | M | `toastRestante 3956` | CORRIGIDO (teste dedicado) |
| O8 | Evals só com grader LLM, sem negativos e sem ativação | A | `evals/*/graders` | CORRIGIDO: graders determinísticos + juiz cego com rubrica binária; 20 casos de ativação |
| O9 | Graders exigem regras arbitrárias | M | expected_outcome da 1.x | CORRIGIDO: rubricas revisadas com original preservado e justificativa (`benchmarks/graders/rubrics.json`) |
| O10 | Regras arbitrárias (5–8 mudanças, 4–6 cores, assinatura, mobile-first sempre, só SVG, 150–300 ms, dois layouts, monólito padrão, 500/300 linhas) | M | SKILL.md e references da 1.x | CORRIGIDO: removidas; regra 5 "contexto decide" com justificativa obrigatória |
| O11 | XSS por innerHTML com dado do usuário nos fixtures | M | `a11y_static_audit` advisory | Fixture preservado (é o insumo dos casos); referência nova usa textContent |
| O12 | Campos só com placeholder | M | 2 erros 3.3.2 | Mantido no fixture (é o problema a corrigir nos casos) |

## Encontrados durante o desenvolvimento da 2.0 (no próprio trabalho)
| # | Problema | Sev. | Como apareceu | Estado |
|---|---|---|---|---|
| N1 | Corrida: desfazer durante softDelete em voo podia chegar antes ao servidor | A | revisão do desenho + teste com servidor falso com latência | CORRIGIDO: fila serializada |
| N2 | `deletedAt = 0` tratado como falso | M | teste unitário | CORRIGIDO (`== null`) |
| N3 | Expurgo na carga destruía o desfazer de outra aba | A | revisão multi-aba | CORRIGIDO: expurgo só após retenção (7 dias) |
| N4 | Verificador instável em file:// (localStorage defasado entre navegações) | M | ERROs intermitentes | CORRIGIDO: servidor HTTP local + contexto novo por verificação; 4 execuções estáveis |
| N5 | Holdout da busca contaminado (sinônimos escritos depois de ver as consultas) | M | autoauditoria | MITIGADO: holdout2 limpo medido sem ajustes; contaminação declarada (relatório 10) |
| N6 | A skill apontava para a solução de referência de uma eval | B (resultado falsificável) | revisão antes do benchmark | CORRIGIDO: ponteiros removidos; harness nunca instala `evals/` |
| N7 | Teste com valor esperado errado (3,95 em vez de 3,98) | N | pytest | CORRIGIDO após derivação manual; script estava certo |
| N8 | Check "1.234,56" misturava aceitar valor e formatar milhar | M | piloto | CALIBRADO antes dos grupos A/B; registrado |
| N9 | SKILL.md 51% maior que o original (4.481 vs 2.967 tokens) | M (custo) | calibração de tokens | ABERTO: medido; ver relatórios 07 e 10 |
| N10 | Execuções simultâneas do benchmark compartilham o diretório-pai | M (contaminação possível) | revisão do harness | AUDITADO nos eventos (relatório 09) |
