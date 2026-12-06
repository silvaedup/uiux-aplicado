# Modelagem de domínio: EventStorming e DDD

Para domínios com regras relevantes (seguros, sinistros, financeiro, logística). Método EventStorming (Alberto Brandolini) reimplementado em formato textual; ideia de catálogo progressivo inspirada em `system-design` (Dwsy, via aiskillstore). Sem dados de especialistas do domínio, tudo aqui é **hipótese**: marque assim e valide com quem conhece o negócio.

## Fases (pare na que responde a pergunta)
1. **Requisitos e atores**: pessoas, sistemas externos, objetivos, restrições.
2. **Big picture**: eventos de domínio no passado ("Sinistro aviso registrado", "Regulação concluída", "Indenização paga") em linha do tempo; pontos quentes (dúvidas, conflitos) marcados `⚠`.
3. **Processo**: para cada evento, o **comando** que o causa, o **ator**, as **regras/políticas** ("quando X, então Y"), as **informações** (read models) necessárias e os **sistemas externos**.
4. **Design**: agrupe comandos/eventos em **agregados** (o que muda junto e protege invariantes) e **contextos delimitados** (onde um termo tem um só significado).
5. **Artefatos**: estados, sequências, modelo de dados, contratos e integrações.

## Formato textual dos achados
```
EVENTO: Sinistro aviso registrado
  COMANDO: Registrar aviso de sinistro  ← ATOR: Segurado (app) | Corretor
  REGRAS: apólice vigente na data do ocorrido; cobertura compatível com o tipo
  LÊ: Apólice (vigência, coberturas), Segurado
  GERA: Número do sinistro; prazo de regulação (SLA)
  ⚠ Aviso fora da vigência: recusar ou registrar para análise?
```

## Blocos de construção (DDD tático)
- **Agregado**: fronteira de consistência transacional; acessado pela raiz; pequeno; referencia outros por id. Ex.: `Sinistro` (com documentos e eventos de regulação), não `Apólice` + `Sinistro` juntos.
- **Entidade**: identidade ao longo do tempo. **Value Object**: definido por valor, imutável, com validação (`Dinheiro{centavos, moeda}`, `CPF`, `Periodo{inicio, fim}`).
- **Evento de domínio**: fato no passado, imutável, com dados suficientes para quem reage.
- **Política**: reação a evento ("quando indenização aprovada, agendar pagamento").
- **Read model**: visão para consulta (fila do analista) separada da escrita quando ajudar.

## Contextos delimitados (estratégico)
Exemplo em corretora: Clientes, Apólices (emissão/renovação), Sinistros, Financeiro (comissões, repasses), Integrações com seguradoras. Para cada relação, escolha: cliente-fornecedor, conformista, **camada anticorrupção** (padrão para seguradoras/sistemas legados), kernel compartilhado (raro), eventos publicados. Mapa de contextos em Mermaid `flowchart`.

## Diagramas úteis (Mermaid)
```mermaid
stateDiagram-v2
  [*] --> AvisoRegistrado
  AvisoRegistrado --> EmRegulacao: designar regulador
  EmRegulacao --> AguardandoDocumentos: pedir documentos
  AguardandoDocumentos --> EmRegulacao: documentos recebidos
  EmRegulacao --> Aprovado: parecer favorável
  EmRegulacao --> Negado: parecer desfavorável
  Aprovado --> Pago: pagamento liquidado
  Negado --> [*]
  Pago --> [*]
```
Também: `sequenceDiagram` para fluxo crítico com falhas; `erDiagram` para dados; `flowchart` para contexto/containers.

## Saída (catálogo em `docs/design/` quando o projeto quiser persistir)
`01-requisitos.md`, `02-eventos.md` (big picture), `03-processos.md`, `04-agregados-e-contextos.md`, `05-estados-sequencias-dados.md`, `06-contratos-e-integracoes.md`, `adr/`. Atualize por iteração; cada arquivo marca o que é validado e o que é hipótese.

## Cuidado
Não modele tudo: comece pelo processo de maior risco ou valor. DDD tático em CRUD simples é engenharia excessiva. Agregado grande demais gera disputa de bloqueio; pequeno demais quebra invariantes.
