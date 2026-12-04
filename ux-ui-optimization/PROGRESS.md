# PROGRESS — ux-ui-web-completo 2.0

Ponto seguro de retomada: ver "Próximas ações". Tudo versionado no branch `claude/ux-ui-web-completo-2.0-4sbhen`.

## Fases
| Fase | Estado | Evidência |
|---|---|---|
| 0 Preservação e inventário | concluída | `original/` (zip + SHA-256 + inventory.tsv; 38/38 conferidos no fim) |
| 1 Auditoria das 10 concorrentes | concluída | `upstream/README.md`, `reports/02`, `reports/03` |
| 2 Correção dos defeitos | concluída | `benchmarks/repro/`, `benchmarks/phase2/`, `development/.../tests/` |
| 3–11 Nova skill | concluída (2.0.0 → 2.0.1 → 2.0.2) | `development/ux-ui-web-completo/`, `CHANGELOG.md` |
| 12 Avaliações | concluída | `evals/`, `benchmarks/graders/` |
| 13 Benchmark | concluída no limite de uso (D e F NÃO TESTADOS; ablação retirada) | `benchmarks/runs/`, `benchmarks/results/`, `reports/09`, `reports/10` |
| 14 Critérios | concluída | `reports/12` (nota 6,6/10) |
| 15 Revisão adversarial | concluída (subagente independente; 16 achados) | `reports/04` R1–R16 |
| 16 Entregáveis | concluída | `releases/ux-ui-web-completo-2.0.2.zip` + `.sha256`, `reports/01–13`, `docs/REPRODUCAO.md` |

## Decisões
- Testes de navegador em Node + Playwright 1.63 (já instalado); Python Playwright não está instalado globalmente.
  O `verificar.py` original foi executado num venv descartável no scratchpad (playwright==1.63.0 + navegador já existente).
- Exclusão: lógica e persistida na hora (tombstone/soft delete), IDs estáveis, prazo único controlado pelo
  controlador, pausa idempotente, operações serializadas. Nada depende de pagehide/beforeunload/keepalive.
- Dinheiro: centavos inteiros, contrato `{ok, cents} | {ok:false, code, message}`, rejeita ambíguo.
- Verificador comportamental com seletores acessíveis, níveis critical/required/extra, exit 0/1/2, origem HTTP local
  e contexto novo por verificação (file:// gerava leitura defasada do localStorage — causa diagnosticada).

## Testes executados (2.0.2)
- `node --test tests/*.test.mjs` → 27/27 (money 10, deferred-delete 14, browser_audit 3). Mutação do parser: 6/6 (2.0.0).
- `pytest tests/` → 40/40. `validate_skill.py --strict` → 0. `gastos-checks` referência → 25/25.
- ZIP instalado num projeto temporário: mesmos resultados (1 teste pula por depender de `original/`).

## Incidentes do benchmark
- 15:03 UTC: limite de uso de 5 h da conta (compartilhado com esta sessão) esgotado por 5 processos paralelos.
  46 execuções e 46 testes de ativação falharam sem resultado; movidos para `benchmarks/runs_invalid/` (não usados).
  Correções: harness para ao detectar o limite (código 3); execução sequencial; meta reduzida a n=2 por caso/grupo.
- 16:35 UTC: `fill_missing.sh` usou a variável `GROUPS` (especial do bash) → 2 execuções rotuladas grupo "0";
  descartadas em `benchmarks/runs_discarded/`, script corrigido.
- Avaliador React: `requestAnimationFrame` ausente no global e regex de mensagem de erro estreita (falso negativo);
  corrigidos antes da avaliação final; controles +/− revalidados (18/18 e 7/18).

- Revisão adversarial: 2 caminhos de perda de dados no `deferred-delete` (2.0.0–2.0.1), não pegos pela suíte;
  corrigidos na 2.0.2 com testes que falhavam antes. Relatórios 06, 07, 09, 10, 11 corrigidos (relatório 04, R5–R16).

## Bloqueios
- Licença do Dwsy/agent não verificável (repositório fora do escopo GitHub desta sessão): nenhum texto copiado.
- Grupo D: projeto de otimização do usuário não existe no ambiente.
- Limite de uso da conta: impediu n ≥ 3, combinações (F) e ablação refeita.

## Reprodução
```bash
cd development/ux-ui-web-completo && node --test tests/*.test.mjs
node evals/functional/gastos-checks.cjs evals/functional/melhora-ux-geral/referencia/gastos.html
node ../../benchmarks/repro/repro_original_defects.cjs "$PWD/../../original/extracted/ux-ui-web-completo/evals/melhora-ux-geral/referencia/gastos.html"
```

## Próximas ações (fora desta entrega)
1. Holdout novo escrito por terceiro, n ≥ 3, B vs 2.0.2.
2. Reduzir custo (verificação proporcional ao risco; mapa compacto) e medir.
3. Descrição com vocabulário de arquitetura sem interface; medir ativação.
4. Refazer ablação sobre a versão entregue (SKILL.md sem ponteiros), n ≥ 3.

Ponto seguro de retomada: commit mais recente do branch; tudo acima está versionado.
