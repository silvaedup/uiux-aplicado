# Heurísticas, carga cognitiva e conflitos

Heurística aponta onde olhar; não prova que há problema. Achado sem evidência no código ou no uso real é hipótese.

## 1. Severidade (Nielsen)

0 não é problema · 1 cosmético · 2 menor · 3 grave · 4 catástrofe (impede a tarefa ou causa perda).
Pondere três fatores: **frequência** (quantas pessoas, quantas vezes), **impacto** (atraso, erro, perda), **persistência** (a pessoa aprende a contornar?). Perda de dados, dinheiro errado ou exclusão errada é 4, mesmo se rara.

## 2. As 10 heurísticas com sinais no código

| # | Heurística | Sinais concretos |
|---|---|---|
| 1 | Visibilidade do estado | Ação assíncrona sem indicador; salvar sem confirmação; filtro ativo invisível |
| 2 | Correspondência com o mundo real | "HTTP 500", "null", ids técnicos, termos do banco na tela; ordem de campos diferente do documento em papel |
| 3 | Controle e liberdade | Sem desfazer; `confirm()` em tudo; modal sem Esc; voltar do navegador quebra o estado |
| 4 | Consistência e padrões | Mesma ação com nomes diferentes; dois estilos de botão primário; padrões da plataforma ignorados |
| 5 | Prevenção de erros | Campo sem tipo/formato; ação destrutiva ao lado da principal; aceitar valor ambíguo |
| 6 | Reconhecer em vez de lembrar | Só placeholder; filtros que somem; exigir código decorado; escolhas anteriores não lembradas |
| 7 | Flexibilidade e eficiência | Sem atalhos, ações em lote ou valores padrão para quem usa todo dia |
| 8 | Estética e minimalismo | Informação repetida; tudo com o mesmo peso; decoração competindo com conteúdo |
| 9 | Reconhecer, diagnosticar, recuperar de erros | Erro só em toast/alert; sem dizer qual campo nem como corrigir |
| 10 | Ajuda e documentação | Termo de domínio sem explicação; ajuda que muda de lugar (WCAG 3.2.6) |

**Krug**: se a pessoa precisa parar para entender um rótulo, é problema. Pessoas escaneiam, aceitam a primeira opção razoável e seguem em frente; cliques não importam tanto quanto a certeza a cada clique. Teste do "porta-malas" para navegação: em qualquer página, dá para saber que site é, onde estou, o que posso fazer?

## 3. Aprendizagem, memorização e eficiência

Diferencie públicos: **novato** (descoberta, rótulos explícitos, dicas), **intermitente** (memorabilidade, consistência, nada escondido em gesto), **especialista diário** (atalhos de teclado, ações em lote, densidade, estado preservado entre sessões). Sistemas corporativos costumam ter os três; não otimize só para o primeiro uso.

## 4. Carga cognitiva

- **Intrínseca** (a tarefa) só se estrutura: etapas, padrões, exemplos.
- **Estranha** (design ruim) se elimina: rótulos ambíguos, ruído visual, inconsistência, passos desnecessários.
- **Pertinente** (aprender o sistema) se apoia: padrões consistentes, feedback que confirma.
Sinais: a pessoa precisa lembrar algo de outra tela; várias decisões ao mesmo tempo; tudo com o mesmo destaque. "7±2" de Miller é sobre memória de curto prazo, não limite de itens de menu.

## 5. Leis úteis (com o limite de cada uma)

Fitts (alvos frequentes grandes e próximos; destrutivos longe) · Hick (menos opções por decisão; não vale para listas que a pessoa escaneia por nome) · Jakob (siga convenções conhecidas, salvo ganho claro) · Tesler (complexidade inevitável fica no sistema) · Doherty (resposta < 400 ms ou indicador) · Gestalt (proximidade e semelhança comunicam grupo).

## 6. Conflitos entre princípios — decida pelo contexto

| Conflito | Exemplo | Como resolver |
|---|---|---|
| Simplicidade × flexibilidade | Esconder filtros avançados | Divulgação progressiva; padrão simples, avançado a um clique e lembrado |
| Consistência × contexto | Botão primário à direita, mas no celular embaixo | Consistência de comportamento e nome; posição segue a plataforma |
| Eficiência × prevenção de erro | Confirmar cada exclusão | Desfazer para o reversível; confirmação só para o irreversível |
| Descoberta × interface limpa | Ações só em hover | Ação visível para o frequente; menu para o raro; nunca só hover |
| Orientação × controle | Onboarding obrigatório | Pular sempre disponível; ajuda contextual depois |

Registre a decisão: conflito, contexto, escolha, mitigação, como validar.

## 7. Dark patterns (não implemente; aponte se encontrar)

Assinatura que renova sem aviso claro; cancelar mais difícil que assinar; custo revelado só no fim; caixas pré-marcadas de consentimento; texto que culpa quem recusa ("Não, prefiro pagar mais"); urgência ou escassez falsa; pergunta com dupla negação; item adicionado ao carrinho sem pedir. No Brasil, o CDC (art. 6º, 31, 39) e a LGPD (consentimento livre, informado e inequívoco; art. 8º) dão base legal para tratar vários deles como problema, não só como ética. Pedido explícito para implementar um desses: explique o risco e ofereça alternativa honesta.

## 8. Contexto cultural

Formatos de data, número, nome e endereço variam; nem todo mundo tem sobrenome, CEP ou CPF. Cores têm significados diferentes por cultura e domínio (vermelho = queda na bolsa ocidental, alta em alguns mercados asiáticos). Ícones e gestos não são universais. Leitura RTL espelha layout e ícones direcionais. Valide com pessoas do público, não com suposição.

## 9. Como relatar uma auditoria

Por achado: `arquivo:linha` ou tela, heurística/critério, severidade, frequência estimada (e a base da estimativa), evidência (passo para reproduzir, captura), correção proposta. Modelo em `templates/AUDIT.md`. Score geral só se servir para comparar versões, e nunca escondendo um 4.
