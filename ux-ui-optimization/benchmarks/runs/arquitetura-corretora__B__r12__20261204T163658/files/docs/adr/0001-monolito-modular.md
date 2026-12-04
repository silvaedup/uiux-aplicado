# 0001. Monólito modular com módulos por contexto de negócio

Data: 2026-12-04 · Status: proposta

## Contexto
Sistema de gestão para corretora de seguros: clientes, apólices, sinistros e financeiro.
Equipe de 2 devs. Domínio ainda sendo descoberto. Dados pessoais e, em sinistros,
dados sensíveis (saúde, boletins de ocorrência), portanto a LGPD se aplica.
Volume esperado: dezenas de usuários internos, milhares a dezenas de milhares de apólices.

## Opções consideradas
1. **Monólito modular** (um deploy, um banco, módulos Clientes / Apólices / Sinistros /
   Financeiro com fronteiras impostas por regra de import e testes de arquitetura).
   Custo baixo de infra e operação; transações ACID entre módulos; refatoração barata.
   Contra: exige disciplina para não virar "bola de lama".
2. **Microsserviços** (um serviço por módulo). Deploy e escala independentes.
   Contra: rede, consistência eventual, observabilidade distribuída e N pipelines
   para 2 pessoas manterem; fronteiras erradas custam redesenho.

## Decisão
Opção 1. Um repositório, uma aplicação, um PostgreSQL. Cada módulo expõe uma
interface pública (serviços de aplicação + eventos internos) e é dono das suas tabelas
(schema por módulo). Nenhum módulo lê tabela de outro diretamente.

## Consequências
- Mais fácil: entregar rápido, transações consistentes (ex.: baixa de comissão +
  lançamento financeiro), um só ambiente para operar.
- Mais difícil: escalar um módulo isolado (improvável no volume previsto).
- Risco assumido: acoplamento se as regras de fronteira não forem verificadas no CI.

## Gatilho para revisitar
- Uma terceira equipe/squad trabalhando em um módulo específico; ou
- Um módulo com necessidade própria de escala/deploy (ex.: portal do cliente público
  com tráfego ordens de grandeza acima do sistema interno); ou
- Integrações com seguradoras virando processamento pesado em lote que afeta a latência
  do uso interno (primeiro passo: worker separado, não microsserviço).
