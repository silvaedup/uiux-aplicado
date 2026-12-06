# Auditoria e evolução — UX/UI Web Completo 2.0.3 (candidata)

Data: 2026-12-06. Base: ZIP `ux-ui-optimization-workspace-completo.zip` e pacote 2.0.2 fornecidos pelo proprietário. As versões históricas, os dados de avaliação e o bundle Git recebido foram preservados. O diretório `development/ux-ui-web-completo` foi atualizado; `versions/2.0.3` é o snapshot da nova candidata. Esta revisão não modificou configurações globais do Claude, não iniciou sessões do Claude e não executou scripts upstream de terceiros.

## Sumário executivo
A 2.0.3 compacta o núcleo, torna a ativação exclusivamente arquitetural explícita, delimita verificação por risco e corrige comportamentos nos padrões críticos. É uma candidata para piloto isolado, não uma versão homologada. **82 testes locais aprovados**, duas verificações de navegador bloqueadas. Os resultados do Claude para 2.0.2 e 2.0.3 permanecem desconhecidos. O aumento histórico de 45% era da 2.0.1, não da 2.0.2. O objetivo de custo ≤ original ainda não foi demonstrado.

## 1. Alterações técnicas e métricas estáticas
| Indicador | Original | 2.0.2 | 2.0.3 |
|---|---:|---:|---:|
| SKILL.md bytes UTF-8 | 7.105 | 11.568 | 6.633 |
| Descrição, caracteres | 700 | 891 | 447 |
| Descrição, bytes UTF-8 | 715 | 911 | 460 |
| Tokens aproximados do núcleo (bytes/2,4, heurística histórica) | 2.960 | 4.820 | 2.764 |
| Referências | 4 | 29 | 30 (inclui guia de ferramentas extraído do núcleo) |

Redução de bytes do núcleo vs 2.0.2: 42,66%; vs original: 6,64%. Redução de caracteres da descrição vs 2.0.2: 49,83%. A estimativa por bytes não é tokenização real e não prova redução de custo ou de contexto acumulado.

### Roteamento e verificação
- `SKILL.md`: descrição compacta com arquitetura de software/backend, microsserviços, dependências circulares, camadas, refatoração estrutural e exclusões de escopo. Mapa situação → referência direto, sem duplicação de caminhos em múltiplos fluxos; entregáveis mínimos dos modos A/B/C preservados. Referências específicas para risco/dinheiro/concorrência continuam obrigatórias quando aplicáveis. A tabela de ferramentas foi movida para `references/testing/tools.md`.
- Rápido: sem auditoria integral automática; Completo: testes afetados, navegador quando necessário; Profundo: segurança, falhas e concorrência, navegador se houver UI. Não carregar toda a base, não repetir testes sem mudança, não delegar por padrão. Esta é uma política textual; adesão e economia do modelo precisam de benchmark.

### Dinheiro
- `assets/patterns/money.mjs`: rejeita whitespace interno, separador decimal sem dígitos, limites inseguros e parcelas não inteiras. Mantém contratos pt-BR/en-US, centavos inteiros, símbolo e separadores explícitos. Formatação usa BigInt na parte inteira e centavos exatos, inclusive no limite seguro de Number; moedas sem duas casas são rejeitadas. Regras de negócio/servidor continuam obrigatórias.
- `references/frontend/money-and-numbers.md`: distingue edição incompleta de validação definitiva e informa limites de locale/moeda.
- A aplicação de referência usa os mesmos módulos em vez de um parser divergente. A migração de dados antigos valida formato e preserva campos extras; armazenamento corrompido não é substituído por lista vazia. Não é um aplicativo financeiro de produção.

### Exclusão e restauração
- `assets/patterns/deferred-delete.mjs`: controle por lote, ID de operação, confirmação por ID ou operação integral atômica, reconhecimento de restauração parcial, serialização e proteção de temporizadores antigos. Não apaga definitivamente ao fechar o aviso por padrão. A opção de expurgo imediato é explicitamente opt-in e exige adaptador autorizado/versionado; não deve ser usada com dados relevantes. Erro de rede após possível commit exige reconciliação, não presunção de rollback. IDs não confirmados não são expurgados. O estado de confirmação pertence ao lote, limpo ao finalizar, sem Set global acumulativo.
- `localStorageStore`: valida IDs e armazenamento antes de gravar; operação/tombstone vinculados para não restaurar exclusão posterior; Web Locks para todos os escritores cooperativos (inclusive criação/edição/migração). Sem lock, falha fechada salvo garantia explícita de escritor único. A persistência multiusuário de produção requer transações, autorização, versão, idempotência e política de retenção no servidor. Expurgo é independente do relógio do aviso, sem garantia de retenção indefinida.
- `references/usability/destructive-actions.md`: contrato atualizado; pausa não implica conformidade integral WCAG. A fixture autocontida inclui os módulos exatos e não faz expurgo automático no carregamento.

### Recuperação BM25
Corrigidas chaves duplicadas `font`, `tenant`, `upload`, associação automática cliente→tenant, expansão e repetição de termos. Corte de score opcional (não probabilidade calibrada). Nenhuma dependência adicionada.

| Conjunto histórico | P@1 2.0.2 | P@1 2.0.3 | Recall@3 2.0.3 | MRR@5 2.0.3 |
|---|---:|---:|---:|---:|
| Desenvolvimento (30) | 90,0% | 90,0% | 98,3% | 0,939 |
| Holdout 1 (15; contaminado anteriormente) | 86,7% | 86,7% | 100% | 0,933 |
| Holdout 2 (15; histórico, agora conhecido) | 60,0% | 60,0% | 58,9% | 0,650 |

Resultados reproduzidos em `benchmarks/v203/local/v203-*.json`. Não houve melhora quantitativa nos três conjuntos nem evidência de regressão nas métricas agregadas. A busca ainda tem limitação de recuperação semântica. Um holdout novo precisa ser elaborado independentemente. Não introduzimos embeddings nem dependências adicionais.

## 2. Evidências de testes
| Teste | Aprovado | Falha | Bloqueado | Evidência |
|---|---:|---:|---:|---|
| Python (workspace completo) | 43 | 0 | 0 | `benchmarks/v203/local/pytest.log` |
| Node | 34 | 0 | 2 | `benchmarks/v203/local/node.log` |
| Harness novo | 5 | 0 | 0 | `benchmarks/v203/local/harness-tests.log` |
| Validador estrito | 0 erros, 0 avisos | — | — | `benchmarks/v203/local/structure.json` |
| Sintaxe JS fixture | OK | — | — | `benchmarks/v203/local/fixture-syntax.log` |
| Auditoria HTML estática | 0 achados | — | — | `benchmarks/v203/local/fixture-a11y-static.json` |

Total de testes unitários/instrumentação: 82 aprovados, 2 bloqueados. O teste Python da fixture original passa porque o original está no workspace; em instalação isolada pode ser ignorado. Não contabilize validação sintática ou estrutural adicional como teste unitário.

### Testes red/green
Quatro testes novos reproduzem defeitos na árvore 2.0.2 (cópia descartável): whitespace e decimal incompleto; precisão no limite seguro; restauração parcial; expurgo padrão. Todos falharam na 2.0.2 (log `regression-red-v202.log`) e passaram na suíte 2.0.3. Isso comprova correções específicas, não segurança integral. Os testes antigos de expurgo imediato do adaptador fictício foram explicitamente atualizados para acionar a opção opt-in; suas expectativas originais continuam válidas nessa configuração.

### Navegador
Chromium/Playwright core disponíveis, mas navegação em file:// e HTTP local bloqueada por `ERR_BLOCKED_BY_ADMINISTRATOR`. A primeira execução registrou duas falhas por infraestrutura (`node-browser-attempt.log`); a repetição marca bloqueio explícito. Não se contornou a política. Não foi possível executar a suíte funcional `gastos-checks.cjs` em navegador, nem concorrência real entre abas ou revisão visual/teclado. Sintaxe, igualdade dos módulos inline e auditoria HTML foram verificadas estaticamente. O controlador usa mock de Web Locks nos testes, não teste real multiaba. Ver `browser-blocker.txt` e `REVISAO-HUMANA.md`.

## 3. Benchmarks: nova infraestrutura
`benchmarks/v203/run.py` implementa dry-run padrão, execução sequencial somente mediante flag explícita, modelo fixado, isolamento de arquivos via modo restrito quando suportado, snapshot/sha por execução, fixture hash, registro de configuração e eventos, parada em erro/versão divergente/ausência de métrica, orçamento estimado e planos de repetição. `test_harness.py` valida parser de eventos sintéticos, geração de ablações, hashing, casos e métricas. Não houve teste de integração com CLI real (ausente). `blind_review.py` prepara material cego para avaliação humana; precisa ser exercitado com saídas reais. Não é possível afirmar que o modo restrito ou auth template funcionarão em todo plano/CLI. Mantenha sandbox externo descartável, sobretudo se habilitar Bash. Referência oficial: https://code.claude.com/docs/en/cli-reference.

- A sem skill, B original, C 2.0.2, D 2.0.3; planos independentes dos resultados antigos.
- Novos casos de desenvolvimento (4 arquitetura positiva, 4 negativos) adicionados aos 20 casos fornecidos. Não são holdout independente. Registro de ativação separa tentativa/sucesso, F1, recall, falsos positivos e leitura confirmada. O observador mede Read com resultado de sucesso, não toda leitura possível. Não declare que toda referência não listada é irrelevante.
- Ablações R (referências especializadas), T (scripts), K (BM25), V (auditoria visual), P (política de profundidade) construídas a partir do snapshot D. R/T/K removem ponteiros operacionais para arquivos retirados. V/P são políticas textuais, devem ter aderência comprovada nos traces. Todos os braços permanecem NÃO TESTADOS em execução real. A ablação histórica permanece retirada.
- Sete concorrentes podem ser apontadas pelo runner a partir dos SKILL.md recebidos. Vercel e Impeccable requerem pacote auditado do upstream; Dwsy bloqueado pela licença/código ausente. As combinações ainda requerem pré-registro/implementação da instalação simultânea. Não foram executadas. 
- Piloto de qualidade preparado: 2 tarefas × 3 versões × 1 repetição = 6 execuções, tetos de exemplo US$1/execução, US$6/lote. Piloto de ativação: 4 pedidos × 3 versões = 12, US$0,15/execução (US$1,80 teto proposto). Total de tetos US$7,80, não cobrança prevista nem garantia. Limite estimado do CLI pode ser ultrapassado. Zero chamadas realizadas nesta revisão.
- Holdout independente, ≥3 repetições, avaliação por resultados, rubrica pré-fixada, testes por especialidade, integração a projeto real e comparação de custo ficam definidos em `benchmarks/v203/PROTOCOLO.md`. Não se fabricaram avaliações nem novos resultados de Claude. A validação no projeto de otimização também depende de seus arquivos e autorização.

## 4. Situação final
| Item | Status |
|---|---|
| Parser e exclusão: correções específicas | COMPROVADO pelos testes locais |
| Estrutura/descrição compacta | COMPROVADO por bytes, eficiência real NÃO TESTADA |
| Ativação, roteamento e custo Claude 2.0.3 | NÃO TESTADO |
| BM25 histórico | COMPROVADO; métricas agregadas preservadas |
| Harness, geração de variantes e parser sintético | PARCIALMENTE VALIDADO; CLI real NÃO TESTADO |
| Navegador/visual/funcional UI | BLOQUEADO |
| Revisão humana dos padrões críticos | PENDENTE |
| Holdout independente e benchmark de todas concorrentes | NÃO TESTADO |
| Integração projeto real/otimização | BLOQUEADO: não fornecido |
| Licença própria | PENDENTE da decisão do autor |

**Recomendação:** instale somente em projeto isolado para piloto. Não declare superioridade, qualidade 10/10, economia de tokens, WCAG integral ou segurança de produção antes de completar as etapas que dependem do ambiente e do usuário. A versão candidata não substitui revisão técnica humana. A arquitetura de conhecimento foi mantida; não foi expandida indiscriminadamente.
