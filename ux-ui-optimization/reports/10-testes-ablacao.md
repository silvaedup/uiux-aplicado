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

## 2. Ablação de partes da skill — **RETIRADA (NÃO CONCLUSIVO)**
Executada com n=1 por caso contra C 2.0.0 (n=2): X1 sem scripts/base/assets, X2 sem referências/templates.
Diferenças médias medidas: X1 +0,03, X2 +0,01.

A revisão adversarial mostrou que as cópias de ablação **não isolavam o que diziam isolar**:
1. Foram montadas a partir da 2.0.0 apagando pastas, mas o SKILL.md continuou apontando para os arquivos
   removidos; em 4 das 6 execuções de ablação os eventos mostram erro ao acessar exatamente a pasta removida (`references/`, `scripts/`, `assets/patterns`); uma 5ª tem erro de arquivo inexistente sem caminho identificável (recontagem em 2026-12-06, `benchmarks/evidence/derive_claims.py`; a versão anterior deste relatório dizia "5 das 6" sem distinguir). O tratamento foi "skill com
   ponteiros quebrados", não "skill sem referências".
2. A 2.0.0 é justamente a versão em que o modelo pulava as referências (diagnóstico da 2.0.1); remover algo
   que já não era lido não mede a contribuição desse algo na versão entregue.
3. n=1 com juiz de concordância 92,7%: as diferenças (+0,01 a +0,03) estão dentro do ruído.

Conclusão anterior ("nem os scripts nem as referências mostraram contribuição mensurável") **retirada**.
A contribuição das 29 referências e dos scripts para o resultado final é **NÃO TESTADA**. Para medir: montar as
cópias a partir da versão entregue, reescrever o SKILL.md sem os ponteiros e rodar n ≥ 3 em casos que dependam
das referências (WCAG profundo, multi-tenant, exclusão no servidor). Os scripts têm valor verificado
isoladamente (relatórios 06 e 08).

## 3. Ablação natural: 2.0.0 → 2.0.1
Única mudança: seção "entrega mínima" por modo e "leia a referência mapeada" no SKILL.md (+295 tokens).
Efeito: C1 − C = +0,08 em média; +0,46 na arquitetura e +0,21 no painel (casos de diagnóstico); no holdout,
C1 superou B no SaaS (+0,25). Indica que, para estes pedidos, o que está no SKILL.md pesa muito no resultado avaliado — com a ressalva de que a
"entrega mínima" espelha tipos de critério das rubricas (relatório 09), então parte do ganho pode ser ajuste ao avaliador.

## 4. Não testado
Roteamento adaptativo desligado (carregar tudo sempre), descrição curta vs longa, SKILL.md compactado,
grupo D (projeto de otimização inexistente), combinações com concorrentes (F).
