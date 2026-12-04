# 0001 — Painel de sinistros como SPA + API em monólito modular com banco próprio

- Status: proposta
- Data: 2026-12-04
- Responsáveis (quem vai manter): a definir

## Contexto
A equipe interna (estimativa: 5–30 pessoas) precisa de uma fila de sinistros abertos com filtros, status, SLA e atribuição. O volume esperado é pequeno: alguns milhares de abertos e menos de 10 mil novos por mês. O que pesa no projeto é a consistência das transições de status, a auditoria e a LGPD, não a escala. Ainda não se sabe onde o dado oficial do sinistro fica (pergunta aberta em `docs/painel-sinistros.md`).

## Opções consideradas
| Opção | Prós | Contras | Custo (construir/operar) | Risco |
|---|---|---|---|---|
| A. Monólito modular + PostgreSQL próprio | Controle total de filtros, SLA e histórico; 1 deploy; fácil de testar | Precisa sincronizar se o dado oficial estiver em outro sistema | Baixo/baixo | Divergência com o sistema oficial |
| B. BFF fino sobre o sistema core | Sem cópia de dados; entrega rápida se o core tiver boa API | Herda latência, limites e falhas do core | Baixo/médio | Painel lento ou incompleto |
| C. Microsserviços | Escala e deploy independentes | Complexidade desproporcional para a equipe e o volume | Alto/alto | Custo sem retorno |

## Decisão
**A**, com o módulo `sinistros` isolado (domínio sem dependência de infraestrutura), **desde que o painel seja o dono do dado**. Se o dado oficial estiver no core, a decisão passa a ser B com uma tabela de leitura sincronizada, mantendo a mesma API para o front.

## Consequências
- Positivas: regras de status e SLA testáveis num só lugar; paginação por cursor e busca com índices sob nosso controle; front desacoplado da origem do dado pelo contrato `/api/v1`.
- Negativas e mitigação: um único deploy para tudo. A mitigação são os limites de módulo explícitos e a proibição de importar entre módulos fora da camada `application`.
- O que fica mais difícil de mudar depois: o modelo de status e o formato do contrato `GET /sinistros`. Por isso devem ser validados antes da implementação.

## Gatilho para revisitar
- p95 de `GET /sinistros` acima de 500 ms por 2 semanas com os índices previstos; ou
- uma segunda equipe passa a mudar o módulo `sinistros` com frequência e os deploys entram em conflito; ou
- o painel precisa refletir em menos de 1 min mudanças feitas no core (aí vale reavaliar eventos/CDC).
