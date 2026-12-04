# 0002 — Multi-tenant em banco compartilhado com tenant_id + RLS

Status: proposto · Data: 2026-12-04

## Contexto
Muitas clínicas pequenas, sem exigência contratual de isolamento físico. O prontuário e os dados de tutores (LGPD) tornam o vazamento entre clínicas o pior risco do produto.

## Opções
- A. Banco e schema compartilhados, `tenant_id` + Row-Level Security
- B. Schema por clínica
- C. Banco por clínica

## Decisão
A, com duas barreiras: (1) repositórios com escopo de tenant obrigatório, tenant derivado da sessão; (2) RLS no PostgreSQL com `SET LOCAL app.tenant_id` por transação e papel de aplicação sem BYPASSRLS. Testes automatizados de vazamento em todas as rotas. Arquivos em `tenants/{id}/`.

## Consequências
+ Uma migração, um backup, custo por clínica próximo de zero.
− Restaurar uma única clínica exige restauração paralela + cópia seletiva (procedimento ensaiado antes do lançamento).
− Uma clínica grande pode afetar as outras → limites por plano e jobs em lote por tenant.

## Gatilho para revisitar
Primeiro contrato que exija banco dedicado ou restauração individual com RPO curto, OU uma clínica com > 20% da carga total → mover essa clínica para banco próprio (camada de roteamento de tenant já isolada em `shared/tenant`).
