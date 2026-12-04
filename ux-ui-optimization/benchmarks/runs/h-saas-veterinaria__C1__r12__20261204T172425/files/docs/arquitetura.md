# Arquitetura — SaaS para clínicas veterinárias

Status: proposta inicial (dez/2026). Decisões em `docs/adr/`.

## 1. Suposições (corrija se alguma estiver errada)

- Mercado Brasil, interface em PT-BR, clínicas pequenas e médias (1 a 10 veterinários, 1 unidade).
- Produto web responsivo (recepção no desktop, veterinário também no tablet). Sem app nativo no lançamento.
- Os 3 devs são full-stack e já dominam uma stack web comum. A stack que vocês conhecem vale mais que qualquer recomendação minha.
- Meta: em 4 meses, clínicas reais pagando e usando o sistema no dia a dia. Não é "sistema completo".

Perguntas que mudariam o desenho:
1. Emissão de nota fiscal (NFS-e) é obrigatória para a clínica comprar? Se for, entra no MVP por um provedor externo.
2. Precisa ter várias unidades por clínica já no lançamento?
3. Vocês já têm clínicas piloto? (é o maior risco do projeto; ver §10)

## 2. Requisitos

### Funcionais, por perfil

| Perfil | Precisa fazer |
|---|---|
| Recepção | Cadastrar tutor e animal, marcar/remarcar/cancelar horário, check-in, receber pagamento |
| Veterinário | Ver a agenda do dia, abrir o histórico do animal, registrar consulta (anamnese, exame, diagnóstico, prescrição), vacinas, anexar exames, assinar o registro |
| Dono/gestor | Usuários e permissões, tabela de preços, caixa do dia, contas a receber, relatórios simples (faturamento, atendimentos) |
| Plataforma (vocês) | Criar clínica (tenant), plano e assinatura, suporte com acesso auditado |

### Não funcionais (com número)

- **Escala (conta de guardanapo):** 500 clínicas × 40 atendimentos/dia = 20 mil/dia ≈ 0,25 req de escrita/s. Escala não é o problema. Os problemas são **isolamento entre clínicas, integridade do prontuário e do dinheiro**.
- **Disponibilidade:** 99,5% (cerca de 3,6 h/mês fora), em horário comercial é o que dói.
- **RPO 15 min / RTO 4 h**: Postgres gerenciado com backup contínuo (PITR).
- **Latência:** p95 < 500 ms nas telas de agenda e prontuário.
- **Retenção:** o prontuário tem prazo mínimo de guarda definido pelo CFMV. Confirmem o prazo atual na resolução vigente antes de definir a política. Nada de prontuário é apagado fisicamente nesse prazo.
- **LGPD:** a clínica é controladora; vocês são **operadores**. Dados pessoais estão no tutor (nome, CPF, telefone, endereço). Precisa de contrato de operador, registro de acessos e exportação dos dados.

### Restrições
3 devs, 16 semanas, orçamento de startup, nenhuma equipe de infraestrutura dedicada.

## 3. Opções avaliadas

| Critério | **A. Monólito modular + Postgres compartilhado (`tenant_id` + RLS)** | B. Microsserviços (agenda, prontuário, financeiro) | C. Monólito + schema por clínica |
|---|---|---|---|
| Atende os requisitos críticos? | Sim | Sim | Sim |
| Complexidade operacional | 1 deploy, 1 banco, 1 migração | N deploys, N bancos, rede entre serviços, tracing | 1 deploy, mas migração × N schemas |
| Custo infra | Muito baixo | Alto para o volume | Baixo |
| Tempo até lançar | Menor | Gasta 1 a 2 meses só em plataforma | Médio (ferramental de migração por schema) |
| Isolamento | Lógico, com 2 barreiras (código + RLS) | Lógico | Lógico mais forte |
| Reversibilidade | Alta: módulos com fronteira clara podem virar serviço depois | Baixa: juntar serviços é caro | Média |
| Risco principal | Vazamento entre tenants se o filtro falhar → mitigado por RLS + testes | Equipe pequena afogada em infraestrutura | Migração que falha no meio de N schemas |

**Recomendação: A.** Com 3 devs e 4 meses, cada semana em infraestrutura sai das funcionalidades. Volume baixo, domínio ainda instável (vocês vão aprender muito com as primeiras clínicas) e nenhuma exigência de isolamento físico. Microsserviços aqui só aumentam o custo. A fronteira entre módulos é o que garante que dá para extrair depois.

## 4. Visão geral

```mermaid
flowchart LR
  subgraph Usuarios
    R[Recepção] ; V[Veterinário] ; G[Gestor]
  end
  Usuarios -->|HTTPS| WEB[SPA / web app]
  WEB -->|REST /v1| API

  subgraph API[Monólito modular]
    ID[Identidade & Tenants]
    CAD[Cadastro: tutores e pacientes]
    AG[Agenda]
    PR[Prontuário]
    FIN[Financeiro]
    NOT[Notificações]
    PLAT[Plataforma: planos e assinatura]
    OUT[(Outbox)]
  end

  API --> PG[(PostgreSQL gerenciado<br/>RLS + PITR)]
  API --> S3[(Object storage<br/>tenants/{id}/...)]
  WORKER[Worker de jobs] --> PG
  WORKER --> MSG[WhatsApp/SMS/e-mail]
  WORKER --> PAY[Gateway de cobrança da assinatura]
  WORKER -.fase 2.-> NF[Provedor NFS-e]
```

O worker é o mesmo código, rodando em outro processo, e consome a tabela de outbox/jobs no próprio Postgres. Não precisa de broker no início.

## 5. Módulos e dependências

Organizem por **negócio**, não por camada técnica (`controllers/`, `services/`). Cada módulo é dono das suas tabelas. Os outros acessam por interface pública, nunca por JOIN direto em tabela alheia.

```
src/
  modules/
    identity/      # tenants, usuários, vínculos, papéis, sessão
    registry/      # tutores, pacientes (animais)
    scheduling/    # agenda, profissionais, bloqueios, horários
    medical/       # atendimentos, registros clínicos, vacinas, prescrições, anexos
    billing/       # catálogo de preços, contas, pagamentos, caixa
    notifications/ # lembretes
    platform/      # planos, assinatura da clínica, feature flags
  shared/          # tenant context, auth, erros, dinheiro, auditoria
```

Direção permitida das dependências:

```mermaid
flowchart TD
  scheduling --> registry
  medical --> registry
  medical --> scheduling
  billing --> registry
  medical -. evento AtendimentoFinalizado .-> billing
  scheduling -. evento AgendamentoCriado .-> notifications
  all[todos] --> identity
```

O financeiro **não** lê o prontuário. Quando o atendimento é finalizado, o módulo medical publica um evento (in-process, gravado no outbox na mesma transação) com os itens cobráveis, e o billing cria a conta a receber. Assim cada um evolui sozinho. Coloquem um teste/lint de arquitetura (dependency-cruiser, ArchUnit, import-linter, conforme a stack) que falhe o CI em import proibido.

## 6. Dados

Toda tabela de negócio tem `tenant_id`; chaves únicas e índices começam por ele.

| Entidade | Campos-chave | Observação |
|---|---|---|
| tenant (clínica) | id, nome, cnpj, plano, status | |
| user / membership | user_id, tenant_id, papel | Um usuário pode atender em mais de uma clínica |
| tutor | nome, cpf, telefone, email, endereço | Dado pessoal (LGPD) |
| patient (animal) | tutor_id, nome, espécie, raça, sexo, nascimento, castrado, óbito_em | Nunca apagar; marcar óbito/inativo |
| appointment | patient_id, professional_id, período (tstzrange), tipo, status | Status: agendado → confirmado → chegou → em atendimento → finalizado / faltou / cancelado |
| encounter (atendimento) | appointment_id?, patient_id, vet_id, início, fim | Pode existir sem agendamento (encaixe/emergência) |
| clinical_entry | encounter_id, tipo (anamnese, exame físico, diagnóstico, evolução), conteúdo, peso, assinado_em, assinado_por | **Append-only após assinatura**; correção = adendo |
| vaccination / prescription | patient_id, produto, lote, dose, data, próxima_dose | Próxima dose alimenta lembretes |
| attachment | owner, storage_key, mime, tamanho | Arquivo em `tenants/{id}/...`, URL assinada curta |
| price_item | nome, tipo (serviço/produto), preço_centavos | |
| receivable / receivable_item | patient_id, tutor_id, origem, total_centavos, status | |
| payment | receivable_id, método, valor_centavos, idempotency_key, estornado_em | Nunca DELETE; estorno é lançamento novo |
| cash_session (caixa) | aberto_por, abertura, fechamento, saldo_informado, saldo_calculado | |
| audit_log | tenant_id, ator, ação, entidade, id, antes/depois, ip, quando | Leitura de prontuário também registrada |

Regras que o banco garante (não só o código):
- **Sem horário duplicado:** `EXCLUDE USING gist (tenant_id WITH =, professional_id WITH =, period WITH &&) WHERE status NOT IN ('cancelado','faltou')` (extensão `btree_gist`). Duas recepcionistas marcando o mesmo horário ao mesmo tempo → uma recebe 409.
- **Dinheiro em centavos inteiros** (`bigint`), nunca float.
- **Prontuário assinado imutável:** trigger que bloqueia UPDATE/DELETE em `clinical_entry` com `assinado_em` preenchido.
- **RLS** em todas as tabelas de tenant: `USING (tenant_id = current_setting('app.tenant_id')::uuid)`, com `SET LOCAL app.tenant_id` no início de cada transação. A aplicação conecta com um papel **sem** `BYPASSRLS`.

## 7. API

- REST `/v1`, JSON, erros no formato RFC 9457 (`application/problem+json`) com mensagens em PT-BR que digam o que fazer.
- `tenant_id` vem **da sessão**, nunca da URL ou do corpo.
- Paginação por cursor nas listas (pacientes, histórico, lançamentos).
- `Idempotency-Key` obrigatório em `POST /payments` e `POST /appointments` (rede ruim na recepção = clique duplo).
- Concorrência otimista (`version`/`ETag` + `If-Match`) na edição de cadastro e de agendamento.

Principais recursos:

```
GET    /v1/appointments?from&to&professional_id
POST   /v1/appointments                     (409 se conflito)
PATCH  /v1/appointments/{id}                (remarcar, mudar status)
GET    /v1/patients?q=                      (busca por nome do animal, tutor, telefone)
GET    /v1/patients/{id}/timeline           (histórico clínico paginado)
POST   /v1/encounters
POST   /v1/encounters/{id}/entries
POST   /v1/encounters/{id}/entries/{eid}/sign
POST   /v1/encounters/{id}/finish           → evento → conta a receber
POST   /v1/receivables/{id}/payments        (Idempotency-Key)
POST   /v1/payments/{id}/refund
POST   /v1/cash-sessions  |  POST /v1/cash-sessions/{id}/close
```

## 8. Segurança, LGPD e falhas

**Permissões (RBAC por tenant):**

| Ação | Dono | Vet | Recepção | Financeiro |
|---|---|---|---|---|
| Agenda | ✔ | ✔ | ✔ | ver |
| Ler prontuário | ✔ | ✔ | resumo (vacinas, alertas) | — |
| Escrever/assinar prontuário | se for vet | ✔ | — | — |
| Receber pagamento | ✔ | — | ✔ | ✔ |
| Estornar / fechar caixa | ✔ | — | — | ✔ |
| Usuários e preços | ✔ | — | — | — |

- Senha com hash forte, 2FA opcional (obrigatório para Dono), sessão com cookie `HttpOnly`/`Secure`/`SameSite`.
- Suporte de vocês só entra em uma clínica por "break-glass": acesso com motivo, prazo e registro no audit_log visível para o dono.
- LGPD: contrato de operador, exportação completa dos dados da clínica (CSV/JSON), exclusão do tutor que respeite a guarda do prontuário (anonimizar o tutor quando a lei permitir, mantendo o registro clínico), região de dados no Brasil (não é obrigatório, mas simplifica a conversa com o cliente).

**Cenários de falha:**

| Cenário | O que acontece |
|---|---|
| Duas reservas simultâneas no mesmo horário | Exclusion constraint → 409 com "Esse horário acabou de ser ocupado. Escolha outro." |
| Clique duplo / timeout no pagamento | Idempotency-Key devolve o mesmo resultado, sem cobrança dupla |
| Bug esquece filtro de tenant | RLS devolve zero linhas; teste de vazamento no CI pega antes |
| Provedor de WhatsApp fora | Job fica no outbox com retry exponencial; agenda não é afetada |
| Banco corrompido / exclusão errada | PITR para 15 min antes; restauração de **uma** clínica = restaurar em paralelo + cópia seletiva (ensaiar antes do lançamento) |

**Teste de vazamento obrigatório:** para cada rota, um usuário da clínica A tenta ler, listar, alterar e exportar um recurso da clínica B → deve receber 404. Gerado a partir da lista de rotas, para que rota nova sem teste falhe o CI.

## 9. Operação e custo

- Postgres gerenciado (com PITR) + 1 app container (web + worker) + object storage + CDN para o front. Começa abaixo de US$ 150/mês.
- CI: lint de arquitetura, testes, testes de vazamento, migração aplicada em banco efêmero. Deploy contínuo para staging e deploy com um clique para produção.
- Migrações expand → migrate → contract (sem parar o sistema em horário comercial).
- Observabilidade com `tenant_id` em todo log/trace; erro (Sentry ou similar) e uptime desde o dia 1.
- Feature flags por clínica para liberar funcionalidades primeiro para as clínicas piloto.

## 10. Escopo e cronograma (16 semanas)

**Dentro do MVP:** agenda por profissional, cadastro tutor/animal, prontuário com histórico, vacinas, prescrição imprimível (PDF), anexos, caixa diário, contas a receber, tabela de preços, relatórios básicos, lembrete de consulta/vacina (pode começar com link `wa.me` pré-preenchido e automatizar depois), importação de planilha de clientes.

**Fora (fase 2, com motivo):** estoque (é um domínio inteiro), NFS-e (via provedor, só se for bloqueante de venda), multi-unidade, app do tutor, internação, integração com maquininha/TEF, contas a pagar completo.

| Semanas | Entrega | Quem |
|---|---|---|
| 1–2 | Fundação: repositório, CI/CD, auth, tenant context + RLS, testes de vazamento, auditoria, deploy em staging | os 3 juntos (decisões que todos precisam entender) |
| 3–6 | Cadastro + Agenda. **Clínica piloto usando a agenda na semana 6** | Dev 1: agenda · Dev 2: cadastro/busca · Dev 3: plataforma, onboarding, importação |
| 7–10 | Prontuário: atendimento, registros, assinatura, vacinas, anexos, PDF | Dev 1 + Dev 2 · Dev 3: lembretes, assinatura do SaaS |
| 11–13 | Financeiro: preços, conta a partir do atendimento, pagamento, caixa, relatórios | Dev 3 lidera + Dev 1 · Dev 2: polimento do prontuário com feedback |
| 14–16 | Endurecimento: ensaio de restauração, carga, segurança, onboarding self-service, 3 a 5 clínicas em produção | todos |

Cada dev é dono de um módulo, mas toda mudança de modelo de dados passa por revisão de outro dev.

**Maior risco a validar primeiro:** não é técnico. É a clínica trocar o sistema atual pelo de vocês. Consigam 2 ou 3 clínicas piloto **antes** da semana 3, observem um dia de recepção e de consultório, e coloquem a agenda nas mãos delas na semana 6. A importação de dados do sistema/planilha atual decide muitas vendas.
