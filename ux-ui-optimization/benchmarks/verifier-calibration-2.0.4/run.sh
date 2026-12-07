#!/usr/bin/env bash
# Calibração do verificador da 2.0.4 (espera de estabilidade) nos apps de controle. Rode de ux-ui-optimization/.
set -u
V=development/ux-ui-web-completo/evals/functional/gastos-checks.cjs
O=benchmarks/verifier-calibration-2.0.4
while IFS=: read -r n f; do
  node "$V" "$f" --suite all --json "$O/$n.json" > "$O/$n.txt" 2>&1; echo "$n exit=$?"
done <<'LIST'
app-original:original/extracted/ux-ui-web-completo/evals/melhora-ux-geral/files/gastos.html
referencia-1.x:original/extracted/ux-ui-web-completo/evals/melhora-ux-geral/referencia/gastos.html
referencia-2.0.2:versions/2.0.2/ux-ui-web-completo/evals/functional/melhora-ux-geral/referencia/gastos.html
referencia-2.0.3:versions/2.0.3/ux-ui-web-completo/evals/functional/melhora-ux-geral/referencia/gastos.html
referencia-2.0.4:development/ux-ui-web-completo/evals/functional/melhora-ux-geral/referencia/gastos.html
LIST
