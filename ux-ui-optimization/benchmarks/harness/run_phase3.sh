#!/usr/bin/env bash
# Fase 3: completa ativação, concorrentes E2/E3, ablações X1/X2. Sequencial; para no limite de uso.
set -u
python3 harness/run_activation.py --groups B,C --reps 2 --resume results/activation_valid_part1.json || { echo "PARADO ativação"; exit 3; }
echo "ATIVACAO COMPLETA"
CASES_FILE=harness/cases_ext.json GROUPS_LIST="E2" N=2 ONLY_CASES="arquitetura-corretora" harness/fill_missing.sh || exit 3
CASES_FILE=harness/cases_ext.json GROUPS_LIST="E3" N=2 ONLY_CASES="melhora-ux-geral" harness/fill_missing.sh || exit 3
CASES_FILE=harness/cases_ext.json GROUPS_LIST="X1 X2" N=1 ONLY_CASES="arquitetura-corretora design-tela-nova melhora-ux-geral" harness/fill_missing.sh || exit 3
echo "FASE3 COMPLETA"
