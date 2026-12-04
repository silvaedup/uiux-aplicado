# Arquitetura — SaaS para clínicas veterinárias (MVP em 4 meses, 3 devs)

Status: **proposta**, ainda sem código. Nada aqui foi medido nem testado. Os números são estimativas de ordem de grandeza.

## 0. Suposições (troque se estiverem erradas)

1. Público inicial: clínicas pequenas e médias (1 a 10 veterinários, 1 a 3 recepcionistas). Nada de hospital 24h com internação na v1.
2. Uso pelo navegador no balcão e no consultório. App nativo não entra na v1, só web responsiva.
3. O time domina uma stack web (TypeScript, Python, Ruby, PHP, tanto faz). **Usem a stack que já dominam.** Em 4 meses não sobra tempo para aprender uma nova. O único item que eu fixaria é o **PostgreSQL**, por causa do RLS (ver ADR 0002).
4. "Financeiro" na v1 = contas a receber da clínica (cobrar o tutor), caixa do dia e relatórios simples. Nota fiscal e contas a pagar completas ficam para depois (ver §8).

Três perguntas que mudam o desenho:
- Alguma rede de clínicas vai exigir **banco separado** em contrato? (muda o modelo de tenancy)
- A v1 precisa emitir **NFS-e**? (é o maior risco de prazo: cada município tem regras próprias)
- Vão cobrar a **assinatura do SaaS** com cobrança automática desde o primeiro dia, ou manualmente no começo?

## 1. Requisitos

### Funcionais por perfil
| Perfil | Faz |
|---|---|
| Recepção | Cadastra tutor e animal, agenda, confirma, faz check-in, recebe pagamento, fecha o caixa |
| Veterinário | Vê a própria agenda, abre atendimento, registra anamnese, exame, diagnóstico, prescrição e vacina, anexa exames, assina o prontuário |
| Gestor/dono | Tudo acima + usuários e permissões, tabela de serviços e preços, relatórios financeiros, configurações da clínica |
| Suporte (nós) | Acesso de emergência ("break-glass"), sempre com registro e motivo |
| Tutor (v2) | Recebe lembrete de consulta e vacina, confirma presença |

### Não funcionais (com número)
| Item | Meta v1 | Por quê |
|---|---|---|
| Escala | 100 clínicas no ano 1, ~50 atendimentos/dia cada ≈ 5 mil/dia ≈ **0,06 req/s de escrita**, pico talvez 20 req/s | Escala **não** é o problema. Isolamento, consistência e auditoria são |
| Latência | p95 < 300 ms nas telas de agenda e prontuário | Recepção com fila no balcão |
| Disponibilidade | 99,5% (~3,6 h/mês fora), em horário comercial | Clínica parada = cliente cancelando |
| RPO / RTO | RPO ≤ 5 min (PITR do Postgres gerenciado) / RTO ≤ 4 h | Perder prontuário é inaceitável |
| Retenção | Prontuário guardado pelo prazo do CFMV (confirmar o prazo vigente com jurídico); financeiro por 5 anos (fiscal) | Obrigação legal prevalece sobre pedido de eliminação (LGPD art. 16) |
| Auditoria | Toda alteração de prontuário e de valor financeiro: quem, quando, antes/depois | Prontuário é documento legal |
| Custo de infra | < R$ 1.500/mês até ~100 clínicas | Plano pequeno precisa caber |

### Restrições
3 devs, 16 semanas ≈ 48 dev-semanas. Descontando ~25% de infra, bugs, suporte a pilotos e imprevistos, sobram **~36 dev-semanas de funcionalidade**. Tudo abaixo foi dimensionado para isso.

## 2. Opções de estilo arquitetural

| Critério | **A. Monólito modular** (1 app, 1 Postgres, módulos por domínio) | B. Microsserviços (agenda, prontuário, financeiro separados) |
|---|---|---|
| Atende os requisitos críticos? | Sim. Transação única entre agenda → atendimento → cobrança | Sim, mas a consistência entre serviços exige saga/outbox |
| Complexidade operacional | 1 deploy, 1 banco, 1 pipeline | 3+ deploys, rede entre serviços, tracing distribuído |
| Custo | 1 app + 1 banco gerenciado | ~3× infra + tempo de plataforma |
| Equipe de 3 | Todos mexem em tudo sem atrito | 1 dev por serviço = ninguém cobre férias |
| Tempo até entregar | Mais rápido | Perde-se 4 a 6 semanas em plataforma |
| Reversibilidade | Módulos com fronteira clara podem virar serviço depois | Juntar serviços de volta é caro |
| Risco principal | Módulos se acoplarem com o tempo | Não lançar em 4 meses |

**Recomendação: A, monólito modular.** O domínio ainda vai mudar muito com os primeiros clientes, a carga é mínima e o time é pequeno. As fronteiras entre módulos são o que permite separar um serviço depois, se aparecer motivo concreto (ADR 0001).

Para tenancy, a recomendação é **banco e esquema compartilhados, `clinic_id` em toda tabela, mais RLS no Postgres** (ADR 0002).

## 3. Visão de containers

```mermaid
flowchart LR
  subgraph Usuarios
    R[Recepção / Vet / Gestor<br/>navegador]
  end
  R -->|HTTPS| WEB[Front-end SPA ou SSR]
  WEB -->|API JSON + sessão| API[Monólito modular<br/>API + regras]
  API --> PG[(PostgreSQL gerenciado<br/>RLS por clinic_id, PITR)]
  API --> S3[(Object storage<br/>tenants/clinic_id/...)]
  API --> Q[Fila de jobs<br/>no próprio Postgres]
  Q --> W[Worker<br/>mesmo código, outro processo]
  W --> MSG[WhatsApp/SMS/e-mail<br/>lembretes]
  W --> PAY[Gateway de pagamento<br/>Pix/boleto/cartão]
  PAY -->|webhook| API
  API --> OBS[Logs + métricas + erros<br/>com dimensão clinic_id]
```

- **Fila no Postgres** (pg-boss, Graphile Worker, Oban, Solid Queue, conforme a stack) em vez de Redis/RabbitMQ: um componente a menos para operar, e o job é gravado na mesma transação que o dado (sem perder lembrete).
- **Worker = mesmo código** rodando como outro processo. Sem serviço separado.
- **PaaS** (Render, Railway, Fly, App Runner, Cloud Run) com Postgres gerenciado com PITR. Kubernetes não entra.

## 4. Módulos (por capacidade de negócio, não por camada)

```
src/
  platform/        # tenancy, auth, permissões, auditoria, feature flags, jobs
  clinic/          # clínica, unidades, usuários, tabela de serviços e preços
  patients/        # tutores e animais (cadastro compartilhado por todos)
  scheduling/      # agenda, horários dos profissionais, bloqueios, confirmação
  medical_records/ # atendimento, anamnese, exame, prescrição, vacinas, anexos
  billing/         # cobranças, pagamentos, caixa, relatórios  (dinheiro da clínica)
  subscription/    # plano e assinatura da clínica conosco      (nosso dinheiro)
```

Regras de dependência (verificar no CI com dependency-cruiser, import-linter, packwerk ou equivalente):
- `scheduling`, `medical_records` e `billing` dependem de `patients` e `clinic`, **nunca entre si diretamente para escrever**. A comunicação vai por interface pública do módulo ou por evento interno (`AppointmentCompleted` → `billing` gera a cobrança).
- Todos dependem de `platform`; `platform` não depende de ninguém.
- Cada módulo é dono das suas tabelas. Outro módulo **não** faz `JOIN` direto nelas, só lê pela interface pública (relatórios usam views próprias).
- `billing` (o que a clínica cobra do tutor) e `subscription` (o que nós cobramos da clínica) ficam separados de propósito. Misturar os dois é um erro clássico.

## 5. Dados (entidades principais)

```mermaid
erDiagram
  CLINIC ||--o{ USER_MEMBERSHIP : tem
  USER ||--o{ USER_MEMBERSHIP : "atua em"
  CLINIC ||--o{ TUTOR : ""
  TUTOR ||--o{ ANIMAL : "responsável por"
  CLINIC ||--o{ SERVICE : "tabela de preços"
  ANIMAL ||--o{ APPOINTMENT : ""
  USER ||--o{ APPOINTMENT : "profissional"
  APPOINTMENT ||--o| ENCOUNTER : "vira atendimento"
  ENCOUNTER ||--o{ RECORD_ENTRY : "anamnese, exame, diagnóstico, prescrição"
  ENCOUNTER ||--o{ ATTACHMENT : ""
  ANIMAL ||--o{ VACCINATION : ""
  ENCOUNTER ||--o{ CHARGE_ITEM : "serviços/produtos"
  CHARGE ||--|{ CHARGE_ITEM : ""
  CHARGE ||--o{ PAYMENT : ""
  CASH_SESSION ||--o{ PAYMENT : ""
```

Decisões de modelagem:
- **Toda tabela de negócio tem `clinic_id NOT NULL`.** Chaves únicas e índices começam por ele: `(clinic_id, starts_at)` na agenda, `(clinic_id, animal_id, created_at)` no prontuário.
- **IDs UUID v7** (ordenáveis e sem expor volume entre clínicas).
- **`USER_MEMBERSHIP`**: o mesmo veterinário pode atender em duas clínicas. O papel (recepção, vet, gestor) é por clínica, não por usuário.
- **Prontuário append-only**: `RECORD_ENTRY` assinado não se edita. Correção = nova entrada do tipo "retificação" apontando para a original, com motivo. Nunca há `DELETE` físico de prontuário.
- **Dinheiro em centavos (`bigint`)** com moeda. Nunca `float`. Pagamento estornado = novo registro de estorno; o pagamento original não se apaga.
- **Agenda sem sobreposição garantida pelo banco**: `EXCLUDE USING gist (clinic_id WITH =, professional_id WITH =, tstzrange(starts_at, ends_at) WITH &&) WHERE status <> 'cancelled'`. Assim duas recepcionistas não marcam o mesmo horário, mesmo clicando ao mesmo tempo.
- **Datas em `timestamptz`** e fuso da clínica em `CLINIC.timezone` (o Brasil tem 4 fusos).
- **Exclusão lógica** (`archived_at`) para tutor, animal e serviço. Animal falecido = status, não exclusão.
- **Tabela `audit_log`** (append-only, só `INSERT` permitido ao usuário da aplicação): `clinic_id, actor_id, action, entity, entity_id, before, after, ip, request_id, at`.

## 6. API (principais contratos)

REST/JSON, versão no caminho (`/v1`), erros no formato RFC 9457, paginação por cursor, `clinic_id` **sempre** vindo da sessão, nunca do corpo nem da URL.

| Método e rota | Quem pode | Observação |
|---|---|---|
| `GET /v1/appointments?from=&to=&professional_id=` | recepção, vet, gestor | Janela de no máximo 31 dias |
| `POST /v1/appointments` | recepção, gestor | 409 se houver conflito de horário (constraint) |
| `POST /v1/appointments/{id}/check-in` | recepção | Cria `ENCOUNTER` |
| `GET /v1/animals/{id}/timeline` | vet, gestor (recepção só vê vacinas e dados cadastrais) | Prontuário em ordem cronológica |
| `POST /v1/encounters/{id}/entries` | vet | Rascunho editável |
| `POST /v1/encounters/{id}/sign` | vet responsável | Bloqueia edição e grava hash do conteúdo |
| `POST /v1/charges` | recepção, gestor | Header `Idempotency-Key` obrigatório |
| `POST /v1/charges/{id}/payments` | recepção, gestor | Idem. Dinheiro, Pix, cartão |
| `POST /v1/webhooks/payments/{provider}` | provedor (assinatura HMAC verificada) | Idempotente pelo id do evento |
| `GET /v1/reports/cash?date=` | gestor | |
| `GET /v1/tutors/{id}/export` | gestor | Atendimento ao titular (LGPD art. 18) |

Exemplo de erro:
```json
{ "type": "https://api.exemplo/erros/horario-ocupado",
  "title": "Horário já ocupado",
  "status": 409,
  "detail": "Dra. Ana já tem atendimento das 14:00 às 14:30.",
  "conflicting_appointment_id": "0193..." }
```

Autorização centralizada numa função `can(user, action, resource)` com RBAC (papéis por clínica) + poucas regras de atributo ("vet só assina o próprio atendimento", "recepção não lê anamnese"). A função é testada com uma tabela de casos.

## 7. Fluxos críticos e falhas

### Fechar atendimento e cobrar
```mermaid
sequenceDiagram
  participant V as Vet
  participant API
  participant DB as Postgres
  participant W as Worker
  participant G as Gateway
  V->>API: POST /encounters/{id}/sign
  API->>DB: TX: assina entradas + CHARGE (pendente) + job "notificar recepção"
  Note over API,DB: Uma transação só. Ou tudo ou nada.
  API-->>V: 200
  Note over API: Recepção abre a cobrança e escolhe Pix
  API->>DB: TX: PAYMENT (pendente, idempotency_key)
  API->>G: cria cobrança Pix (timeout 10s)
  alt timeout / erro
    API-->>API: payment fica "pendente"; job reconcilia em 1, 5 e 15 min
  end
  G-->>API: webhook "pago" (pode chegar 2x ou fora de ordem)
  API->>DB: upsert por event_id; marca pago só se ainda pendente
```

Três cenários de falha:
1. **Gateway fora do ar**: pagamento em dinheiro/maquininha continua funcionando (registro manual). Pix fica pendente e o job de reconciliação resolve depois.
2. **Webhook duplicado ou perdido**: idempotência por `event_id` + reconciliação periódica consultando o gateway.
3. **Bug que vaza dado entre clínicas**: o filtro no repositório falha, mas o RLS bloqueia. O teste automatizado de vazamento no CI pega antes do deploy.

## 8. Segurança e LGPD

- **Autenticação**: provedor gerenciado (Auth0, Clerk, Cognito, Supabase Auth, Keycloak) **ou** a biblioteca madura da stack. Nada de auth caseira. MFA obrigatório para gestor.
- **Tenancy**: `SET LOCAL app.clinic_id` em toda transação + política RLS em toda tabela. O usuário de banco da aplicação **não** é dono das tabelas (senão o RLS é ignorado). Teste de vazamento automatizado: o usuário da clínica A tenta ler, listar, alterar e exportar dados da clínica B em **toda** rota.
- **Arquivos** (exames, fotos): `tenants/{clinic_id}/...`, URL assinada com validade de 5 min, nunca bucket público.
- **LGPD**: tutor é titular de dados pessoais (nome, CPF, telefone, endereço). Dado clínico do animal não é "dado sensível" de pessoa no sentido do art. 5º, mas protejam com o mesmo cuidado. A clínica é **controladora** e nós somos **operadores**: o contrato precisa dizer isso. Prevejam exportação por tutor, correção e anonimização quando o prazo de guarda vencer. Validem com jurídico; isto não é parecer legal.
- **Auditoria**: login, mudança de papel, assinatura e retificação de prontuário, estorno, exportação, acesso break-glass do suporte.
- **Segredos** em cofre do provedor de nuvem, scanner de segredos no CI.

## 9. Operação e custo

- **CI/CD**: testes + lint de fronteiras de módulo + teste de vazamento entre tenants em todo PR; deploy automático em staging, manual (1 clique) em produção.
- **Migrações** expand → migrate → contract (sem parada). Com esquema compartilhado é **uma** migração para todas as clínicas.
- **Backup**: PITR do Postgres gerenciado + **exportação lógica por clínica** (job noturno). Restaurar *uma* clínica sem afetar as outras exige isso, e o procedimento precisa ser **ensaiado antes do lançamento**.
- **Observabilidade**: Sentry (ou similar) + logs estruturados com `clinic_id` e `request_id` + 3 alertas (taxa de erro, p95, fila de jobs parada).
- **Feature flags por clínica**: liberar o financeiro primeiro para as clínicas piloto.
- **Custo estimado**: app + worker em PaaS (~US$ 50–100), Postgres gerenciado com PITR (~US$ 50–150), storage + e-mail + Sentry (~US$ 50). Ordem de **US$ 150–300/mês** até ~100 clínicas, sem contar WhatsApp e gateway (cobrados por uso).

## 10. Plano de 16 semanas (3 devs)

| Semanas | Entrega | Observação |
|---|---|---|
| 1–2 | **Fundação**: repositório, CI/CD, auth, tenancy + RLS + teste de vazamento, auditoria, cadastro de clínica e usuários, deploy em staging | Os 3 juntos. É a parte difícil de mudar depois |
| 3–6 | **Tutores/animais + Agenda** (dev 1) · **Prontuário** (dev 2) · **Tabela de serviços + base do financeiro** (dev 3) | Paralelo, módulos separados |
| 7 | **Integração**: agenda → atendimento → cobrança ponta a ponta | Primeira demo para 2–3 clínicas piloto |
| 8–11 | Vacinas e lembretes, anexos, caixa do dia, Pix via gateway, relatórios básicos, permissões finas | Ajustes com feedback dos pilotos |
| 12–13 | **Piloto real** em 2–3 clínicas + importação de dados (planilha/sistema antigo) | A importação costuma ser subestimada |
| 14–15 | Endurecimento: performance, ensaio de restauração, LGPD (exportar/anonimizar), onboarding self-service, assinatura do SaaS | |
| 16 | Lançamento + folga | A folga **vai** ser usada |

**Fora da v1, de propósito**: NFS-e (entra na v1.1 via provedor como Focus NFe, PlugNotas ou eNotas, nunca integração direta com prefeitura), estoque, contas a pagar completas, internação, app do tutor, banho e tosa, multi-unidade com consolidação, integração com laboratório.

## 11. O que validar primeiro (maior risco)

1. **Semana 1**: protótipo do RLS + teste de vazamento funcionando na stack escolhida. Se não fechar, a decisão de tenancy precisa ser revista agora, não no mês 3.
2. **Semana 2–3**: mostrar a tela de agenda e a de prontuário (protótipo clicável) a 3 veterinários reais. O fluxo do consultório decide se o produto vende.
3. **Antes da semana 8**: decidir se NFS-e é condição de compra para os pilotos. Se for, ela sai do "fora da v1" e algo de mesmo tamanho sai do escopo.

Decisões registradas: `docs/adr/0001-monolito-modular.md` e `docs/adr/0002-tenancy-banco-compartilhado-rls.md`.
