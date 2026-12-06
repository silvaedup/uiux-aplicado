# Direção visual

Conceitos adaptados de `frontend-design` (Anthropic, Apache-2.0) e `impeccable` (P. Bakaus, Apache-2.0): ancorar no assunto, planejar antes do código, revisar contra padrões genéricos, calibrar ambição pelo registro da superfície. Reescritos; ver `THIRD_PARTY_NOTICES.md`.

## 1. Registro decide a ambição
| Registro | Ambição visual aparece como | Erro típico |
|---|---|---|
| Operar (sistema, painel, back-office) | Precisão, hierarquia, densidade, consistência, velocidade | Hero, gradientes e animação num sistema usado 8 h/dia |
| Persuadir (landing, campanha) | Identidade distinta, um momento memorável, prova concreta | Kit SaaS genérico; métricas inventadas |
| Ler (documentação, conteúdo) | Tipografia, medida de linha, navegação | Decoração competindo com o texto |
| Experiência (portfólio, vitrine) | O trabalho em primeiro plano | Interface mais chamativa que o conteúdo |

Sistema existente com identidade definida: **refinar preserva** (mantém marca, componentes, comportamento); só **redesenho** substitui, e deve ser pedido.

## 2. Ancorar no assunto
Antes de cor e fonte, nomeie: assunto, público, tarefa principal, contexto físico de uso (escritório, rua, sol, turno noturno). Vocabulário, materiais e documentos do domínio (apólice, laudo, extrato) são a fonte de escolhas distintas — não a última tendência. Use conteúdo real e específico; texto genérico deixa o design genérico.

## 3. Plano antes do código (curto)
- **Cor por função**: fundo, superfície, texto, texto secundário, marca/ação, perigo, sucesso, aviso, foco, borda. A quantidade sai das funções necessárias, não de um número fixo. Contraste conferido já no plano (`scripts/contrast_check.py`).
- **Tipografia por papel**: uma família costuma bastar em sistemas; duas quando houver contraste claro de papel. Escala definida (ex.: razão 1,2–1,25 para interfaces densas, maior para editorial), pesos com intenção, medida de 45–80 caracteres no corpo. Para opções: `python3 scripts/search_knowledge.py "tipografia <contexto>" --category typography`.
- **Espaçamento**: escala (4/8 px ou a do projeto); mais espaço acima de um título que abaixo; grupos próximos, separação clara entre grupos.
- **Layout**: conceito em uma frase + esboço ASCII quando ajudar. Compare alternativas **quando a decisão não for óbvia** (estrutura nova, fluxo crítico); não é obrigatório para ajuste local.
- **Princípios**: 2–4 frases que dizem o que torna esta interface certa para este público.
- **Elemento de destaque**: em Persuadir/Experiência, concentre a ousadia em um lugar; em Operar, o destaque costuma ser a própria clareza dos dados — não force um "elemento-assinatura".

## 4. Revisão contra o genérico
Padrões que aparecem por inércia em interface gerada (legítimos só quando o briefing os escolhe):
- fundo creme com serifa de alto contraste e destaque terracota; quase-preto com um único neon;
- kit de cards idênticos com o mesmo raio e sombra, gradientes decorativos, cards dentro de cards;
- rótulo em CAIXA ALTA acima de cada título; numeração 01/02/03 sem sequência real; "→" em todo link;
- hero com número grande, legenda pequena e três estatísticas;
- gradiente em texto; vidro/blur decorativo; barra colorida de um lado de caixa arredondada;
- uma palavra do título destacada em outra cor ou itálico; emoji como ícone;
- Inter/Roboto/system-ui em tudo por padrão (aceitável em sistemas quando é o padrão do projeto).
Pergunta-teste: "um prompt parecido para outro produto daria o mesmo resultado?". Se sim, troque essa parte e diga o que mudou. O briefing sempre vence.

## 5. Hierarquia e composição
Um ponto de entrada por tela; peso visual proporcional à importância e à frequência; alinhamento consistente (um eixo forte vale mais que bordas); espaço negativo como agrupamento; ritmo vertical consistente; estrutura (bordas, divisores, numeração) só quando codifica informação.

## 6. Cor
Neutros levemente tingidos pela cor da marca dão coesão; cor de ação reservada para ação; estados semânticos consistentes (perigo não é marca). Tema escuro não é inversão: superfícies mais claras para elevar, saturação menor, contraste reconferido. Nunca cor como único sinal (WCAG 1.4.1).

## 7. Ícones e imagens
Um conjunto de ícones coerente (o do projeto; SVG em geral, fonte de ícones se o projeto já usa); tamanho e traço consistentes; ícone sem rótulo só para ações universais e com nome acessível. Imagens reais do domínio superam ilustrações genéricas; dimensione para evitar CLS.

## 8. Movimento
Movimento explica mudança (abrir, expandir, confirmar, mover). Duração proporcional à distância e ao tamanho: microinterações ~100–200 ms, painéis ~200–400 ms; entradas com desaceleração. Um momento orquestrado vale mais que animação em toda seção. Ação repetida por teclado não precisa animar. `prefers-reduced-motion`: remova deslocamento e zoom, mantenha mudanças de opacidade curtas se ajudarem.

## 9. Responsividade
Comece pela restrição dominante do público (celular para o segurado em campo; desktop largo para o analista). Teste nas larguras reais do público e em 320 px (reflow). `@container` para componentes que mudam de largura. Texto, chips e badges quebram sem cortar.

## 10. Construir
Tokens primeiro (variáveis CSS ou tema do framework); componentes consomem tokens; cuidado com especificidade (classe de seção × classe de componente disputando margem). Veja o resultado renderizado e critique (`critique.md`). Registre em `DESIGN.md` (`templates/DESIGN.md`).
