# 0001. Monólito modular com módulos por contexto de negócio

Data: 2026-12-04 · Status: proposta

## Contexto
SaaS para clínicas veterinárias com agenda, prontuário e financeiro. Equipe de 3 devs, lançamento em 4 meses.
O domínio ainda vai mudar muito com o feedback das primeiras clínicas. Não há requisito de escala
ou de deploy independente que justifique serviços separados.

## Opções consideradas
1. **Monólito modular** (um deploy, um banco Postgres, módulos com fronteiras explícitas).
   - Prós: um pipeline, transações locais (ex.: fechar atendimento e gerar cobrança juntos), depuração simples, infra barata.
   - Contras: exige disciplina para não virar "big ball of mud"; tudo escala junto.
2. **Microsserviços** (agenda, prontuário, financeiro separados).
   - Prós: deploy e escala independentes.
   - Contras: 3 devs mantendo N pipelines, rede entre serviços, consistência eventual, rastreamento distribuído.
     Fronteiras desenhadas antes de conhecer o domínio costumam ser redesenhadas. Consome boa parte dos 4 meses em infraestrutura.

## Decisão
Monólito modular. Módulos: `identidade` (clínicas, usuários, perfis), `cadastro` (tutores e pacientes),
`agenda`, `prontuario`, `financeiro`, `notificacoes`, `assinatura` (cobrança do próprio SaaS).

Regras:
- Cada módulo é dono das suas tabelas. Outro módulo não lê nem escreve nelas direto: usa a interface pública do módulo.
- Integração assíncrona por eventos de domínio em processo (ex.: `AtendimentoConcluido` → financeiro cria lançamento a receber).
  Quando precisar de garantia, usar tabela outbox + fila baseada no próprio Postgres.
- Regras de import verificadas em CI (lint de fronteiras ou teste de arquitetura).

## Consequências
- Mais fácil: entregar rápido, refatorar fronteiras enquanto o domínio se revela, operar com pouca infra.
- Mais difícil: isolar falhas (um bug pesado derruba tudo); exige revisão para manter as fronteiras.
- Risco assumido: se as fronteiras não forem respeitadas, extrair um serviço depois fica caro.

## Gatilho para revisitar
- Um módulo precisa de escala ou ritmo de deploy muito diferente dos outros (ex.: notificações em massa travando a API).
- Uma segunda equipe passa a trabalhar de forma independente num módulo.
