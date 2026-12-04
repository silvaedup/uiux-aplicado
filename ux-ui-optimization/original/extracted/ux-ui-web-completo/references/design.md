# Modo B: projetar uma tela do zero

## 1. Moldar

Escreva antes de desenhar:

- Quem usa, em que contexto e com que frequência.
- A tarefa principal e o caminho mínimo até ela.
- Dispositivos (celular, desktop, ambos).
- Conteúdo real da tela. Se o briefing não traz, escreva textos plausíveis e específicos; texto genérico deixa o design com cara de modelo.
- Marca, stack, prazo e equipe.

Falta algo que mude o resultado? Pergunte no máximo três coisas. Se a pessoa quer o resultado já, siga e declare as suposições no topo.

Crie ou atualize `DESIGN.md` na raiz do projeto com: público, tom, paleta, tipografia, espaçamento, raios, sombras, componentes base e "o que evitar". Leia esse arquivo antes de cada tela nova.

## 2. Plano visual (antes de qualquer código)

- **Cores:** 4 a 6, nomeadas e com função (fundo, superfície, texto, marca, perigo, sucesso, foco). Confira o contraste já no plano.
- **Tipografia:** pelo menos dois papéis (títulos e corpo), opcionalmente um utilitário (números, rótulos). Escala definida (ex.: 14, 16, 20, 28, 40). Escolha fontes pelo assunto do produto, não pela primeira que vem à mente.
- **Espaçamento:** escala em múltiplos de 4 ou 8 px. Raios e sombras com no máximo três níveis.
- **Layout:** conceito em texto, com esboço ASCII quando ajudar. Compare duas opções e escolha uma.
- **Elemento-assinatura:** um único elemento ousado, tirado do mundo do assunto. O resto fica discreto.

Revise o plano contra o briefing. Troque qualquer parte que pareça padrão genérico e diga o que mudou. Se o briefing define a direção visual, siga-a exatamente.

Padrões a evitar, salvo pedido: creme com serifa e terracota; quase-preto com destaque neon; colunas de jornal com filetes; roxo sobre branco; gradiente em texto; cards dentro de cards; hero com número grande, legenda pequena e estatísticas.

## 3. Estrutura e navegação

- Organize pelas tarefas do usuário, não pelo organograma.
- Navegação principal com poucos itens e rótulos descritivos.
- Mostre onde a pessoa está (título, item ativo, breadcrumb).
- Divulgação progressiva para o que é secundário.
- Numeração e etiquetas só quando houver sequência ou hierarquia real.

## 4. Componentes e estados

Desenhe todos os estados de cada componente interativo: padrão, hover, foco visível, ativo, desabilitado, carregando, vazio, erro e sucesso. Cada lista tem vazio na primeira vez, vazio por filtro, carregando, erro, parcial e sucesso.

- Formulário: rótulo visível, dica de formato, erro junto ao campo, dados preservados ao errar.
- Feedback visual em até 100 ms; progresso se passar de 400 ms.
- Destrutivas: longe das principais, com "Desfazer" (ou confirmação, em massa).
- Arrastar sempre com alternativa por clique.
- Ícones SVG de um único conjunto (Lucide, Heroicons ou Phosphor). Sem emoji como ícone.
- Clicável parece clicável e tem `cursor: pointer`.

## 5. Movimento

- Prefira uma entrada orquestrada a várias microanimações espalhadas.
- Transições entre 150 e 300 ms. Entradas e saídas com ease-out. Nada surge escalando do zero.
- Ações disparadas por teclado não precisam animar.
- Respeite `prefers-reduced-motion`.

## 6. Texto como design

- Nomeie as coisas pelo que a pessoa controla e reconhece, não por termos internos.
- Voz ativa. O botão diz o resultado exato, e a ação mantém o mesmo nome no fluxo inteiro.
- Erro: o que aconteceu + como resolver. Vazio: convite para agir.
- Sem enchimento. Cada elemento faz uma coisa só.

## 7. Responsividade

Mobile primeiro. Teste em 320, 375, 768, 1024 e 1440 px. Em 320 px não pode haver rolagem horizontal (WCAG 1.4.10). Texto, chips e badges quebram linha sem cortar; muitos itens viram "+n" com acesso ao conteúdo completo.

## 8. Construir

Derive cada cor, fonte e espaçamento do plano, como variáveis CSS ou tokens. A tela já nasce com os critérios do `checklist.md` (rótulos, foco, contraste, alvos, estados). Cuidado com especificidade de CSS quando seletores de elemento e de classe disputam margem e padding.

Se o ambiente permitir, tire capturas de tela em cada largura e critique antes de entregar.

## 9. Gate de entrega

Marque cada item e informe o resultado:

- [ ] Tarefa principal concluída sem ajuda externa.
- [ ] Todos os estados desenhados (incluindo vazio e erro).
- [ ] Contraste medido: 4,5:1 texto, 3:1 componentes e foco.
- [ ] Tudo operável por teclado, com foco visível e não encoberto.
- [ ] Alvos com pelo menos 24×24 px (44 px no celular quando possível).
- [ ] Testado em 320, 375, 768, 1024 e 1440 px, sem texto cortado nem rolagem horizontal.
- [ ] Movimento entre 150 e 300 ms, com alternativa reduzida.
- [ ] Ícones SVG, sem emoji.
- [ ] Elemento-assinatura presente e justificado; teste de "remover um acessório" feito.
- [ ] Textos revisados: claros, ativos, sem jargão.
- [ ] Decisões registradas no `DESIGN.md`.

Item que falhar: corrija ou liste como pendência com motivo.
