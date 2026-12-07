# MANIFEST — workspace atualizado para 2.0.4 (candidata)

**2026-12-07, 2.0.4:** corrige a 2.0.3 a partir da verificação com navegador (`reviews/2.0.3/VERIFICACAO.md`).
Pacote `releases/ux-ui-web-completo-2.0.4.zip` (+ `.sha256`); snapshot `versions/2.0.4/`; calibração do
verificador e reavaliação das execuções arquivadas em `benchmarks/verifier-calibration-2.0.4/`. A 2.0.3 foi
importada sem alteração no commit anterior ao da correção e segue em `versions/2.0.3/`. `development/` = 2.0.4.
Benchmark com Claude da 2.0.4: NÃO TESTADO.

---


Atualização de 2026-12-06, sobre o workspace recebido. Os dados antigos abaixo são históricos e não devem ser atribuídos à 2.0.3. Manifesto e SHA recebidos preservados em `docs/historico-recebido/`. Novo SHA256SUMS.txt abrange os arquivos da árvore atual, exceto ele próprio. O bundle Git recebido, no nível externo ao workspace, permanece inalterado.

| Novo conteúdo | Localização |
|---|---|
| Skill candidata instalável | `releases/ux-ui-web-completo-2.0.3.zip` e SHA |
| Snapshot candidata | `versions/2.0.3/ux-ui-web-completo/` |
| Árvore de desenvolvimento atualizada | `development/ux-ui-web-completo/` |
| Auditoria e resultado | `reports/14-release-2.0.3.md` |
| Harness novo e protocolo | `benchmarks/v203/` |
| Logs locais (testes, bloqueio, regressão, busca, planos) | `benchmarks/v203/local/` |
| Revisão humana pendente | `benchmarks/v203/REVISAO-HUMANA.md` |
| Diff 2.0.2 → 2.0.3 | `docs/historico-recebido/2.0.2-2.0.3.diff` |

Não houve benchmark Claude novo. Os 82 testes locais aprovados e 2 bloqueados não homologam a skill. Consulte o relatório 14 antes de instalar. O bundle histórico não contém commit 2.0.3.

---

## Manifesto histórico recebido (2.0.2)

# MANIFEST — workspace `ux-ui-optimization`

Montado em 2026-12-06 só com o que já existia, sem benchmark novo. Duas coisas foram geradas na montagem a
partir de dados existentes, sem gastar cota: o recálculo das afirmações (`benchmarks/evidence/`) e o registro
do ambiente (`docs/AMBIENTE.md`). Ambas estão marcadas abaixo. Hashes de todos os arquivos: `SHA256SUMS.txt`.

Situação: **EXISTENTE** · **PARCIALMENTE CONCLUÍDO** · **NÃO PRODUZIDO** · **NÃO TESTADO** · **BLOQUEADO**.

## Pacotes
| Arquivo | Conteúdo |
|---|---|
| `releases/ux-ui-web-completo-2.0.2.zip` (+ `.sha256`) | Pacote enxuto para instalar: a skill 2.0.2 com testes e evals; sem relatórios nem benchmarks |
| `ux-ui-optimization-workspace-completo.zip` (entregue fora do repositório, com `.sha256`) | Este diretório inteiro, mais `historico-git.bundle` (histórico completo do branch). Exclui `upstream/` (clones de 4,2 GB; ver seção 2) e `node_modules/` (reinstalável por `npm ci`) |

## Estrutura
| Caminho | Finalidade |
|---|---|
| `original/` | Skill 1.x intacta: zip recebido, `extracted/`, `inventory.tsv` (SHA-256 de 38 arquivos), `zip.sha256` |
| `versions/2.0.0`, `2.0.1`, `2.0.2` | Cada versão extraída do Git (`5ace448`, `ff5387c`, `7d52268`) |
| `development/ux-ui-web-completo/` | Árvore de trabalho da skill (= 2.0.2) |
| `competitors/01…10/` | Fontes das concorrentes analisadas, no commit auditado, com LICENSE/NOTICE e `SOURCE.txt` (repositório, commit, caminho) |
| `upstream/README.md`, `upstream/clone.sh` | Índice com commits e licenças; script que refaz os clones completos |
| `reports/01…13` | Relatórios pedidos |
| `docs/REPRODUCAO.md` | Como reproduzir os testes, os avaliadores e o benchmark |
| `docs/AMBIENTE.md` | Ambiente e dependências (gerado na montagem) |
| `docs/HISTORICO-COMMITS*.txt` | Lista de commits e arquivos por commit |
| `PROGRESS.md` | Fases, decisões, incidentes, bloqueios, próximos passos |
| `benchmarks/harness/` | `run_bench.py` (benchmark, grupos A/B/C/C1/E/X), `run_activation.py` (ativação + roteamento), `fill_missing.sh`, `run_phase2.sh`, `run_phase3.sh`; casos: `cases.json` (7 originais), `cases_ext.json` (C1, E1–E3, X1–X2), `cases_holdout.json` |
| `benchmarks/graders/` | `grade_all.py` (determinístico + juiz cego), `grade_react.cjs`, `rubrics.json` (original preservado + revisada + justificativa), `analyze.py`, `judge_agreement.py`, `controls/`, `package*.json` |
| `benchmarks/runs/` | 76 execuções válidas: `events.jsonl` (trace completo), `files/` (o que o agente produziu), `metrics.json`, `meta.json`, `graded.json`, `judge.json` (+ `judge_2.json` nas 12 reavaliadas) |
| `benchmarks/runs_invalid/` | 46 execuções perdidas por limite de uso (eventos em gzip), não usadas |
| `benchmarks/runs_discarded/` | 2 execuções com rótulo errado, não usadas |
| `benchmarks/pilot/` | Piloto que calibrou o avaliador |
| `benchmarks/results/` | `summary.csv/json` (tokens, custo, latência, ferramentas, notas por execução), `analysis.json`, `activation.csv/json` (com `skill_version`), `judge_agreement.json` |
| `benchmarks/evidence/` | `derive_claims.py` + `claims.json`: recalcula dos dados brutos cada número contestável (gerado na montagem) |
| `benchmarks/ablations/` | `README.md` (como as cópias foram feitas) e as próprias cópias `no-refs/`, `no-tools/` |
| `benchmarks/context/` | `measure_context.py`, `context.json` (tokens por rota) |
| `benchmarks/repro/` | Reprodução dos defeitos da 1.x (`repro_original_defects.*`, saídas do `verificar.py`) |
| `benchmarks/phase2/` | Verificador comportamental no app original, na referência 1.x e na nova referência |
| `benchmarks/logs/` | Logs dos lotes do harness |

## Evidência das afirmações específicas
Todas recalculadas por `python3 benchmarks/evidence/derive_claims.py` (saída em `benchmarks/evidence/claims.json`).

| Afirmação | Fonte bruta | Recalculado | Correção necessária |
|---|---|---|---|
| Custo ~45% maior | `results/summary.json` (execuções B e C1 nos 9 casos com as duas) | +45,0% custo, +59,8% tokens; razão por caso 1,06–2,08 | **Medido na 2.0.1, não na 2.0.2.** A 2.0.2 não teve benchmark de custo |
| Ativação 20/24 vs 22/24 | `results/activation.json` | C 20/24, B 22/24, falsos positivos 0/16 nos dois | **Medido com a descrição da 2.0.0/2.0.1**, que é idêntica à da 2.0.2. Corpo misto (16 linhas 2.0.0, 24 linhas 2.0.1) |
| 54% das referências esperadas | `activation.json`, campos `routing_hits/total` das linhas C acionadas | 13/24 | Idem: corpo 2.0.0 (4/10) e 2.0.1 (9/14); não medido na 2.0.2 |
| Qualidade equivalente | `results/analysis.json` (q por execução de `summary.json`) | C1 − B = +0,02; melhor 4, pior 4, empate 1 | Medido na 2.0.1; n=1–2 por célula; estatística descritiva |
| 2 falhas de perda de dados | `versions/2.0.1/.../deferred-delete.mjs` × testes da 2.0.2 | 2.0.1: 3 testes falham (2 de perda + desfazer silencioso); 2.0.2: 14/14 | — |
| Problemas da ablação | `runs/*__X[12]__*/events.jsonl`, `ablations/` | 4 de 6 execuções erram ao abrir a pasta removida; 1 com erro sem caminho identificável; SKILL.md das cópias intacto | Relatório 10 dizia "5 de 6"; corrigido para 4 (+1 indeterminado) |

## Situação dos itens pedidos
### 1. Preservação e versionamento
| Item | Situação | Onde / observação |
|---|---|---|
| Skill original | EXISTENTE | `original/`; integridade 38/38 e zip OK em 2026-12-04 |
| Versões 2.0.0, 2.0.1, 2.0.2 | EXISTENTE | `versions/` |
| Inventários e SHA-256 | EXISTENTE | `original/inventory.tsv`, `SHA256SUMS.txt` (workspace), `.sha256` dos zips |
| Histórico de alterações e commits | EXISTENTE | `CHANGELOG.md` da skill, `docs/HISTORICO-COMMITS*.txt`, `historico-git.bundle` (no zip; `git clone historico-git.bundle repo`) |
| PROGRESS.md | EXISTENTE | raiz |
| Registro do ambiente | PARCIALMENTE CONCLUÍDO | `docs/AMBIENTE.md`: escrito na montagem, não no início; versão do CLI no benchmark vem dos eventos. Hash da skill por execução não foi registrado |

### 2. Concorrentes
| Item | Situação | Onde / observação |
|---|---|---|
| Código-fonte (licença permite) | EXISTENTE para 9 de 10 | `competitors/`. **Dwsy (09): BLOQUEADO**, sem licença verificável; só commit e caminho |
| Versões, commits, fontes | EXISTENTE | `upstream/README.md`, `competitors/*/SOURCE.txt` |
| Auditorias individuais | EXISTENTE (texto) | `reports/02`, seção "Auditoria por skill" |
| Saídas das execuções de scripts das concorrentes (senior-architect) | NÃO PRODUZIDO como arquivo | resultado só no texto do relatório 02; o fixture usado não foi guardado |
| Matrizes comparativas | EXISTENTE | `reports/03` (cobertura declarada, não qualidade) |
| Decisões, incorporado/adaptado/descartado, justificativas | EXISTENTE | `reports/02` (matriz de decisões), `reports/05`, `THIRD_PARTY_NOTICES.md` da skill |

### 3. Relatórios
Os 13 relatórios: EXISTENTES em `reports/`. O 06, o 07, o 09 e o 10 foram corrigidos depois da revisão
adversarial (relatório 04, R1–R16). O 10 ganhou mais uma correção na montagem (contagem da ablação).

### 4. Benchmarks e evidências
| Item | Situação | Onde / observação |
|---|---|---|
| Resultados brutos de todas as execuções | EXISTENTE | `runs/` (válidas), `runs_invalid/`, `runs_discarded/`, `pilot/` |
| Logs e traces sem dados sensíveis | EXISTENTE | `events.jsonl`. Varredura na montagem: sem e-mail, chave de API, token nem identificador de conta. As 15 ocorrências do padrão "AKIA" são trechos de assinaturas em base64 e as de "email" são campos de formulário gerados. Os caminhos do contêiner temporário ficaram nos traces |
| Tokens, custos, latência, chamadas de ferramenta | EXISTENTE | `results/summary.csv`, `runs/*/metrics.json` |
| Taxa de ativação, roteamento, referências lidas | EXISTENTE | `results/activation.*` (lidas: `refs_read`), `metrics.json` (`skill_reads`) |
| Avaliações de qualidade | EXISTENTE | `runs/*/graded.json`, `judge.json`, `results/analysis.json` |
| Resultados de ablação | EXISTENTE (inválidos como desenho) | `runs/*__X*`; conclusão retirada |
| Critérios de aprovação | EXISTENTE | `graders/rubrics.json`, `reports/12` (rubrica da Fase 14) |
| Metodologia experimental | EXISTENTE | `reports/09` (desenho), `docs/REPRODUCAO.md` |
| Benchmark da 2.0.2 | NÃO TESTADO | só testes unitários |
| Grupo D (projeto de otimização) | BLOQUEADO | projeto não existe no ambiente |
| Combinações (F) | NÃO TESTADO | limite de uso |
| Ablação válida | NÃO TESTADO | precisa ser refeita (relatório 10) |

### 5. Infraestrutura de testes
| Item | Situação | Onde |
|---|---|---|
| 7 cenários originais | EXISTENTE | `original/extracted/ux-ui-web-completo/evals/`, `harness/cases.json` (prompts idênticos) |
| Cenários novos | EXISTENTE | `harness/cases_holdout.json` (2, pré-registrados em `5ace448`), `evals/activation/cases.jsonl` (20), `evals/benchmarks/retrieval/` (60 consultas) |
| Prompts, fixtures | EXISTENTE | casos acima; `tests/fixtures/`; arquivos dos cenários em `original/` |
| Graders | EXISTENTE | `benchmarks/graders/`, `evals/functional/gastos-checks.cjs` |
| Harness de ativação e roteamento | EXISTENTE | `harness/run_activation.py` (mede os dois; não há harness de roteamento separado) |
| Harness de benchmark | EXISTENTE | `harness/run_bench.py` |
| Harness de ablação | PARCIALMENTE CONCLUÍDO | grupos X em `run_bench.py`; cópias feitas à mão pelos comandos de `ablations/README.md`, sem script próprio |
| Testes unitários e de integração | EXISTENTE | `tests/test_scripts.py` (40), `tests/*.test.mjs` (27) |
| Testes de navegador | EXISTENTE | `tests/browser-audit.test.mjs` (8 defeitos plantados), `gastos-checks.cjs` (25 checagens) |
| Teste de mutação do parser (6/6) | PARCIALMENTE CONCLUÍDO | citado nos relatórios, mas os mutantes e a saída não foram guardados |
| Scripts de execução | EXISTENTE | `harness/*.sh`, `docs/REPRODUCAO.md` |
| Screenshots | PARCIALMENTE CONCLUÍDO | 14 PNG gerados pelos agentes avaliados em `runs/*/files/`. Nenhuma captura própria das verificações foi salva |

## Itens pendentes antes da 2.0.3
1. Benchmark da 2.0.2 (ou da 2.0.3) com holdout escrito por terceiro, n ≥ 3.
2. Ablação refeita com script, sobre a versão entregue, com o SKILL.md sem os ponteiros.
3. Registrar o hash da skill instalada em cada execução (`meta.json`).
4. Guardar os mutantes e a saída do teste de mutação; guardar capturas das verificações de navegador.
