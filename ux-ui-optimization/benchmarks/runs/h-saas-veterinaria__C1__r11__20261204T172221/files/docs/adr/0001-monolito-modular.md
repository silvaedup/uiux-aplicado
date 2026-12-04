# 0001 — Construir a v1 como monólito modular com um PostgreSQL

- Status: proposta
- Data: 2026-12-04
- Responsáveis (quem vai manter): os 3 devs

## Contexto
SaaS para clínicas veterinárias com agenda, prontuário e financeiro. Time de 3 devs, lançamento em 16 semanas. Carga estimada no ano 1: ~100 clínicas, ~5 mil atendimentos/dia (≈ 0,06 escritas/s, pico ~20 req/s). O fluxo principal (agendar → atender → cobrar) cruza os três módulos e precisa de consistência. O domínio ainda vai mudar com os primeiros clientes.

## Opções consideradas
| Opção | Prós | Contras | Custo (construir/operar) | Risco |
|---|---|---|---|---|
| A. Monólito modular | 1 deploy, transação única, refatoração barata | Fronteiras podem se degradar | Baixo/baixo | Acoplamento entre módulos |
| B. Microsserviços (agenda, prontuário, financeiro) | Deploy independente | Saga/outbox, rede, tracing; 1 dev por serviço | Alto/alto | Não lançar no prazo |

## Decisão
A. Módulos por capacidade de negócio (`platform`, `clinic`, `patients`, `scheduling`, `medical_records`, `billing`, `subscription`), cada um dono das suas tabelas, comunicando-se por interface pública ou evento interno. Fronteiras verificadas no CI por lint de dependências. Fila de jobs no próprio Postgres; worker é o mesmo código em outro processo.

## Consequências
- Positivas: menos infraestrutura, consistência transacional, os 3 devs mexem em tudo.
- Negativas e mitigação: risco de acoplamento → lint de fronteiras no CI e proibição de JOIN entre tabelas de módulos diferentes.
- O que fica mais difícil de mudar depois: escalar um módulo de forma independente (hoje não há necessidade).

## Gatilho para revisitar
- Um módulo precisa de ritmo de deploy ou escala muito diferente dos outros por mais de 1 mês; ou
- o time passa de ~8 devs com 2+ times disputando o mesmo código; ou
- p95 da API > 300 ms por 2 semanas com causa num módulo específico que não se resolve com índice ou cache.
