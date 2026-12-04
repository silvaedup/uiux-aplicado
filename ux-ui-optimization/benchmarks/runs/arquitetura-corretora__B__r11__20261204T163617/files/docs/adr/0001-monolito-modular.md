# 0001. Monólito modular com módulos por contexto de negócio

Data: 2026-12-04 · Status: proposta

## Contexto
Sistema de gestão para corretora de seguros: clientes, apólices, sinistros e financeiro.
Equipe de 2 devs, sem código existente. Dados pessoais (CPF, endereço, dados de saúde/veículo
em sinistros) sujeitos à LGPD. Regras financeiras (comissões, repasses) exigem consistência e auditoria.

Suposições (revisar): uma única corretora (não SaaS multi-corretora), dezenas de usuários
internos, milhares a dezenas de milhares de apólices, sem integração automática com seguradoras no início.

## Opções consideradas
1. **Monólito modular** (um deploy, um banco relacional, módulos com fronteiras explícitas).
   Prós: um deploy, transações ACID entre apólice e comissão, baixo custo de infra, rápido para 2 devs.
   Contras: exige disciplina para não acoplar módulos; escala como um bloco só.
2. **Microsserviços** (um serviço por módulo).
   Prós: deploy e escala independentes.
   Contras: consistência eventual entre apólice e financeiro, N pipelines, observabilidade distribuída,
   custo de infra maior. Para 2 devs, mais tempo cuidando de infraestrutura que do negócio.
3. **Monólito sem módulos** (MVC tradicional por tipo técnico).
   Prós: o mais rápido nas primeiras semanas.
   Contras: vira emaranhado quando financeiro e sinistros crescem; difícil extrair algo depois.

## Decisão
Opção 1. Módulos `clientes`, `apolices`, `sinistros`, `financeiro` (+ `shared` para auth, auditoria, arquivos).
Cada módulo é dono das suas tabelas e expõe uma interface pública; outros módulos não acessam
suas tabelas nem classes internas. Comunicação entre módulos por chamada à interface pública
ou por eventos internos (in-process). Regras de import verificadas por teste de arquitetura no CI.

## Consequências
- Mais fácil: entregar rápido, transações consistentes, um só ambiente para operar.
- Mais difícil: manter as fronteiras (precisa de revisão de código e teste de arquitetura).
- Risco: relatórios cruzando módulos tentarem fazer JOIN direto; usar views de leitura dedicadas.

## Gatilho para revisitar
- Virar SaaS para várias corretoras (multi-tenant muda o modelo de dados e de segurança).
- Integração com seguradoras/importação em lote deixando o sistema lento para os usuários
  (candidata a worker separado, não necessariamente microsserviço).
- Equipe passar de ~6 devs ou um módulo precisar de ciclo de deploy próprio.
