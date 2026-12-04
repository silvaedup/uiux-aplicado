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

## Encontrados pela revisão adversarial independente (após o benchmark)
Revisor: agente separado (subagente com contexto próprio), instruído a procurar defeitos e afirmações sem base.
Cada achado foi verificado antes de aceito; os de código, reproduzidos com teste que falhava.

| # | Problema | Sev. | Estado |
|---|---|---|---|
| R1 | `deferred-delete`: `softDelete` lento que falha depois do prazo → expurgo apagava o item | B (perda de dados) | CORRIGIDO 2.0.2 (expurgo só de ids confirmados, dentro da fila; teste) |
| R2 | `localStorageStore.purgeExpired` apagava todas as exclusões lógicas (desfazer de outra aba) | B (perda de dados) | CORRIGIDO 2.0.2 (`retentionMs`; teste) |
| R3 | `undo` dizia sucesso quando nada era restaurado | A | CORRIGIDO 2.0.2 (erro visível; teste) |
| R4 | `parseMoney` aceitava "R$R$10", "10R$", "--10", "-R$-10"; `maxCents` inválido aceito | A | CORRIGIDO 2.0.2 (testes) |
| R5 | Relatório 06 marcava a exclusão segura como COMPROVADO com R1–R3 abertos | A (afirmação sem base) | CORRIGIDO no relatório |
| R6 | Ablações X1/X2 montadas com ponteiros quebrados sobre a 2.0.0 | A | Conclusão RETIRADA (relatório 10) |
| R7 | Holdout não independente da correção 2.0.1 (entrega mínima espelha tipos de critério das rubricas) | A | DECLARADO (relatório 09); não corrigível sem novo holdout |
| R8 | Custo da 2.0.1 omitido (+45% custo, +60% tokens vs 1.x) | A | CORRIGIDO (relatórios 07 e 09) |
| R9 | q misturava comportamento e formato; falhas em checks obrigatórios por grupo omitidas | M | CORRIGIDO (relatório 09) |
| R10 | SKILL.md: "leia sempre" contradizia "Rápido: sem referências" | M | CORRIGIDO 2.0.2 |
| R11 | Relatório 07: "rotas entre −39% e +9%" omitia rota +22,9%; descrição citada como 82 tokens (é 380) | M | CORRIGIDO |
| R12 | Estatística: IC bootstrap com n=2 degenerado; sem correção para comparações múltiplas | M | DECLARADO (descritiva) |
| R13 | `a11y_static_audit` não detectava `input type=image` sem alt e `role=button` sem tabindex | M | CORRIGIDO 2.0.2 (teste) |
| R14 | Contagem de referências errada (27; são 29), versão e nome do ZIP desatualizados | N | CORRIGIDO |
| R15 | `judge_agreement.json` com ids truncados; ativação sem marcação de versão do corpo | N | CORRIGIDO (script `judge_agreement.py`; campo `skill_version`) |
| R16 | Sessão aninhada rodou `rm -rf` fora do diretório de trabalho | M | DECLARADO (relatório 11) |
