# 0001 — Monólito modular com PostgreSQL, um esquema por módulo

- Status: proposta
- Data: 2026-12-04
- Responsáveis (quem vai manter): os 2 devs do projeto

## Contexto
Sistema de gestão para corretora de seguros: clientes, apólices (emitidas por várias seguradoras), sinistros e financeiro (comissões, repasses, contas).
Equipe de 2 devs. Volume típico de corretora: dezenas de milhares de apólices, centenas de sinistros por mês. Isso dá menos de 1 requisição de escrita por segundo, então escala não é o problema.
Os problemas reais são consistência (apólice ↔ parcela ↔ comissão), trilha de auditoria de valores, LGPD (dados pessoais e, em alguns ramos, dados de saúde) e integração com seguradoras.

## Opções consideradas
| Opção | Prós | Contras | Custo (construir/operar) | Risco |
|---|---|---|---|---|
| A. Monólito modular (1 deploy, 1 PostgreSQL, 1 esquema por módulo) | Transação ACID entre apólice e comissão; 1 pipeline; refatorar fronteiras é barato | Exige disciplina de dependência entre módulos (teste de arquitetura) | Baixo / ~1 app + 1 banco gerenciado | Fronteiras se degradam sem regra automatizada |
| B. Microsserviços (clientes, apólices, sinistros, financeiro) | Deploy independente | Consistência eventual em dinheiro, 4 pipelines, rastreamento distribuído, contratos. 2 devs operando tudo | Alto / 4+ serviços, mensageria, observabilidade | Domínio ainda instável: fronteiras erradas custam caro |
| C. Monólito sem módulos (MVC por camada técnica) | Mais rápido nas primeiras semanas | Vira acoplamento total em ~1 ano; difícil extrair qualquer parte | Baixo no início, alto depois | Dívida estrutural |

## Decisão
Opção A. Os requisitos críticos (consistência financeira e auditoria) ficam mais simples com uma transação ACID. Com 2 devs não há equipes independentes para justificar B.
Regras:
- Módulos por capacidade de negócio: `clientes`, `apolices`, `sinistros`, `financeiro`, `integracoes`, `identidade` (auth/permissões/auditoria).
- Cada módulo é dono das suas tabelas (esquema PostgreSQL próprio). Outro módulo não lê nem escreve essas tabelas: usa a API pública do módulo (funções/serviços exportados).
- Efeitos entre módulos usam eventos internos gravados com outbox (ex.: `ApoliceEmitida` → financeiro gera comissões previstas).
- Teste de arquitetura no CI bloqueia import proibido entre módulos.

## Consequências
- Positivas: um deploy, um banco, backup único, depuração simples, transações locais.
- Negativas e mitigação: risco de acoplamento, mitigado pelo teste de arquitetura e pelos esquemas separados. Um módulo pesado (ex.: importação de arquivos de seguradora) pode afetar o resto, mitigado por um worker separado do mesmo código.
- Mais difícil de mudar depois: o modelo de dados de apólice/endosso e de comissão. Vale validar com usuários reais antes de consolidar.

## Gatilho para revisitar
- Um 3º dev ou time passa a trabalhar de forma contínua em um único módulo e os deploys começam a se bloquear (mais de 2 conflitos/semana).
- As integrações com seguradoras passam a consumir mais de 50% da CPU/tempo de banco: extrair `integracoes` como serviço.
- O p95 das telas principais passa de 500 ms por 2 semanas por causa de relatórios: criar réplica de leitura/esquema de relatórios.
