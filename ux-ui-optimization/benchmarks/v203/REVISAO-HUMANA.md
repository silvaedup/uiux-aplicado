# Revisão humana independente — padrões críticos
**Pendente.** Não é suficiente aceitar os testes do implementador como revisão humana. Encaminhe os módulos, os respectivos testes, e o contrato abaixo a um revisor que não participou da implementação. Registre nome/identificador do revisor, versão/hash, data, cenários, decisão e evidência; não use dados reais.

## Valores monetários
Arquivos: `development/ux-ui-web-completo/assets/patterns/money.mjs`, `tests/money.test.mjs`, referência `money-and-numbers.md` e fixture `gastos.html`.
- Teste separadores inválidos, whitespace, sinal/símbolo, valores incompletos, locale pt-BR/en-US, negativos, zeros, limites, round-trip de todos os dígitos e soma inteira.
- Verifique que nenhum valor inválido vira valor persistível; no blur o valor válido deve ser apresentado para confirmação. Validação de servidor e regra de arredondamento são obrigatórias; o parser demonstrativo não substitui regras financeiras de negócio.
- Valide tratamento de dados legados e erro de persistência; revise política de moeda com duas casas.

## Exclusão e desfazer
Arquivos: `assets/patterns/deferred-delete.mjs`, `tests/deferred-delete.test.mjs`, `destructive-actions.md` e fixture `gastos.html`.
- Reproduza exclusões consecutivas, lote parcial, rollback/restauração parcial, resposta perdida após commit, repetição, resposta fora de ordem, prazo/pausa, fechar/recarregar, duas abas simultâneas, restauração de operação antiga, dados corrompidos e falta de Web Locks.
- Verifique que `undefined` do adaptador só representa sucesso integral atômico; resposta parcial informa IDs confirmados e exige reconciliação. O servidor deve validar a mesma operação/versão, autorização, tenant e idempotência. Expurgo separado, desabilitado por padrão. Web Locks só protege escritores cooperativos; para produção use transação/controle de versão no servidor/IndexedDB.
- Verifique foco, mensagem clara de falha parcial, alternativa de restauração e retenção. Pausar aviso não comprova WCAG integral. Evite retenção menor que o prazo prometido. Revise falhas dos callbacks UI e acessibilidade manual. Os testes de locks aqui são simulados, não substituem concorrência real multiaba.

## Aceite
| Item | Resultado | Evidência | Gravidade | Correção |
|---|---|---|---|---|
| Dinheiro e precisão | PENDENTE | — | — | — |
| Exclusão e restauração | PENDENTE | — | — | — |
| Multiaba e retenção | PENDENTE | — | — | — |
| Validação de servidor | PENDENTE (fixture não tem servidor de negócio) | — | — | — |
| UI/teclado/navegador | BLOQUEADO neste ambiente | — | — | — |

Não aprovar uso em produção financeira/corporativa apenas por testes locais. A licença própria continua escolha do proprietário.
