# 0002. Multi-tenancy: banco compartilhado com `clinica_id` e Row-Level Security

Data: 2026-12-04 · Status: proposta

## Contexto
Cada clínica é um tenant. Prontuário e dados de tutores (dados pessoais, LGPD) não podem vazar entre clínicas.
Previsão para o primeiro ano: dezenas a poucas centenas de clínicas pequenas e médias. Equipe de 3 devs.

## Opções consideradas
1. **Banco compartilhado, coluna `clinica_id` em toda tabela + Row-Level Security (RLS) do Postgres.**
   - Prós: uma migração para todos, onboarding instantâneo, infra barata, relatórios globais fáceis.
   - Contras: um esquecimento de filtro vazaria dados (mitigado pela RLS); "vizinho barulhento".
2. **Schema por clínica.**
   - Prós: isolamento mais forte.
   - Contras: migrações em N schemas, pool de conexões e ferramentas sofrem com centenas de schemas.
3. **Banco por clínica.**
   - Prós: isolamento máximo, backup/restauração por cliente.
   - Contras: custo e operação inviáveis para 3 devs com clínicas pagando pouco.

## Decisão
Opção 1. Toda tabela de negócio tem `clinica_id NOT NULL`, índices compostos começando por `clinica_id`
e política RLS `clinica_id = current_setting('app.clinica_id')::uuid`. O middleware abre a transação
e faz `SET LOCAL app.clinica_id` a partir do usuário autenticado. A aplicação conecta com um papel sem `BYPASSRLS`.
Teste automatizado obrigatório: usuário da clínica A tenta ler e alterar registro da clínica B e falha.

## Consequências
- Mais fácil: operar, migrar, criar clínica nova pelo cadastro self-service.
- Mais difícil: jobs e tarefas administrativas precisam definir o tenant explicitamente; restauração de uma única clínica exige script.
- Risco assumido: performance compartilhada; monitorar consultas lentas por clínica.

## Gatilho para revisitar
- Cliente grande (rede de clínicas) exigindo isolamento físico por contrato.
- Uma clínica responde por fatia desproporcional da carga do banco.
