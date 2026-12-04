# 10 — Testes de ablação

## 1. Busca na base de conhecimento (ablação do algoritmo)
`evals/benchmarks/retrieval/` — 30 consultas de desenvolvimento, 15 de holdout (contaminado) e 15 de holdout limpo.

| Conjunto | substring P@1 | BM25 sem radical/sinônimos P@1 | BM25 completo P@1 |
|---|---|---|---|
| dev, antes dos ajustes | 0,667 | 0,767 | 0,767 |
| dev, depois | 0,700 | 0,800 | 0,900 |
| holdout 1, depois (**contaminado**: sinônimos escritos após ver as consultas) | 0,667 | 0,733 | 0,867 |
| **holdout 2 limpo** (nenhum ajuste após ver) | 0,400 | 0,467 | **0,600** |

Conclusão: BM25 + radical + sinônimos ajuda (+0,20 sobre substring no holdout limpo), mas erra 40% das
paráfrases no topo. Por isso a busca é **opcional** no SKILL.md. O número do holdout 1 não deve ser usado.

## 2. Ablação de partes da skill (benchmark real, n=1, contra C 2.0.0 n=2)
| Caso | C 2.0.0 | X1 sem scripts/base/assets | X2 sem referências/templates |
|---|---|---|---|
| arquitetura-corretora | 0,500 | 0,636 | 0,455 |
| design-tela-nova | 0,792 | 0,750 | 0,833 |
| melhora-ux-geral | 0,940 | 0,920 | 0,980 |
| Diferença média vs C | — | +0,03 | +0,01 |

Conclusão: **nestes três casos, nem os scripts nem as 27 referências mostraram contribuição mensurável** na
qualidade final; o efeito vem do SKILL.md. Isso é coerente com o diagnóstico da 2.0.0 (o modelo nem sempre lê
as referências) e com a correção 2.0.1 (que pôs os entregáveis no SKILL.md). Ressalvas: n=1; casos escolhidos
antes do resultado; os casos que mais dependeriam das referências (WCAG profundo, multi-tenant com segurança,
exclusão no servidor) não foram ablados por limite de uso. Os scripts têm valor verificado isoladamente
(relatórios 06 e 08), mas não aparecem no resultado destes casos.

## 3. Ablação natural: 2.0.0 → 2.0.1
Única mudança: seção "entrega mínima" por modo e "leia a referência mapeada" no SKILL.md (+295 tokens).
Efeito: C1 − C = +0,08 em média; +0,46 na arquitetura e +0,21 no painel (casos de diagnóstico); no holdout,
C1 superou B no SaaS (+0,25). Mostra que, para estes pedidos, **o que está no SKILL.md decide** o resultado.

## 4. Não testado
Roteamento adaptativo desligado (carregar tudo sempre), descrição curta vs longa, SKILL.md compactado,
grupo D (projeto de otimização inexistente), combinações com concorrentes (F).
