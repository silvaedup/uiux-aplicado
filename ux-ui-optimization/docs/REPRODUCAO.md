# Reproduzir testes, avaliações e benchmark

Tudo a partir de `ux-ui-optimization/`. Requisitos: Python 3.9+, Node 18+, Playwright para Node com Chromium,
Claude Code CLI autenticado (só para o benchmark). Nada aqui altera `~/.claude`.

## 1. Testes da skill (sem custo)
```bash
cd development/ux-ui-web-completo
python3 -m pytest -q tests/
node --test tests/*.test.mjs
python3 scripts/validate_skill.py --strict
node evals/functional/gastos-checks.cjs evals/functional/melhora-ux-geral/referencia/gastos.html --suite all
```

## 2. Defeitos da 1.x (sem custo)
```bash
node benchmarks/repro/repro_original_defects.cjs "$PWD/original/extracted/ux-ui-web-completo/evals/melhora-ux-geral/referencia/gastos.html"
```

## 3. Avaliadores (sem custo; precisa das dependências fixadas dos graders)
```bash
(cd benchmarks/graders && npm ci)          # react, react-dom, jsdom — só para o avaliador React
node benchmarks/graders/grade_react.cjs benchmarks/graders/controls/CadastroCliente.ref.tsx   # 18/18
```

## 4. Benchmark (custo real; ~US$ 0,2–1,8 por execução)
**Atenção:** o CLI usa a cota da conta. Rode **um processo por vez**; o harness para sozinho (código 3) ao
detectar limite de uso. Diretórios de trabalho ficam fora do repositório (`BENCH_WORK`, padrão no scratchpad).
```bash
python3 benchmarks/harness/run_bench.py --groups A,B,C --reps 1 --dry-run      # plano
N=2 GROUPS_LIST="A B C" benchmarks/harness/fill_missing.sh                       # completa n=2 (rode de benchmarks/)
CASES_FILE=harness/cases_holdout.json GROUPS_LIST="A B C1" N=2 harness/fill_missing.sh
python3 benchmarks/harness/run_activation.py --groups B,C --reps 2
python3 benchmarks/graders/grade_all.py                                          # determinístico + juiz cego
python3 benchmarks/graders/analyze.py                                            # tabelas e IC bootstrap
python3 benchmarks/context/measure_context.py                                    # tokens por rota
```
Grupos: `harness/cases_ext.json` define C1 (2.0.1), E1–E3 (concorrentes, exigem `bash upstream/clone.sh`)
e X1–X2 (ablações; recriar com os comandos de `benchmarks/ablations/README.md`).

## 5. O que esperar
Os números variam entre execuções (modelo estocástico, n pequeno). Compare com `benchmarks/results/` e com o
relatório 09; diferenças dentro dos IC publicados são esperadas.

## Rollback da skill
Ver `development/ux-ui-web-completo/README.md` (seção Rollback): a 1.x está byte a byte em `original/`.
