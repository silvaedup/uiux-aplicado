# DESIGN.md: Abertura de sinistro (Seguro Auto)

## Suposições (o briefing não definia)
- Seguro **auto** (por isso a placa e os tipos de sinistro). Para residencial, troque a placa pelo endereço do imóvel e ajuste os tipos.
- Sem marca definida: a paleta abaixo é provisória e fica toda em variáveis CSS.
- Sem backend: o envio é simulado em `sinistro.js` (`envioSimulado`), com um TODO no ponto do `fetch` real.

## Público e contexto
Segurado no celular, muitas vezes logo depois do evento: nervoso, talvez na rua, com uma mão só e sinal fraco. Usa a tela uma vez. Precisa de texto muito legível, campos grandes, pouca coisa para decidir e a garantia de que o envio deu certo (protocolo).

## Tom
Calmo, direto, em segunda pessoa. Sem jargão de seguradora ("aviso de sinistro", "regulação"). Erros dizem o que aconteceu e como resolver.

## Paleta
| Token | Cor | Função | Contraste medido |
|---|---|---|---|
| `--bg` | #EDF1F0 | fundo | — |
| `--surface` | #FFFFFF | seções, campos | — |
| `--ink` | #17222B | texto | 16,2:1 |
| `--muted` | #4A5763 | dicas | 7,4:1 |
| `--line` | #6E7D88 | borda de campo | 4,2:1 (mín. 3:1) |
| `--brand` | #0B5D6B | petróleo: botão, seleção, foco | 7,5:1 |
| `--signal` | #F2B544 | âmbar: canhoto, número da etapa | texto `--ink` 8,8:1 |
| `--danger` | #B42318 | erro | 6,6:1 (5,8:1 sobre o fundo rosado) |
| `--success` | #1E7B4F | confirmação | 5,3:1 |

## Tipografia
Atkinson Hyperlegible (feita para baixa visão, diferencia 0/O e 1/l/I, o que ajuda em CPF e placa). Recai para a fonte do sistema se não carregar.
Escala: 14 / 16 / 20 / 28. Títulos em 700, corpo em 400. Números com `tabular-nums`. Campos com 16 px para o iOS não dar zoom.

## Espaço, raios e sombras
Espaços: 4, 8, 12, 16, 24, 32, 48. Raios: 6 (campos), 12 (seções, botões), 20 (canhoto). Uma sombra só, leve.
Alvos: campos com 48 px, botão de envio com 56 px, remover foto com 36 px e cartões de tipo com pelo menos 48 px.

## Layout
Coluna única de até 600 px em todas as larguras. Comparei com duas colunas no desktop e descartei: o uso é quase todo no celular, e um formulário de leitura linear erra menos. Três etapas numeradas em sequência real (dados → o que aconteceu → fotos) numa página só, sem wizard: dá para revisar tudo antes de enviar e nada se perde ao voltar.

## Elemento-assinatura
**Canhoto de protocolo** no topo: bloco petróleo com borda inferior picotada (máscara CSS) e faixa âmbar, como o comprovante de papel que a seguradora entrega. Ele mostra "Protocolo: gerado ao enviar", e o número aparece no mesmo estilo tracejado na confirmação. Fiz o teste de remover um acessório: tirei a sombra do canhoto e mantive só a máscara picotada e a faixa.

## Componentes e estados
- **Campo:** rótulo visível acima, dica abaixo do rótulo, erro abaixo do campo com ícone, borda vermelha e fundo rosado (não só cor). Valida ao sair do campo; depois do primeiro erro, revalida enquanto a pessoa digita.
- **Tipo de sinistro:** rádios nativos dentro de cartões com ícone. Selecionado = borda de 2 px + fundo tingido + selo ✓. Navega com as setas do teclado.
- **Fotos:** a área tracejada é o `<label>` de um `input file` nativo (câmera ou galeria). Miniaturas com botão "Remover foto N". O status é lido por leitor de tela ("2 de 10 fotos adicionadas"). Recusa arquivo que não é imagem, acima de 10 MB ou além de 10 fotos, e explica o motivo. Lista vazia mostra "Nenhuma foto adicionada ainda."
- **Envio:** com erros, mostra um resumo no topo com links que levam o foco a cada campo. Durante o envio, o botão mostra spinner e "Enviando…" e fica desabilitado. Se a rede falhar, aparece uma mensagem acima do botão e os dados continuam no formulário. Com sucesso, aparece o painel com o protocolo e o foco vai para ele.

## Movimento
150 ms nas trocas de borda e fundo; 200 ms na entrada das miniaturas. Com `prefers-reduced-motion`, nada anima e o spinner vira um anel pontilhado parado.

## O que evitar
Placeholder no lugar de rótulo; máscara que impede colar; `capture` no input (força a câmera e bloqueia a galeria); wizard com várias telas; roxo, gradiente, cards dentro de cards; emoji como ícone.
