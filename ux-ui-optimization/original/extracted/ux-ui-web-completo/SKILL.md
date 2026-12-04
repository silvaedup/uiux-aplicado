---
name: ux-ui-web-completo
description: Melhora UX/UI e acessibilidade de sites e apps web aplicando correções no código e verificando no navegador (heurísticas de Nielsen com severidade, WCAG 2.2 AA, leis de UX, estados, microcopy, números); projeta telas do zero com plano visual e gate de entrega; e define arquitetura de software com trade-offs e ADR. Use quando o usuário pedir para melhorar usabilidade, UX, UI, acessibilidade ou "experiência", revisar formulários, erros, exclusões, toasts, foco ou área de toque, criar ou redesenhar uma tela, landing page ou painel, ou decidir estrutura de sistema (módulos, camadas, API, banco, monólito ou microsserviços), mesmo sem citar UX, WCAG ou arquitetura. Não use só para explicar teoria.
---

# UX/UI Web Completo

Três modos. Escolha pelo pedido e pelo estado do projeto:

| Modo | Quando | Referência |
|---|---|---|
| **A. Aplicar** | Há código e o pedido é melhorar usabilidade, acessibilidade ou "experiência" | `references/checklist.md` e `references/stacks.md` |
| **B. Projetar** | Não há interface pronta, ou o pedido é criar ou redesenhar uma tela | `references/design.md` |
| **C. Arquitetura** | A pergunta é sobre estrutura: módulos, camadas, API, dados, tecnologia | `references/arquitetura.md` |

Pedido misto: entenda o sistema primeiro, depois projete ou aplique, e registre as decisões por último. Leia a referência do modo antes de começar.

## Princípios comuns

1. **Contexto antes de julgamento.** Sem saber quem usa, a tarefa principal e as restrições, a recomendação é palpite.
2. **Poucas mudanças certas.** Cinco correções verificadas valem mais que uma lista longa sem mudança nenhuma. Também não reescreva metade da interface.
3. **Respeite o que já existe.** Faça o inventário antes de propor: tema escuro, alto contraste, redução de movimento, teclado, ARIA, formatação de números, tokens de design. Não recomende o que já está pronto.
4. **Siga o padrão do projeto.** Mesmo estilo, nomes, sistema de eventos, framework e variáveis CSS. Correção que introduz uma biblioteca nova não é correção.
5. **Dados reais são sagrados.** Teste com cópia, banco em memória, fixture ou pasta temporária. Nunca com os dados do usuário. Apague os dados de teste ao terminar.
6. **Meça em vez de supor.** Contraste calculado, tamanho real do alvo, elemento focado depois de cada ação.
7. **Decisão registrada.** Design em `DESIGN.md`; arquitetura em ADR com gatilho para revisitar.
8. **Evite o visual padrão de IA** (Inter ou Roboto em tudo, roxo sobre branco, gradiente em texto, cards aninhados), salvo se o briefing pedir.

---

## Modo A: aplicar melhorias em sistema existente

**A1. Conhecer.** Leia README, pastas, ponto de entrada da interface e testes. Descubra como roda e como testa. Identifique a stack (HTML/JS puro, React, Vue, Angular, outro) e abra a seção correspondente de `references/stacks.md`.

**A2. Auditar.** Percorra os fluxos: cadastrar, editar, excluir, buscar, errar um campo, ficar sem rede, primeira vez (lista vazia). Para cada problema registre `arquivo:linha`, princípio violado (heurística ou critério WCAG) e severidade de Nielsen:

- 4 catástrofe (impede a tarefa) · 3 grave · 2 menor · 1 cosmético · 0 não é problema

Use `references/checklist.md` como roteiro. Achados mais comuns, que costumam valer primeiro:
- Excluir sem "Desfazer", ou `confirm()` em tudo, o que treina a pessoa a clicar "OK" sem ler.
- Erro num aviso que some em segundos, longe do campo.
- Mensagem vaga ("Erro!", "Algo deu errado", "Nada.") sem próximo passo.
- Campo só com placeholder, sem rótulo visível.
- Alvo de toque menor que 24×24 px; foco escondido atrás de barra fixa.
- Números sem alinhamento tabular, hífen no lugar do sinal de menos, negativo indicado só por cor.

**A3. Priorizar.** Ordene por severidade × frequência ÷ esforço. Aplique de 5 a 8 mudanças; o resto vira próximos passos. Registre o que não vai mudar e por quê (ex.: confirmação para exclusão em massa irreversível é correta).

**A4. Aplicar.** Prefira mecanismos reutilizáveis (uma função ou componente de erro para todos os formulários, um toast com ação para todas as exclusões). Texto curto, no idioma do app: o que aconteceu + o que fazer. Se há service worker com cache versionado, suba a versão. Atualize a documentação quando o comportamento visível mudar.

**A5. Verificar.**
- Rode a suíte existente. Mudou função pura (formatação, parsing)? Adicione teste.
- Abra no navegador (Playwright ou o disponível) com dados temporários e exercite cada fluxo alterado. Exemplos: o erro aparece junto ao campo e o campo recebe foco? Excluir esconde a linha, "Desfazer" traz de volta e, sem desfazer, a exclusão chega ao armazenamento ou ao servidor?
- Meça: `getBoundingClientRect()` para alvos, razão de contraste das cores novas, `document.activeElement` após cada ação.
- Se não houver navegador, diga isso no relatório e descreva o que ficou sem verificação.

**A6. Relatar** (no idioma do usuário):
1. Uma frase de resultado: o que mudou, testes, dados reais intactos.
2. Tabela: **o que mudou | princípio | arquivo:linha | como verifiquei**.
3. O que ficou de fora de propósito e por quê.
4. Próximo passo do usuário: teste de usabilidade com 5 pessoas fazendo tarefas reais.

Não cole o diff inteiro.

---

## Modo B: projetar tela do zero

Siga `references/design.md`. Resumo:

1. **Moldar:** usuário, tarefa principal, caminho mínimo, dispositivos, conteúdo real, restrições. Falta algo decisivo? Pergunte. Usuário quer já? Siga e declare suposições no topo.
2. **Plano visual antes do código:** 4 a 6 cores com função, tipografia com papéis e escala, escala de espaçamento, conceito de layout, um elemento-assinatura. Revise contra o briefing.
3. **Estrutura, componentes e todos os estados** (padrão, foco, ativo, desabilitado, carregando, vazio, erro, sucesso).
4. **Construir** derivando cada cor e fonte do plano; já nascer com os critérios do `checklist.md`.
5. **Gate de entrega** (lista em `design.md`) e registro em `DESIGN.md`.

---

## Modo C: arquitetura de software

Siga `references/arquitetura.md`. Resumo:

1. Enquadrar a decisão (pergunta, restrições, quem decide).
2. Requisitos funcionais, não funcionais e restrições.
3. Analisar o código existente: ciclos de dependência, violação de camada, arquivos ou classes enormes.
4. Comparar pelo menos duas opções reais com custo.
5. Desenhar com trade-offs: diagrama, API, dados, falhas, segurança.
6. ADR com gatilho para revisitar; validar com quem vai manter.

Padrão inicial: **monólito modular** com módulos por contexto de negócio. Microsserviço só com fronteira estável e necessidade própria de escala ou deploy.

---

## Restrições

- Não invente dados de usuários, métricas ou resultados de teste. Se não verificou, diga.
- Diga quando a recomendação depende de teste com usuários reais.
- Se o briefing conflitar com um princípio, siga o briefing e aponte o conflito.
