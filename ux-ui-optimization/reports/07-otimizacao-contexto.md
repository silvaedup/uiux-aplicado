# 07 — Otimização de contexto e tokens

## Método
- **Tokens estáticos**: razão calibrada com `claude -p` (diferença de input com e sem o arquivo): SKILL.md
  2.0.0 10.778 B → 4.481 tokens; original 7.105 B → 2.967 tokens; ≈ 2,40 bytes/token em português.
  Script: `benchmarks/context/measure_context.py` (resultado em `context.json`). Os valores abaixo são
  estimativas por essa razão, não contagem exata do tokenizador.
- **Tokens reais**: `usage` do `claude -p` por execução (input + cache_creation + cache_read, somados em
  todos os turnos; inclui o prompt do sistema do Claude Code, igual para todos os grupos).
- Projeto de otimização do usuário (grupo D da missão): **não encontrado** no ambiente → NÃO TESTADO.

## Estático (estimado)
| Item | 1.x | 2.0.0 | 2.0.2 |
|---|---|---|---|
| Descrição (sempre no prompt, acionada ou não) | 298 | 380 | 380 |
| SKILL.md (ao acionar) | 2.960 | 4.491 | 4.820 |
| Referências (total disponível) | 11.124 | 47.003 | 47.003 |

A descrição custa **380 tokens em toda sessão** (82 a mais que a 1.x); a versão anterior deste relatório
citava só o acréscimo de 82, o que subestimava o custo fixo.

Por rota (SKILL.md 2.0.2 + referências mandadas pelo roteamento, vs 1.x):

| Rota | 1.x | 2.0.2 | Δ |
|---|---|---|---|
| A rápido: contraste de um botão | 7.378 | 4.820 | −34,7% |
| A completo: formulário com erro (HTML) | 7.378 | 7.655 | +3,8% |
| A completo: exclusão com desfazer | 7.378 | 8.225 | +11,5% |
| A completo: formulário React | 9.865 | 8.317 | −15,7% |
| A profundo: auditoria WCAG ampla | 7.378 | 13.617 | +84,6% |
| B completo: tela nova | 9.458 | 9.041 | −4,4% |
| C completo: estrutura para 2 devs | 5.099 | 6.594 | +29,3% |
| C profundo: SaaS multi-tenant | 5.099 | 10.071 | +97,5% |
| A+C: painel + estrutura | 7.179 | 8.152 | +13,6% |

Correção: a versão anterior dizia "rotas comuns entre −39% e +9%"; isso omitia a rota C completo (+22,9% na
2.0.0, +29,3% na 2.0.2). Só 3 de 9 rotas ficam menores que a 1.x.

## Real — fase 1 (7 casos × n=2 por grupo)
| Grupo | Tokens de entrada (média) | Saída | Custo médio | Custo total | Tempo | Ferramentas | Leituras da skill |
|---|---|---|---|---|---|---|---|
| A sem skill | 125.778 | 4.923 | US$ 0,229 | US$ 3,20 | 46,5 s | 3,7 | 0 |
| B 1.x | 326.635 | 10.789 | US$ 0,493 | US$ 6,90 | 112,6 s | 9,4 | 1,57 |
| C 2.0.0 | 341.082 | 11.137 | US$ 0,535 | US$ 7,49 | 103,6 s | 8,5 | 2,36 |

## Real — C1 (2.0.1) contra B nos mesmos 9 casos (7 originais + 2 holdout)
Média, sobre os casos, da média por célula:

| | B 1.x | C1 2.0.1 | Δ |
|---|---|---|---|
| Custo por execução | US$ 0,529 | US$ 0,768 | **+45%** |
| Tokens de entrada | 349.776 | 559.112 | **+60%** |

Por caso, C1 custou de 1,06× a 2,08× o custo de B. A 2.0.2 não foi medida em execução real; a mudança de
SKILL.md em relação à 2.0.1 é de ~+30 tokens estimados.

## Conclusões
1. A 2.0 **não reduziu** consumo. A 2.0.0 ficou +4% em tokens e +8,5% em custo sobre a 1.x; a 2.0.1, que é
   a versão com qualidade equivalente à 1.x, ficou **+60% em tokens e +45% em custo**. A meta de otimização
   de contexto **não foi atingida** (REPROVADO como objetivo de custo).
2. O roteamento evita carregar tudo (47 mil tokens disponíveis, ~2–3 arquivos lidos por execução), mas o
   SKILL.md maior, as leituras obrigatórias e mais verificação/iteração anulam o ganho.
3. O custo dominante é o trabalho (iterações, ferramentas, verificação), não o texto da skill: qualquer skill
   dobra o custo em relação a A.
4. Oportunidades não executadas: compactar o mapa de carregamento, encurtar a descrição, mover a tabela de
   ferramentas para referência, tornar a verificação proporcional ao risco. Cada uma exige revalidar ativação
   e qualidade antes de adotar.
