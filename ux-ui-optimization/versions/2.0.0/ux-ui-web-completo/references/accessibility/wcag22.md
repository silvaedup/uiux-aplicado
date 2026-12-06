# WCAG 2.2 níveis A e AA

Fonte normativa: W3C Recommendation "Web Content Accessibility Guidelines (WCAG) 2.2" (https://www.w3.org/TR/WCAG22/) e "Understanding WCAG 2.2". A coluna "Requisito" é um **resumo** para triagem; em caso de dúvida, o texto normativo do W3C prevalece. 55 critérios (31 A + 24 AA). O 4.1.1 Parsing foi **removido** no 2.2 (não audite).

## 1. Camadas — não misture

1. **Requisito normativo**: o critério de sucesso. Falhar = não conforme.
2. **Técnica suficiente**: uma forma documentada pelo W3C de cumprir (ex.: `<label for>` para 1.3.1/3.3.2). Outras formas também podem cumprir.
3. **Técnica recomendada (advisory)**: melhora, não é exigida.
4. **Boa prática**: fora da WCAG (ex.: alvo de 44 px no celular — o 2.5.5 de 44 px é AAA).
5. **Exceção**: o próprio critério isenta (ex.: alvo em linha de texto no 2.5.8).
6. **Preferência de design**: escolha estética; nunca apresente como requisito.

Conformidade é por página completa e processo completo. Não declare "conforme WCAG" porque uma ferramenta automática não achou erro: ela cobre só parte dos critérios e não julga sentido (alt adequado, ordem lógica, rótulo claro). Diga o que foi testado, como, e o que ficou de fora.

## 2. Tabela de critérios

Legenda da verificação: **A** = automática detecta parte; **M** = exige teste manual; **AT** = testar com tecnologia assistiva.

### Perceptível
| Critério | Nível | Requisito (resumo) | Exceções e notas | Verificação |
|---|---|---|---|---|
| 1.1.1 Conteúdo não textual | A | Alternativa textual com o mesmo propósito; decorativo é ignorável (`alt=""`) | CAPTCHA, teste, sensorial: descrever o propósito | A+M |
| 1.2.1 Só áudio/só vídeo (gravado) | A | Transcrição (áudio) ou transcrição/trilha de áudio (vídeo mudo) | Mídia como alternativa de texto | M |
| 1.2.2 Legendas (gravado) | A | Legendas sincronizadas | Idem | M |
| 1.2.3 Audiodescrição ou alternativa (gravado) | A | Audiodescrição ou alternativa em texto | Idem | M |
| 1.2.4 Legendas (ao vivo) | AA | Legendas em áudio ao vivo | — | M |
| 1.2.5 Audiodescrição (gravado) | AA | Audiodescrição | — | M |
| 1.3.1 Informação e relações | A | Estrutura visual existe no código (títulos, listas, tabelas, rótulos, grupos) | — | A+M |
| 1.3.2 Sequência com significado | A | Ordem no código preserva o sentido | — | M |
| 1.3.3 Características sensoriais | A | Instrução não depende só de forma, posição, som ("botão verde à direita") | — | M |
| 1.3.4 Orientação | AA | Não travar retrato/paisagem | Essencial (ex.: cheque bancário) | M |
| 1.3.5 Identificar propósito do campo | AA | `autocomplete` com o propósito em campos sobre a própria pessoa | Só para os propósitos listados na WCAG | A+M |
| 1.4.1 Uso de cor | A | Cor não é o único meio de informação | — | M |
| 1.4.2 Controle de áudio | A | Áudio automático > 3 s pode ser pausado ou ter volume próprio | — | M |
| 1.4.3 Contraste mínimo | AA | Texto 4,5:1; texto grande (≥ 24 px, ou ≥ 18,66 px negrito) 3:1 | Decorativo, logotipo, inativo | A+M |
| 1.4.4 Redimensionar texto | AA | 200% sem perda de conteúdo ou função | Legendas, imagem de texto | M |
| 1.4.5 Imagem de texto | AA | Usar texto real | Personalizável ou essencial (logo) | M |
| 1.4.10 Reflow | AA | Sem rolagem em 2 direções em 320 CSS px de largura (ou 256 px de altura para rolagem horizontal) | Mapas, tabelas de dados, editores, jogos | A+M |
| 1.4.11 Contraste não textual | AA | 3:1 para limites e estados de componentes e gráficos necessários | Inativo; aparência do navegador não alterada | A+M |
| 1.4.12 Espaçamento de texto | AA | Sem perda com altura de linha 1,5×, parágrafo 2×, letras 0,12×, palavras 0,16× | — | M (bookmarklet/CSS) |
| 1.4.13 Conteúdo em hover/foco | AA | Dispensável (Esc), "pairável" e persistente | Controlado pelo navegador (`title`) | M |

### Operável
| Critério | Nível | Requisito (resumo) | Exceções e notas | Verificação |
|---|---|---|---|---|
| 2.1.1 Teclado | A | Toda função operável por teclado, sem tempo por tecla | Desenho à mão livre | M |
| 2.1.2 Sem armadilha de teclado | A | Foco sempre sai com teclado (e se não for Tab/Esc, diga como) | — | M |
| 2.1.4 Atalhos de uma tecla | A | Atalhos de caractere único podem ser desligados, remapeados ou só ativos com foco | — | M |
| 2.2.1 Tempo ajustável | A | Limite de tempo pode ser desligado, ajustado ou estendido (aviso ≥ 20 s, estender ≥ 10×) | Tempo real, essencial, > 20 h | M |
| 2.2.2 Pausar, parar, ocultar | A | Movimento/rolagem automática > 5 s e atualização automática controláveis | Essencial | M |
| 2.3.1 Três flashes | A | Nada pisca mais de 3×/s acima dos limiares | — | M |
| 2.4.1 Ignorar blocos | A | Mecanismo para pular blocos repetidos (link "pular", landmarks, títulos) | — | A+M |
| 2.4.2 Título da página | A | `<title>` descreve tópico ou propósito | — | A+M |
| 2.4.3 Ordem do foco | A | Ordem de foco preserva sentido e operação | — | M |
| 2.4.4 Propósito do link (contexto) | A | Texto do link + contexto programático dizem o destino | Ambíguo para todos | M |
| 2.4.5 Várias formas | AA | Mais de uma forma de achar páginas (busca, mapa, navegação) | Página resultado de processo | M |
| 2.4.6 Títulos e rótulos | AA | Descrevem tópico ou propósito | — | M |
| 2.4.7 Foco visível | AA | Indicador de foco visível ao usar teclado | — | M |
| 2.4.11 Foco não encoberto (mínimo) | AA | Elemento focado não fica **totalmente** escondido por conteúdo do autor (barras fixas, banners) | Conteúdo aberto pela pessoa | M |
| 2.5.1 Gestos de ponteiro | A | Gestos de vários pontos ou trajeto têm alternativa de ponto único | Essencial | M |
| 2.5.2 Cancelamento de ponteiro | A | Ação no "up", com como abortar/desfazer | Essencial | M |
| 2.5.3 Rótulo no nome | A | Nome acessível contém o texto visível do rótulo | — | A+M |
| 2.5.4 Atuação por movimento | A | Função por movimento do aparelho tem alternativa e pode ser desligada | — | M |
| 2.5.7 Movimentos de arrastar | AA | Arrastar tem alternativa de ponteiro único sem arrastar (cliques) | Essencial, navegador | M |
| 2.5.8 Tamanho do alvo (mínimo) | AA | Alvo ≥ 24×24 CSS px, **ou** círculo de 24 px centrado no alvo não cruza outro alvo nem o círculo dele | Em linha no texto, alternativa equivalente, controle do navegador, essencial, exigência legal | A+M |

### Compreensível
| Critério | Nível | Requisito (resumo) | Exceções e notas | Verificação |
|---|---|---|---|---|
| 3.1.1 Idioma da página | A | `lang` correto no `<html>` | — | A |
| 3.1.2 Idioma das partes | AA | `lang` em trechos em outro idioma | Nomes próprios, termos técnicos | M |
| 3.2.1 Em foco | A | Receber foco não muda contexto | — | M |
| 3.2.2 Na entrada | A | Mudar valor não muda contexto sem aviso prévio | — | M |
| 3.2.3 Navegação consistente | AA | Navegação repetida na mesma ordem | Mudança iniciada pela pessoa | M |
| 3.2.4 Identificação consistente | AA | Mesma função, mesmo nome/ícone | — | M |
| 3.2.6 Ajuda consistente | A | Mecanismo de ajuda repetido aparece na mesma ordem relativa | Mudança iniciada pela pessoa | M |
| 3.3.1 Identificação do erro | A | Erro detectado é identificado e descrito em texto | — | A+M |
| 3.3.2 Rótulos ou instruções | A | Campos têm rótulo ou instrução | — | A+M |
| 3.3.3 Sugestão de erro | AA | Sugerir correção quando conhecida | Segurança ou propósito | M |
| 3.3.4 Prevenção de erros (legal, financeiro, dados) | AA | Reversível, **ou** verificado, **ou** confirmado/revisável antes de enviar | — | M |
| 3.3.7 Entrada redundante | A | Não pedir de novo no mesmo processo (preencher ou permitir escolher) | Essencial, segurança, dado inválido | M |
| 3.3.8 Autenticação acessível (mínimo) | AA | Sem teste de função cognitiva, salvo alternativa, mecanismo de apoio (colar, gerenciador de senha), reconhecimento de objeto ou conteúdo pessoal | — | M |

### Robusto
| Critério | Nível | Requisito (resumo) | Exceções e notas | Verificação |
|---|---|---|---|---|
| 4.1.2 Nome, função, valor | A | Componentes têm nome, papel, estado e valor programáticos; mudanças notificadas | — | A+M+AT |
| 4.1.3 Mensagens de status | AA | Mensagens de status anunciadas sem receber foco (`role="status"`, `alert`, `log`) | — | M+AT |

## 3. Técnicas suficientes mais usadas

- 1.3.1/3.3.2: `<label for>`; `<fieldset><legend>` para grupos; `<th scope>` em tabelas de dados.
- 3.3.1: texto do erro + `aria-invalid` + `aria-describedby`.
- 2.4.11: `scroll-padding-top/bottom` com a altura real das barras fixas.
- 2.5.8: `min-width/min-height: 24px`, ou área ampliada com `::after { inset: -Npx }` sem sobrepor vizinhos.
- 4.1.3: contêiner `role="status"` presente antes da mensagem.
- 2.1.1/4.1.2: elementos nativos (`button`, `a href`, `select`) antes de ARIA. `div` clicável exige `role`, `tabindex`, Enter/Espaço e estado — evite.

## 4. Além do AA (boas práticas, declare como tal)

Alvo de 44×44 px em telas de toque; foco com contorno ≥ 2 px e 3:1 (2.4.13 é AAA); `prefers-reduced-motion` para animação não essencial (2.3.3 é AAA); linguagem simples; legendas em vídeo interno.

## 5. Protocolo de teste

1. **Automático**: `scripts/a11y_static_audit.py` (HTML estático) e `scripts/browser_audit.cjs` (renderizado; usa axe-core se o projeto já o tiver). Lighthouse se disponível.
2. **Teclado**: Tab/Shift+Tab por toda a página; Enter/Espaço/Esc/setas nos componentes; foco visível e não encoberto; sem armadilha.
3. **Zoom e reflow**: 200% e 400% (equivale a 320 px); espaçamento de texto 1.4.12.
4. **Leitor de tela** (quando disponível): NVDA+Firefox/Chrome, VoiceOver+Safari, TalkBack+Chrome. Títulos, landmarks, nomes, anúncios de status e erro.
5. **Conteúdo**: alt faz sentido, rótulos claros, erros com sugestão, ordem lógica.
6. **Relate** por critério: passou / falhou / não testado / não se aplica, com evidência.
