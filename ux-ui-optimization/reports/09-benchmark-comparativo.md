# 09 — Benchmark comparativo

Dados brutos: `benchmarks/runs/*/` (eventos, arquivos produzidos, métricas, avaliação), `results/summary.csv|json`,
`results/analysis.json`, `results/activation.json|csv`, `results/judge_agreement.json`.

## Desenho
| Grupo | O que é | Execuções válidas |
|---|---|---|
| A | sem skill do projeto | 7 casos × 2 + holdout 2 × 2 = 18 |
| B | skill 1.x original | 18 |
| C | 2.0.0 | 7 × 2 = 14 |
| C1 | 2.0.1 (correção após diagnóstico) | dev 3 × 2 + regressão 4 × 1 + holdout 2 × 2 = 14 |
| D | nova + projeto de otimização do usuário | **NÃO TESTADO** (projeto não existe no ambiente) |
| E1/E2/E3 | frontend-design / senior-architect / ux-heuristics, cada uma no caso da sua especialidade | 2 cada |
| X1/X2 | ablações da 2.0.0: sem scripts+base / sem referências | 3 casos × 1 cada |

**Variáveis controladas:** mesmo modelo da conta, prompts e arquivos idênticos aos da 1.x, mesmas ferramentas
(Read, Glob, Grep, Skill, Write, Edit, Bash), MCP desligado, até 40 turnos, US$ 4 por execução, projeto isolado
fora do repositório (apagado ao fim), B e C instaladas com o mesmo nome (o modelo não sabe a versão), ordem
aleatória por semente. Skills globais da conta (navegador, documentos) presentes igualmente em todos os grupos.
**Avaliação:** determinística quando há comportamento (navegador, render React, auditorias) + juiz cego
(modelo diferente do avaliado, rubrica binária, sem grupo nem nome da skill). q = média das frações aprovadas.
**Contaminação:** varredura dos eventos procurando caminhos de outras execuções ou do repositório: 0 casos.

## Resultado de qualidade (q médio, n=2 salvo indicação)
| Caso | A | B 1.x | C 2.0.0 | C1 2.0.1 |
|---|---|---|---|---|
| arquitetura-corretora | 0,545 | 0,773 | 0,500 | **0,955** |
| design-tela-nova | 0,542 | **0,958** | 0,792 | 0,917 |
| erro-formulario-confuso | 0,750 | 0,889 | 0,944 | 1,000 (n=1) |
| exclusao-sem-arrependimento | 0,896 | **1,000** | **1,000** | 0,958 (n=1) |
| melhora-ux-geral | 0,805 | 0,940 | 0,940 | 0,940 (n=1) |
| misto-painel-e-estrutura | 0,571 | **1,000** | 0,714 | 0,929 |
| react-erro-formulario | 0,750 | **1,000** | **1,000** | 0,750 (n=1)¹ |
| **h-saas-veterinaria (holdout)** | 0,400 | 0,750 | — | **1,000** |
| **h-checkout-assinatura (holdout)** | 0,708 | 0,833 | — | 0,875 |

¹ Comportamento 18/18; perdeu só o critério de formato "tabela com princípio" numa única execução.
Nenhuma execução de nenhum grupo teve falha crítica nos verificadores determinísticos (perda de dados etc.).

## Comparações pareadas por caso (diferença de q; IC95 bootstrap)
| Comparação | Média | Melhor / pior / empate | Leitura |
|---|---|---|---|
| B − A | +0,24 | 9 / 0 / 0 | A 1.x ajuda de forma consistente |
| C (2.0.0) − A | +0,15 | 6 / 1 / 0 | Ajuda, menos que a 1.x |
| C (2.0.0) − B | −0,10 | 1 / 3 / 3 | **Regressão**: arquitetura −0,27, painel −0,29, tela −0,17 |
| C1 (2.0.1) − C | +0,08 | 4 / 2 / 1 | Correção recuperou os casos de dev (+0,46 arquitetura, +0,21 painel) |
| C1 − A | +0,26 | 8 / 0 / 1 | Maior ganho sobre A entre as versões |
| **C1 − B** | **+0,02** | 4 / 4 / 1 | **Equivalente à 1.x no conjunto** |
| C1 − B só no holdout | SaaS +0,25 (IC [0,20; 0,30]); checkout +0,04 (IC [−0,08; 0,17]) | — | Vantagem no SaaS; checkout dentro do ruído do juiz |

Ressalvas:
- n=2 (ou 1) por célula. Com n=2 o bootstrap tem só 3 médias possíveis por célula: os IC são degenerados e
  não devem ser lidos como inferência. Estatística **apenas descritiva**; nenhuma correção para comparações
  múltiplas (14 comparações × casos).
- Os 3 casos de dev foram usados para diagnosticar a 2.0.1 (não são evidência neutra para C1).
- **O holdout não é independente da correção 2.0.1**: a "entrega mínima" do SKILL.md (suposições, ≥ 2 opções,
  ADR, estados, decisões registradas) espelha critérios das rubricas, que já existiam quando a correção foi
  escrita (pré-registro do holdout no commit 5ace448, antes da correção, mas a correção foi guiada pelas
  rubricas dos casos de dev, que têm os mesmos tipos de critério). Parte da vantagem no holdout pode ser
  ajuste ao avaliador, não ao usuário.
- Juiz: concordância consigo mesmo 89/96 (92,7%), `results/judge_agreement.json` (ids completos,
  `graders/judge_agreement.py`). Em 2 execuções C1 de checkout o pacote enviado ao juiz atingiu o limite de
  60 mil caracteres e foi truncado; critérios dependentes de arquivos cortados podem ter sido julgados sem eles.

## Custo e eficiência
| Grupo | Tokens de entrada (média) | Custo médio | Tempo médio |
|---|---|---|---|
| A | 125.778 | US$ 0,23 | 47 s |
| B | 326.635 | US$ 0,49 | 113 s |
| C 2.0.0 | 341.082 | US$ 0,54 | 104 s |

C1 (2.0.1) contra B nos mesmos 9 casos (média das médias por célula):

| | B 1.x | C1 2.0.1 | Δ |
|---|---|---|---|
| Custo por execução | US$ 0,529 | US$ 0,768 | +45% |
| Tokens de entrada | 349.776 | 559.112 | +60% |

Por caso, C1 custou de 1,06× a 2,08× o de B (ex.: checkout US$ 1,84 vs 1,04; SaaS 0,52 vs 0,28): verifica e
itera mais. **A qualidade equivalente à 1.x vem com custo maior.**

## Comportamento × formato
q mistura duas coisas: o que o código faz (verificadores determinísticos) e se os entregáveis pedidos estão lá
(juiz). Separadas, sobre todas as execuções válidas de cada grupo:

| Grupo | Execuções | Comportamento (det, média) | Formato/entregáveis (juiz, média) | Execuções com falha em check obrigatório | Falha crítica |
|---|---|---|---|---|---|
| A | 18 | 0,817 (n=12) | 0,613 (n=18) | 6 / 12 | 0 |
| B 1.x | 18 | 0,915 (n=12) | 0,919 (n=18) | **0 / 12** | 0 |
| C 2.0.0 | 14 | 0,937 (n=10) | 0,840 (n=14) | 2 / 10 | 0 |
| C1 2.0.1 | 14 | 0,891 (n=8) | 0,936 (n=14) | **2 / 8** | 0 |

Leitura: o ganho da 2.0.1 sobre a 2.0.0 é de **formato** (entregáveis); no comportamento verificado, C1 não
supera B e teve execuções com falha em check obrigatório que B não teve. Conjuntos de casos diferem entre
grupos (C não tem holdout), então a tabela é descritiva.

## Concorrentes nas suas especialidades (E)
| Caso | Concorrente | q | Acionada | vs A | vs B |
|---|---|---|---|---|---|
| design-tela-nova | frontend-design | 0,583 | 1 de 2 | +0,04 | −0,38 |
| arquitetura-corretora | senior-architect | 0,273 | 2 de 2 | −0,27 | −0,50 |
| melhora-ux-geral | ux-heuristics | 0,805 | 0 de 2 | 0,00 | −0,14 |
Atenção: a rubrica é a deste projeto (pt-BR, entregáveis como ADR e tabela de mudanças); não mede o que cada
concorrente se propõe a fazer de melhor. Impeccable e Vercel não foram testados (exigem build/instalador externo).
Combinações (F) **não testadas** por limite de uso.

## Ativação (20 pedidos × 2 repetições, sem escrita de arquivos)
| Grupo | Acionou quando devia | Acionou quando não devia | Roteamento (refs esperadas lidas, quando acionou) |
|---|---|---|---|
| B 1.x | 22/24 | 0/16 | n/a (nomes de arquivo diferentes) |
| C | 20/24 | 0/16 | 13/24 (54%) |
Perdas de C: pedidos só de arquitetura sem vocabulário de interface (legado→microsserviços 2×, dependência
circular 1×) e parse de dinheiro (1×; B perdeu este 2×). Descrição idêntica em 2.0.0 e 2.0.1 (a ativação
depende só dela). O corpo mudou no meio da medição; cada linha agora tem `skill_version`:

| C, corpo | Linhas | Acionou quando devia | Falso positivo | Roteamento |
|---|---|---|---|---|
| 2.0.0 | 16 | 9/12 | 0/4 | 4/10 |
| 2.0.1 | 24 | 11/12 | 0/12 | 9/14 |

Os conjuntos de pedidos das duas partes não são iguais; não comparar as linhas entre si como efeito da versão.
A 2.0.2 não teve ativação medida (descrição inalterada).

## Execução das sessões aninhadas
Numa execução (`design-tela-nova__B__r12`, grupo B), o agente avaliado criou e depois rodou `rm -rf /tmp/sintest` fora do seu diretório de trabalho (Bash permitido
sem restrição de caminho). Não houve dano (diretório criado pelo próprio agente), mas mostra que o isolamento
era por convenção, não por sandbox (relatório 11).

## Incidentes que afetam a leitura
46 execuções e 46 testes de ativação perdidos por limite de uso (excluídos, em `runs_invalid/`); 2 execuções
com rótulo errado descartadas; avaliador React corrigido 2× durante a análise (controles revalidados).
Gasto total ≈ US$ 55 (execuções válidas 39,37; ativação 10,64; juiz 3,33; inválidas 1,36; piloto 0,43).
