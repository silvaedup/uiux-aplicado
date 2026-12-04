# 0001 — Monólito modular com PostgreSQL, módulos por capacidade de negócio

- Status: proposta
- Data: 2026-12-04
- Responsáveis (quem vai manter): os 2 devs da equipe

## Contexto
Sistema de gestão para corretora de seguros: clientes, apólices (com endossos, parcelas e renovações), sinistros e financeiro (comissões a receber das seguradoras, repasses a produtores, contas a pagar e a receber).

Requisitos não funcionais estimados (ainda não validados com a operação):
- Usuários: dezenas, internos (corretores, atendimento, financeiro, gestão).
- Volume: na casa de milhares a dezenas de milhares de apólices ativas e centenas de sinistros por mês. Isso dá menos de 1 requisição de escrita por segundo, então escala não é o problema.
- O que pesa de verdade: valores corretos (comissão, repasse), trilha de auditoria, LGPD (dados pessoais, e dados de saúde em sinistros de vida e saúde), guarda exigida pela SUSEP e integração com várias seguradoras, cada uma com seu formato.
- Restrições: 2 devs, uma única base de código e uma única pipeline.

## Opções consideradas
| Opção | Prós | Contras | Custo (construir/operar) | Risco |
|---|---|---|---|---|
| A. Monólito modular (1 deploy, 1 banco, 1 esquema por módulo) | Transação ACID entre apólice, parcela e comissão; deploy e depuração simples; fronteiras podem mudar sem custo de rede | Fronteiras se degradam sem regra automática de dependência | Baixo / baixo (1 app + 1 Postgres) | Acoplamento silencioso se não houver lint de import |
| B. Microsserviços (clientes, apólices, sinistros, financeiro) | Deploy independente | Consistência eventual justo no ponto mais sensível (dinheiro); observabilidade distribuída; 4+ pipelines para 2 pessoas | Alto / alto | Equipe gasta o tempo com infraestrutura, não com o domínio |
| C. Comprar um SaaS de gestão para corretoras | Entrega imediata; integrações com seguradoras já prontas | Pouca flexibilidade; dependência do fornecedor | Assinatura mensal | Não cobrir o diferencial do negócio |

## Decisão
A, depois de descartar C com base em evidência (comparar pelo menos 2 SaaS do mercado com os processos reais da corretora). Módulos: `clientes`, `apolices`, `sinistros`, `financeiro`, `cadastros` (seguradoras, ramos, produtores), `integracoes` (camada anticorrupção por seguradora) e `plataforma` (acesso, auditoria, documentos, notificações). Cada módulo é dono das suas tabelas e expõe uma interface pública. Nenhum módulo lê as tabelas de outro.

## Consequências
- Positivas: emitir uma apólice e gerar as comissões previstas acontece numa transação só; um deploy só; refatorar fronteiras sai barato.
- Negativas e mitigação: risco de acoplamento entre módulos. Mitigação: regra de dependência verificada no CI e eventos internos (outbox) para reações entre módulos.
- O que fica mais difícil de mudar depois: o modelo de dados de apólice, endosso, parcela e comissão. Precisa ser validado com o financeiro antes de construir.

## Gatilho para revisitar
- Um 3º time (ou mais de 5 devs) passa a contribuir no mesmo módulo; ou
- uma área precisa de escala ou ciclo de deploy próprio, medido (ex.: importação de arquivos das seguradoras degrada o p95 da aplicação acima de 500 ms por 2 semanas). Nesse caso, extrair primeiro `integracoes` como worker separado; ou
- a corretora decide vender o sistema para outras corretoras (multi-tenant). Isso pede um ADR próprio.
