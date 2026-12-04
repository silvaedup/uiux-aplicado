# 07 — Otimização de contexto e tokens

## Método
- **Tokens estáticos**: razão calibrada com `claude -p` (diferença de input com e sem o arquivo): SKILL.md
  nova 10.778 B → 4.481 tokens; original 7.105 B → 2.967 tokens; ≈ 2,40 bytes/token em português.
  Script: `benchmarks/context/measure_context.py` (resultado em `context.json`).
- **Tokens reais**: `usage` do `claude -p` por execução (input + cache_creation + cache_read, somados em
  todos os turnos; inclui o prompt do sistema do Claude Code, igual para todos os grupos).
- Projeto de otimização do usuário (grupo D da missão): **não encontrado** no ambiente → NÃO TESTADO.

## Estático
| Item | 1.x | 2.0.0 | 2.0.1 |
|---|---|---|---|
| Descrição (sempre no prompt, acionada ou não) | 298 | 380 | 380 |
| SKILL.md (ao acionar) | 2.960 | 4.491 | 4.786 |
| Referências (total disponível) | 11.124 | 47.003 | 47.003 |

Por rota (SKILL.md + referências mandadas pelo próprio roteamento, 2.0.0): rotas comuns entre −39% e +9%
da 1.x; rotas Profundo +80% (auditoria WCAG ampla) e +91% (SaaS multi-tenant). Ver `context.json`.

## Real (benchmark fase 1, 7 casos × n=2 por grupo)
| Grupo | Tokens de entrada (média) | Saída | Custo médio | Custo total | Tempo | Ferramentas | Leituras da skill |
|---|---|---|---|---|---|---|---|
| A sem skill | 125.778 | 4.923 | US$ 0,229 | US$ 3,20 | 46,5 s | 3,7 | 0 |
| B 1.x | 326.635 | 10.789 | US$ 0,493 | US$ 6,90 | 112,6 s | 9,4 | 1,57 |
| C 2.0.0 | 341.082 | 11.137 | US$ 0,535 | US$ 7,49 | 103,6 s | 8,5 | 2,36 |

## Conclusões
1. A 2.0 **não reduziu** consumo: +4% de tokens e +8,5% de custo em relação à 1.x (n=14 por grupo; diferença
   pequena frente à variação entre casos). A meta de otimização de contexto **não foi atingida** em custo
   total; o roteamento evita carregar tudo (47 mil tokens disponíveis, ~2–3 arquivos lidos por execução), mas
   o SKILL.md maior e as leituras extras anulam o ganho.
2. O custo dominante é o trabalho (iterações, ferramentas, verificação), não a skill: ter qualquer skill
   dobra o custo em relação a A, porque leva a verificar e iterar mais.
3. A 2.0.1 acrescenta +295 tokens ao SKILL.md para corrigir a falta de entregáveis (relatório 09).
4. Oportunidades não executadas (por limite de uso): compactar o mapa de carregamento (caminhos repetidos),
   encurtar a descrição (82 tokens presentes em toda sessão), mover a tabela de ferramentas para referência.
   Cada uma exige revalidar ativação e qualidade antes de adotar.
