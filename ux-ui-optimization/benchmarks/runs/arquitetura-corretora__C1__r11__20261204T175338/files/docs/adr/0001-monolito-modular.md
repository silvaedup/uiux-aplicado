# 0001 — Monólito modular com PostgreSQL, módulos por capacidade de negócio

- Status: proposta
- Data: 2026-12-04
- Responsáveis (quem vai manter): os 2 devs do projeto

## Contexto
Sistema de gestão para uma corretora de seguros: clientes, produção (cotações, propostas, apólices, endossos, renovações), sinistros (acompanhamento junto à seguradora) e financeiro (comissões a receber, conciliação com extratos das seguradoras, repasse a produtores).

Forças:
- Equipe de 2 devs; não há plataforma/SRE dedicado.
- Volume baixo: dezenas de milhares de apólices e alguns milhares de sinistros por ano significam menos de 1 requisição de escrita por segundo. Escala não é o problema.
- Os problemas reais são consistência financeira (comissão ↔ parcela ↔ endosso), histórico e auditoria (quem alterou valor/percentual), LGPD (CPF, endereço, dados de sinistro, às vezes dados de saúde) e integrações com seguradoras, que mudam e falham.
- O domínio ainda vai ser descoberto: as fronteiras entre módulos vão mudar nos primeiros meses.

## Opções consideradas
| Opção | Prós | Contras | Custo (construir/operar) | Risco |
|---|---|---|---|---|
| A. Monólito modular (1 deploy, 1 PostgreSQL, 1 schema por módulo, regras de import entre módulos) | Deploy e depuração simples; transação ACID entre apólice e comissão quando necessário; refatorar fronteira é mover pasta | Exige disciplina para não acoplar módulos (mitigado por lint de dependência no CI) | Baixo / 1 app + 1 banco gerenciado | Erosão das fronteiras sem a regra automatizada |
| B. Microsserviços (clientes, apólices, sinistros, financeiro separados) | Deploy independente | Rede, consistência eventual, contratos, observabilidade distribuída: trabalho de plataforma que 2 devs não têm como sustentar; fronteiras ainda instáveis | Alto / N serviços, N bancos, mensageria | Alto: lentidão de entrega e bugs de consistência no financeiro |
| C. Comprar sistema de mercado para corretoras e só integrar/estender | Já resolve o básico, inclusive integrações | Pouca diferenciação; dependência do fornecedor; custo por usuário | Baixo construir / licença mensal | Não atender processos específicos |

## Decisão
Opção A, depois de descartar a C de forma consciente (avaliar 1–2 sistemas de mercado antes de começar; se cobrirem mais de 80% do que vocês precisam, comprar sai mais barato).

Organização interna: módulos por capacidade de negócio (`clientes`, `producao`, `sinistros`, `financeiro`, `documentos`, `integracoes`, `acesso`, `auditoria`). Cada módulo é dono das suas tabelas (schema próprio) e expõe uma interface pública; outro módulo nunca lê tabela alheia. Comunicação entre módulos por chamada à interface pública ou por eventos internos gravados em tabela outbox (ex.: `EndossoEmitido` → financeiro recalcula comissões previstas).

## Consequências
- Positivas: um deploy, um banco, backup único com PITR; testes de integração simples; mudanças de fronteira baratas.
- Negativas e mitigação: risco de acoplamento, que mitigamos com lint de dependência no CI (dependency-cruiser, import-linter, ArchUnit ou equivalente da stack) e revisão de PR cruzada entre os 2 devs.
- O que fica mais difícil de mudar depois: o modelo de dados do financeiro e das apólices (endossos e histórico). Por isso esse modelo precisa ser desenhado com cuidado antes do primeiro deploy.

## Gatilho para revisitar
- Um módulo precisar de escala ou deploy em ritmo muito diferente dos outros, de forma medida (ex.: integração com seguradoras consumindo mais de 50% da CPU ou derrubando o app). Extrair só esse módulo como worker separado.
- Equipe passar de cerca de 6 devs ou 2 times trabalhando no mesmo módulo com conflitos frequentes.
- Decisão de vender o sistema para outras corretoras (SaaS). Nesse caso, revisar a tenancy antes de qualquer outra coisa.
