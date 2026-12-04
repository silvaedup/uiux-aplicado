# 0002 — Multi-tenancy com banco e esquema compartilhados, `clinic_id` + Row-Level Security

- Status: proposta
- Data: 2026-12-04
- Responsáveis (quem vai manter): os 3 devs

## Contexto
Cada clínica é um tenant. Os dados incluem dados pessoais de tutores (LGPD) e prontuários com dever de guarda. Público inicial: clínicas pequenas e médias, muitas e com volume parecido. Nenhuma exigência contratual conhecida de isolamento físico. Time de 3 sem pessoa dedicada a operação.

## Opções consideradas
| Opção | Prós | Contras | Custo (construir/operar) | Risco |
|---|---|---|---|---|
| A. Compartilhado + `clinic_id` + RLS | 1 migração, 1 backup, custo mínimo por clínica | Restaurar 1 clínica exige exportação lógica; vazamento se o filtro e o RLS falharem | Baixo/baixo | Vazamento entre clínicas (mitigado por RLS + testes) |
| B. Esquema por clínica | Isolamento lógico mais forte | Migração × N esquemas; pool de conexões e ORM mais complexos | Médio/médio | Migração parcial deixando clínicas em versões diferentes |
| C. Banco por clínica | Isolamento e restauração individuais | Provisionamento e operação de N bancos; caro para plano pequeno | Alto/alto | Inviável para 3 devs |

## Decisão
A. `clinic_id NOT NULL` em toda tabela de negócio, vindo sempre da sessão. Escopo obrigatório no repositório/ORM **e** política RLS no Postgres (`SET LOCAL app.clinic_id` por transação) como segunda barreira. Usuário de banco da aplicação sem posse das tabelas. Índices e chaves únicas começam por `clinic_id`. Storage em `tenants/{clinic_id}/`. Teste automatizado de vazamento entre clínicas em toda rota, rodando no CI. Exportação lógica noturna por clínica para permitir restauração individual (procedimento ensaiado antes do lançamento). A camada de resolução de tenant fica isolada para permitir mover uma clínica para banco próprio no futuro.

## Consequências
- Positivas: operação simples, custo por clínica baixo, planos baratos viáveis.
- Negativas e mitigação: risco de vazamento → duas barreiras + teste de vazamento; vizinho barulhento → jobs e relatórios iteram por clínica com limite; restauração individual → exportação lógica por clínica.
- O que fica mais difícil de mudar depois: migrar todas as clínicas para silo (raramente necessário; mover clínicas específicas é viável).

## Gatilho para revisitar
- Primeira clínica ou rede que exige banco dedicado em contrato (adotar modelo híbrido só para ela); ou
- uma clínica com volume > 20× a mediana causando impacto mensurável nas outras; ou
- falha de RLS ou do teste de vazamento detectada em produção.
