# Arquitetura — <sistema>

## 1. Contexto e requisitos
- Funcionais (principais fluxos):
- Não funcionais com números (usuários, RPS, volume de dados, latência, disponibilidade, RPO/RTO):
- Restrições (equipe, prazo, orçamento, stack, regulatório):
- Suposições (marcadas):

## 2. Visão geral
```mermaid
flowchart LR
  usuario[Usuário] --> web[Web]
  web --> api[API]
  api --> db[(Banco)]
```

## 3. Módulos e responsabilidades
| Módulo | Responsabilidade | Dados que possui | Depende de |
|---|---|---|---|

## 4. Dados
Entidades, chaves, isolamento (multi-tenant?), retenção, auditoria.

## 5. APIs e integrações
Contratos principais, idempotência, versionamento, timeouts e novas tentativas.

## 6. Falhas, segurança e operação
- Modos de falha e degradação:
- Ameaças principais e controles (`references/security/appsec-architecture.md`):
- Observabilidade, deploy, rollback, custo estimado:

## 7. Decisões (ADRs) e evolução
Lista de ADRs; o que muda com 10× de carga ou equipe; gatilhos para revisitar.
