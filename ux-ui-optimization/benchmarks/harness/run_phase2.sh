#!/usr/bin/env bash
# Fase 2 do benchmark (2.0.1 = grupo C1). Sequencial; para no limite de uso.
set -u
CASES_FILE=harness/cases_holdout.json GROUPS_LIST="A B C1" N=2 harness/fill_missing.sh || exit 3
CASES_FILE=harness/cases_ext.json GROUPS_LIST="C1" N=2 ONLY_CASES="arquitetura-corretora misto-painel-e-estrutura design-tela-nova" harness/fill_missing.sh || exit 3
CASES_FILE=harness/cases_ext.json GROUPS_LIST="C1" N=1 ONLY_CASES="erro-formulario-confuso exclusao-sem-arrependimento melhora-ux-geral react-erro-formulario" harness/fill_missing.sh || exit 3
echo "FASE2 COMPLETA"
