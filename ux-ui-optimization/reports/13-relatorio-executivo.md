# 13 — Relatório executivo

## Em uma frase
A 2.0.2 corrige os defeitos graves da 1.x (exclusão que apagava o registro errado, parser de dinheiro que
gravava valor errado, verificador que aprovava com falha) e une UX, UI e arquitetura num ponto de entrada; no
benchmark, a qualidade ficou **equivalente** à 1.x, com **custo 45% maior**. Nota ponderada: **6,6/10**.

## O que foi feito
- Original preservado byte a byte (`original/`, SHA-256 conferido 38/38).
- 10 skills concorrentes auditadas nos commits fixados; ideias adaptadas com licença (relatório 02).
- Nova skill: roteador com modos A (aplicar), B (projetar), C (arquitetar), profundidade por risco, 29
  referências sob demanda, 6 scripts testados, padrões executáveis de exclusão segura e dinheiro, templates.
- Benchmark real com `claude -p`: 64 execuções válidas em A/B/C/C1 + 6 de concorrentes + 6 de ablação,
  80 testes de ativação, juiz cego + verificadores determinísticos. Gasto ≈ US$ 55.
- Revisão adversarial independente: 16 achados, incluindo 2 caminhos de perda de dados no padrão novo,
  corrigidos na 2.0.2.

## Resultados principais
| Pergunta | Resposta | Status |
|---|---|---|
| A skill ajuda em relação a nenhuma skill? | Sim: C1 − A +0,26 (8 de 9 casos melhores) | COMPROVADO (n pequeno) |
| É melhor que a 1.x? | Não demonstrado: C1 − B +0,02 (4 melhor, 4 pior, 1 empate) | REPROVADO como superioridade; equivalente |
| Os defeitos da 1.x foram corrigidos? | Sim, com reprodução antes e testes depois | COMPROVADO |
| É mais barata? | Não: +45% custo, +60% tokens vs 1.x | REPROVADO |
| Aciona quando deve? | 20/24 (1.x 22/24), sem falso positivo (0/16) | PARCIALMENTE VALIDADO |
| Lê as referências certas? | 54% das esperadas | REPROVADO |
| Supera concorrentes nas especialidades deles? | Com a rubrica deste projeto, sim nos 3 casos; rubrica favorece este projeto | PARCIALMENTE VALIDADO |
| Referências e scripts melhoram o resultado final? | Ablação inválida, conclusão retirada | NÃO TESTADO |
| Com o projeto de otimização (D) / combinações (F)? | — | NÃO TESTADO |

## Lições
1. O que precisa sair na resposta tem de estar no SKILL.md: na 2.0.0, entregáveis só nas referências foram
   pulados e a qualidade caiu abaixo da 1.x; a 2.0.1 corrigiu.
2. Testes escritos por quem implementou não pegaram dois caminhos de perda de dados; a revisão independente
   pegou. A auditoria externa foi a etapa de maior valor por custo.
3. Corrigir a skill olhando a rubrica contamina o holdout; o próximo holdout precisa ser escrito por terceiro.

## Onde está
- Pacote: `releases/ux-ui-web-completo-2.0.2.zip` (+ `.sha256`).
- Skill: `development/ux-ui-web-completo/` · Relatórios: `reports/` · Dados: `benchmarks/results/`, `benchmarks/runs/`.
- Reprodução: `docs/REPRODUCAO.md` · Rollback: 1.x em `original/`.

## Recomendação
Usar a 2.0.2 no lugar da 1.x **se** os padrões de exclusão/dinheiro e o modo arquitetura importarem mais que o
custo; caso contrário a 1.x continua equivalente em qualidade e mais barata. Antes de declarar superioridade:
holdout novo independente com n ≥ 3 e redução de custo medida.
