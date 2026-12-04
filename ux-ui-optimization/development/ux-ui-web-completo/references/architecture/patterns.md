# Estilos e padrões arquiteturais: quando cada um vale

Nenhum é padrão automático. Para catálogo pesquisável: `python3 scripts/search_knowledge.py "<problema>" --category architecture-patterns`.

## 1. Estilos
| Estilo | Vale quando | Custa | Sinais de que é cedo demais |
|---|---|---|---|
| **Monólito simples** | Produto novo, 1 equipe pequena, domínio pequeno | Fronteiras se degradam sem disciplina | — |
| **Monólito modular** | 1–3 equipes; domínio com áreas claras; quer deploy simples | Exige regras de dependência entre módulos (testes de arquitetura, lint de import) | — |
| **Microsserviços** | Equipes independentes com fronteiras estáveis; necessidades de escala/deploy/tecnologia distintas por área | Rede, observabilidade distribuída, consistência eventual, contratos, plataforma | Fronteiras mudando todo mês; uma equipe; sem CI/CD e observabilidade maduros |
| **Orientado a eventos** | Vários consumidores reagem a fatos; integração desacoplada; auditoria natural | Depuração difícil, ordem e duplicidade, evolução de esquema | Fluxo síncrono simples com 1 consumidor |
| **Serverless** | Carga intermitente, picos, tarefas isoladas | Cold start, limites de execução, lock-in, custo em alto volume constante | Processamento contínuo e pesado |
| **Camadas / Hexagonal / Clean** (organização interna) | Regras de negócio relevantes que precisam ser testadas sem infraestrutura | Indireção; abstração prematura em CRUD simples | CRUD sem regra: camadas viram repasse |
Migração gradual de legado: **strangler fig** (roteador na frente, extrair por capacidade, desligar o antigo por partes) em vez de reescrita total.

## 2. Comunicação
- Síncrona (HTTP/gRPC): simples, acoplamento temporal; use timeout, retry só em idempotente, circuit breaker para dependência instável.
- Assíncrona (fila/stream): desacopla disponibilidade; exige idempotência no consumidor, DLQ, monitorar atraso, contrato versionado de mensagem.
- Fila de tarefas (jobs) vs log de eventos (Kafka/streams): fila para trabalho a fazer; log para fatos que vários leem e podem reler.

## 3. Consistência e transações
- Dentro de um módulo/banco: transação ACID; invariantes no agregado.
- Entre módulos/serviços: consistência eventual com **outbox transacional** (grava evento na mesma transação, publicador separado) e consumidores idempotentes (tabela de mensagens processadas ou chave natural).
- Processos longos: **saga** (orquestrada para fluxos com muitas regras; coreografada para poucos passos) com compensações explícitas.
- Concorrência: bloqueio otimista (versão) por padrão; pessimista para recurso disputado curto; nunca "última gravação vence" em dado de negócio.
- Idempotência: `Idempotency-Key` em comandos externos; operações naturalmente idempotentes (PUT com estado final).

## 4. Dados
Relacional (PostgreSQL) como padrão para dados de negócio com relações e transações; documento quando o agregado é lido inteiro e o esquema varia; chave-valor para cache/sessão; busca (OpenSearch) como índice derivado, não fonte; séries temporais para métricas. Um banco por serviço em microsserviços; um esquema por módulo no monólito modular. CQRS só quando leitura e escrita têm formas e cargas realmente diferentes.

## 5. Cache
O quê, onde (navegador, CDN, aplicação, banco), por quanto tempo, como invalida, o que acontece se estiver desatualizado. Cache-aside como padrão; nunca dado de outro tenant/usuário em chave compartilhada; proteção contra avalanche (TTL com jitter, coalescência).

## 6. Resiliência
Timeouts em toda chamada; retries limitados com backoff + jitter; circuit breaker; bulkhead (pools separados); degradação graciosa (funcionalidade reduzida em vez de erro total); filas para absorver picos; limites por tenant.

## 7. Integrações com terceiros (seguradoras, bancos, governo)
Camada anticorrupção (traduz o modelo deles para o seu); fila/retentativa com idempotência; registro bruto do que foi enviado e recebido (auditoria, com dados pessoais protegidos); simulador para teste; contrato versionado; monitoramento por parceiro.

## 8. Escalabilidade
Escale verticalmente primeiro quando é barato; horizontal exige estado fora do processo (sessão, arquivos). Réplicas de leitura para relatório; particionamento só com dado medido. Gargalo provável em sistemas de gestão: consultas sem índice, relatórios pesados no banco transacional, N+1.
