# PROGRESS — ux-ui-web-completo 2.0

Ponto seguro de retomada: ver "Próximas ações". Tudo versionado no branch `claude/ux-ui-web-completo-2.0-4sbhen`.

## Fases
| Fase | Estado | Evidência |
|---|---|---|
| 0 Preservação e inventário | concluída | `original/` (zip + SHA-256 + inventory.tsv) |
| 1 Auditoria das 10 concorrentes | concluída (texto do relatório em andamento) | `upstream/README.md`, `reports/02` |
| 2 Correção dos defeitos | concluída | `benchmarks/repro/`, `benchmarks/phase2/`, `development/.../tests/` |
| 3–11 Nova skill | em andamento | `development/ux-ui-web-completo/` |
| 12 Avaliações | em andamento | `development/.../evals/` |
| 13 Benchmark | pendente | `benchmarks/runs/` |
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

## Bloqueios
- Licença do Dwsy/agent não verificável (repositório fora do escopo GitHub desta sessão).

## Reprodução
```bash
cd development/ux-ui-web-completo && node --test tests/*.test.mjs
node evals/functional/gastos-checks.cjs evals/functional/melhora-ux-geral/referencia/gastos.html
node ../../benchmarks/repro/repro_original_defects.cjs "$PWD/../../original/extracted/ux-ui-web-completo/evals/melhora-ux-geral/referencia/gastos.html"
```

## Próximas ações
1. SKILL.md roteador + referências modulares.
2. Scripts determinísticos (search, validate, dependências, contraste, auditoria estática/navegador) com testes.
3. Evals (ativação, roteamento, funcionais, arquitetura) e benchmark A/B/C com `claude -p`.
4. Relatórios 01–13, ZIP em `releases/`.
