#!/usr/bin/env bash
# Completa até N execuções válidas por (caso, grupo), sequencialmente. Para no limite de uso (código 3).
# Atenção: não usar a variável GROUPS (especial do bash: ids de grupo do usuário).
N=${N:-2}
GRPS=${GROUPS_LIST:-"A B C"}
CASES_FILE=${CASES_FILE:-harness/cases.json}
ONLY=${ONLY_CASES:-}
for c in $(python3 -c "import json;print(' '.join(x['id'] for x in json.load(open('$CASES_FILE'))['cases']))"); do
  [ -n "$ONLY" ] && [[ " $ONLY " != *" $c "* ]] && continue
  for g in $GRPS; do
    have=$(ls -d runs/${c}__${g}__r* 2>/dev/null | wc -l)
    for ((i=have+1; i<=N; i++)); do
      python3 harness/run_bench.py --cases "$CASES_FILE" --only "$c" --groups "$g" --reps 1 --rep-start $((i+10)) --budget 4 --total-cap 5
      [ $? -eq 3 ] && { echo "PARADO POR LIMITE"; exit 3; }
    done
  done
done
echo "COMPLETO"
