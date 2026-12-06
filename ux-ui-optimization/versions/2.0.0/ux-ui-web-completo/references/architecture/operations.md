# Operação: observabilidade, entrega, dados e continuidade

## 1. Observabilidade
- **Logs** estruturados (JSON) com id de correlação, tenant, usuário (pseudonimizado), sem dados pessoais/segredos.
- **Métricas**: RED por endpoint (taxa, erros, duração p50/p95/p99), USE por recurso (uso, saturação, erros), métricas de negócio (sinistros abertos/h, falhas de integração por parceiro), atraso de filas.
- **Tracing** distribuído (OpenTelemetry) quando houver mais de um processo na requisição.
- **Alertas** sobre sintomas que afetam pessoas (SLO), não sobre toda métrica; cada alerta com runbook.
- **SLO** com orçamento de erro; ajuda a decidir entre feature e estabilidade.

## 2. CI/CD
Pipeline: lint → testes → build reproduzível → varredura (dependências, segredos, SAST) → deploy em homologação → testes de fumaça → produção. Deploy frequente e pequeno; estratégia por risco: rolling, blue-green ou canário; feature flags para separar deploy de liberação.

## 3. Migrações de banco
- Versionadas no repositório (Flyway, Liquibase, Prisma, Alembic, EF, Rails), aplicadas pelo pipeline, testadas com cópia anonimizada de volume real.
- **Expandir → migrar → contrair**: adicionar coluna nullable/nova tabela → código grava nas duas/backfill em lotes → ler da nova → remover a antiga depois. Nunca renomear/remover no mesmo deploy que o código depende.
- Operações longas (índice, backfill) sem travar tabela (`CREATE INDEX CONCURRENTLY` no PostgreSQL), em lotes, com retomada.

## 4. Rollback
Código: reversão rápida para a versão anterior (artefato imutável). Banco: migração compatível com a versão anterior do código (por isso expandir/contrair); rollback de dados por migração reversa testada ou restauração pontual. Feature flag como primeiro "rollback".

## 5. Backup e recuperação de desastre
- **RPO** (quanto dado posso perder) e **RTO** (em quanto tempo volto) por sistema, definidos com o negócio.
- Backup automatizado + PITR (recuperação para um instante) para RPO de minutos; cópia em outra região/conta; imutável contra ransomware.
- **Teste de restauração** periódico com tempo medido; backup não testado não conta.
- DR: de backup-e-restauração (RTO horas) a ativo-ativo (RTO minutos, custo alto). Escolha pelo custo da indisponibilidade.

## 6. Infraestrutura como código
Terraform/OpenTofu, Pulumi, CloudFormation/Bicep: ambientes reproduzíveis, revisão por PR, estado remoto com lock, módulos por componente, sem segredos no código, detecção de desvio.

## 7. Custo (FinOps)
Tags por sistema/ambiente/tenant; orçamento e alerta; desligar não-produção fora do horário; dimensionamento pelo uso medido; armazenamento com ciclo de vida; reservas/planos de economia para carga estável; custo por transação de negócio como métrica.

## 8. Processamento assíncrono
Jobs idempotentes com retentativa limitada, DLQ e reprocessamento; agendamentos com trava distribuída (um executor); visibilidade (fila, idade da mensagem mais antiga, falhas).
