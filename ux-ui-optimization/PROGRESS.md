# PROGRESS — ux-ui-web-completo 2.0

Ponto seguro de retomada: ver "Próximas ações". Tudo versionado no branch `claude/ux-ui-web-completo-2.0-4sbhen`.

## Fases
| Fase | Estado | Evidência |
|---|---|---|
| 0 Preservação e inventário | concluída | `original/` (zip + SHA-256 + inventory.tsv) |
| 1 Auditoria das 10 concorrentes | concluída (texto do relatório em andamento) | `upstream/README.md`, `reports/02` |
| 2 Correção dos defeitos | concluída | `benchmarks/repro/`, `benchmarks/phase2/`, `development/.../tests/` |
| 3–11 Nova skill | concluída (2.0.0) | `development/ux-ui-web-completo/` |
| 12 Avaliações | concluída (infra) | `development/.../evals/` |
| 13 Benchmark | em andamento | `benchmarks/runs/`, `benchmarks/results/` |
| 14–16 Critérios, revisão, entregáveis | pendente | `reports/`, `releases/` |

## Decisões
- Testes de navegador em Node + Playwright 1.63 (já instalado); Python Playwright não está instalado globalmente.
  O `verificar.py` original foi executado num venv descartável no scratchpad (playwright==1.63.0 + navegador já existente).
- Exclusão: lógica e persistida na hora (tombstone/soft delete), IDs estáveis, prazo único controlado pelo
  controlador, pausa idempotente, operações serializadas. Nada depende de pagehide/beforeunload/keepalive.
- Dinheiro: centavos inteiros, contrato `{ok, cents} | {ok:false, code, message}`, rejeita ambíguo.
- Verificador comportamental com seletores acessíveis, níveis critical/required/extra, exit 0/1/2, origem HTTP local
  e contexto novo por verificação (file:// gerava leitura defasada do localStorage — causa diagnosticada).

## Testes executados
- `node --test tests/*.test.mjs` → 19/19 (money 8, deferred-delete 11). Mutação do parser: 6/6 mutantes mortos.
- `gastos-checks.cjs`: nova referência 24/24 (4 execuções estáveis); referência original 19/24 com 2 críticos
  (exclusão do item errado); app original 5/24.

## Incidentes do benchmark
- 15:03 UTC: limite de uso de 5 h da conta (compartilhado com esta sessão) esgotado por 5 processos paralelos.
  46 execuções e 46 testes de ativação falharam sem resultado; movidos para `benchmarks/runs_invalid/` (não usados).
  Correções: harness para ao detectar o limite (código 3); execução sequencial; meta reduzida a n=2 por caso/grupo.
- 16:35 UTC: `fill_missing.sh` usou a variável `GROUPS` (especial do bash) → 2 execuções rotuladas grupo "0";
  descartadas em `benchmarks/runs_discarded/`, script corrigido.
- Avaliador React: `requestAnimationFrame` ausente no global e regex de mensagem de erro estreita (falso negativo);
  corrigidos antes da avaliação final; controles +/− revalidados (18/18 e 7/18).

## Bloqueios
- Licença do Dwsy/agent não verificável (repositório fora do escopo GitHub desta sessão).

## Reprodução
```bash
cd development/ux-ui-web-completo && node --test tests/*.test.mjs
node evals/functional/gastos-checks.cjs evals/functional/melhora-ux-geral/referencia/gastos.html
node ../../benchmarks/repro/repro_original_defects.cjs "$PWD/../../original/extracted/ux-ui-web-completo/evals/melhora-ux-geral/referencia/gastos.html"
```

## Próximas ações
1. Completar A/B/C com n=2 (`N=2 benchmarks/harness/fill_missing.sh`), avaliar (`graders/grade_all.py`), analisar (`graders/analyze.py`).
2. Completar ativação (34/80 válidas), E2/E3 e ablações X1/X2 se o limite permitir.
3. Relatórios 07–10, 12, 13; ZIP em `releases/`.
