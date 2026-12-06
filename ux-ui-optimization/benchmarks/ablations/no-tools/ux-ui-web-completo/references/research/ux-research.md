# Pesquisa com usuários e design de produto

**Regra central**: separe **dado observado** (com fonte, data, amostra) de **hipótese** (com como validar). Nunca invente entrevistas, citações, personas "validadas", números de pesquisa ou comportamento de usuários. Sem dados, entregue hipóteses explícitas e um plano de validação.

## 1. Escolha o método pela pergunta
| Pergunta | Método | Amostra típica |
|---|---|---|
| Que problema as pessoas têm? Como fazem hoje? | Entrevista contextual, observação, diário | 5–12 por perfil até saturar |
| Por que "contratam" o produto? | Entrevista JTBD (linha do tempo da troca) | 8–15 que mudaram recentemente |
| Conseguem usar? Onde travam? | Teste de usabilidade moderado com tarefas | ~5 por rodada e por perfil, várias rodadas |
| Como organizar menu e conteúdo? | Card sorting (aberto para descobrir, fechado para validar) | 15–30 |
| A estrutura funciona? | Tree testing | 30–50+ |
| Quantos, quanto, com que frequência? | Questionário, analytics, logs | Depende da margem de erro desejada |
| Qual versão performa melhor? | Teste A/B | Calcule tamanho de amostra antes; defina métrica e duração antes |
Qualitativo explica o porquê; quantitativo mede o quanto. Combine.

## 2. Entrevistas
Roteiro aberto sobre o passado concreto ("conte a última vez que…"), não sobre o futuro hipotético ("você usaria…?"). Sem perguntas indutoras. Registre citação literal separada da interpretação. Consentimento e anonimização (LGPD): finalidade, guarda, quem acessa.

## 3. Síntese
Mapa de afinidade → padrões → insights (observação + implicação). Cada insight aponta quantas pessoas e quais evidências. Contradições ficam visíveis.

## 4. Artefatos (com origem declarada)
- **Persona**: só a partir de pesquisa; marque "proto-persona (hipótese)" quando vier de suposição da equipe. Foque em objetivos, contexto e dores, não em hobby e foto.
- **JTBD**: "Quando [situação], quero [motivação], para [resultado esperado]" + forças (empurrão, atração, ansiedade, hábito).
- **Jornada**: etapas, ações, pensamentos, emoções, pontos de contato, oportunidades — por perfil e cenário.
- **Service blueprint**: jornada + linha de interação + bastidores (pessoas, sistemas) + processos de suporte. Essencial em seguros, onde o sinistro passa por regulador, oficina, financeiro.
- **Arquitetura da informação**: inventário de conteúdo, taxonomia com termos dos usuários, navegação, rotulagem.

## 5. Teste de usabilidade
Tarefas realistas com objetivo, sem dizer o caminho ("Você bateu o carro ontem; registre o ocorrido" e não "clique em Novo sinistro"). Meça: sucesso da tarefa, tempo, erros, pedidos de ajuda, confiança. Pensar em voz alta, moderador neutro. Severidade dos achados pela escala de Nielsen. Rodadas pequenas e frequentes > uma grande no fim.

## 6. Métricas de experiência
- Comportamentais: taxa de sucesso, tempo na tarefa, taxa de erro, abandono por etapa, retrabalho.
- Atitudinais: SUS (10 itens, 0–100), SEQ (1 pergunta após tarefa), CES, NPS (cuidado: mede recomendação, não usabilidade).
- Quadro HEART (Google): Happiness, Engagement, Adoption, Retention, Task success — com objetivos → sinais → métricas.
Defina linha de base antes da mudança e o mínimo de diferença que importa.

## 7. Priorização
RICE (alcance × impacto × confiança ÷ esforço) ou Kano; impacto × esforço para triagem rápida. "Confiança" baixa quando não há dado: é motivo para pesquisar, não para inventar.

## 8. Entregável sem pesquisa disponível
1. Hipóteses numeradas ("Acreditamos que analistas filtram por SLA primeiro").
2. Risco se estiver errada.
3. Método mais barato de validar e critério de sucesso.
4. Design que permite aprender (telemetria ética, teste com 5 pessoas).
