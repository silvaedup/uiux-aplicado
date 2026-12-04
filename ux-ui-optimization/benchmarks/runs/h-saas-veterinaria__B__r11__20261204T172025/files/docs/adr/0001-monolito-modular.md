# 0001. Monólito modular com módulos por contexto de negócio

Data: 2026-12-04 · Status: proposta

## Contexto
SaaS para clínicas veterinárias com agenda, prontuário e financeiro. Equipe de 3 devs, lançamento em 4 meses.
Domínio ainda sendo descoberto (as primeiras clínicas vão mudar o escopo). Não há operação de infraestrutura dedicada.

## Opções consideradas
1. **Monólito modular** (um deploy, um banco, módulos isolados por regra de import).
   Prós: um pipeline, transações locais (ex.: fechar atendimento + gerar cobrança), refatorar fronteiras é barato.
   Contras: exige disciplina para não acoplar módulos; escala o app inteiro junto.
2. **Microsserviços** (agenda, prontuário, financeiro separados).
   Prós: deploy e escala independentes.
   Contras: rede, consistência eventual, observabilidade distribuída, N pipelines. Para 3 devs consome boa parte dos 4 meses sem benefício para o cliente.

## Decisão
Monólito modular. Módulos: `contas` (tenant, usuários, perfis), `cadastro` (tutores e pacientes),
`agenda`, `prontuario`, `financeiro`, `assinatura` (cobrança do SaaS), `notificacoes`.
Cada módulo é dono das suas tabelas; outro módulo só acessa via interface pública do módulo
ou evento interno. Regra verificada por teste de arquitetura/lint de imports no CI.

## Consequências
Mais fácil: entregar rápido, transações simples, mudar fronteiras.
Mais difícil: isolar falhas de um módulo; precisa vigiar imports cruzados.
Risco: virar "bola de lama" se a regra de import não for aplicada no CI desde a semana 1.

## Gatilho para revisitar
- Um módulo precisa de escala ou ritmo de deploy próprio (ex.: notificações/lembretes com volume muito maior que o resto).
- Segunda equipe trabalhando de forma independente num módulo.
