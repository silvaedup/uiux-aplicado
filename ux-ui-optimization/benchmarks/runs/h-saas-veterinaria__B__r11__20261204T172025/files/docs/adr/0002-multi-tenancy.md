# 0002. Multi-tenancy: banco compartilhado com tenant_id e Row-Level Security

Data: 2026-12-04 · Status: proposta

## Contexto
Cada clínica (tenant) vê só os próprios dados. Prontuário e dados de tutores são sensíveis (LGPD).
Esperado: dezenas a poucas centenas de clínicas no primeiro ano, cada uma pequena.

## Opções consideradas
1. **Banco compartilhado, `tenant_id` em toda tabela + RLS do PostgreSQL.**
   Prós: uma migração, custo baixo, relatórios internos simples. RLS é uma segunda barreira se o código esquecer um filtro.
   Contras: vazamento possível se RLS for mal configurado; "vizinho barulhento".
2. **Schema por tenant.** Isolamento melhor; migrações N vezes, pool de conexões complica a partir de centenas de tenants.
3. **Banco por tenant.** Isolamento máximo; custo e operação incompatíveis com 3 devs.

## Decisão
Opção 1. `tenant_id` NOT NULL em toda tabela de negócio, entrando em índices compostos
(`(tenant_id, ...)`). A aplicação seta `SET LOCAL app.tenant_id` por transação a partir do token;
políticas RLS em todas as tabelas; o usuário de banco da aplicação não é dono das tabelas (não ignora RLS).
Teste automatizado: para cada endpoint, usuário do tenant A não lê nem altera dado do tenant B.

## Consequências
Mais fácil: operar, migrar, fazer backup único.
Mais difícil: exportar/excluir dados de um único tenant (precisa de rotina própria — exigida também pela LGPD).
Risco: job em background sem tenant setado; mitigar falhando a query quando `app.tenant_id` não está definido.

## Gatilho para revisitar
- Cliente (ex.: rede hospitalar) exigir isolamento físico por contrato.
- Um tenant concentrar carga que degrade os demais.
