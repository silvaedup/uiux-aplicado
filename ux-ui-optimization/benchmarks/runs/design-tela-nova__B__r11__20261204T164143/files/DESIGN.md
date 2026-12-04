# DESIGN.md — Abertura de sinistro (mobile)

## Suposições (briefing não trazia)
- Seguradora fictícia "Amparo Seguros"; troque nome, cores e 0800 pelos reais.
- Seguro genérico (auto e residencial); os tipos de sinistro cobrem os dois.
- Sem backend: o `action` do formulário é um placeholder; o envio mostra um estado de sucesso de demonstração.
- HTML + CSS; um script curto e opcional só para pré-visualizar fotos, contar caracteres e limitar a data a hoje. Sem ele o formulário continua funcionando (validação nativa do navegador).

## Público e contexto
Segurado que acabou de passar por um problema (batida, furto, alagamento). Está no celular, muitas vezes de pé, com uma mão, nervoso e às vezes com sinal fraco. Usa a tela uma ou duas vezes na vida.
**Tarefa principal:** comunicar o ocorrido com fotos em poucos minutos e sair com um número de protocolo.
**Caminho mínimo:** dados → tipo → data → descrição → fotos → enviar.

## Tom
Calmo, direto, acolhedor sem ser meloso. Frases curtas, voz ativa, sem "sinistrado", "evento", "aviso de sinistro" no corpo do texto (só no título, que é o termo que a pessoa vê na apólice).

## Paleta (contraste medido sobre o fundo indicado)
| Token | Cor | Função | Contraste |
|---|---|---|---|
| `--bg` | `#EEF2F1` | Fundo da página | — |
| `--surface` | `#FFFFFF` | Seções, campos | — |
| `--ink` | `#14212B` | Texto principal | 16,4:1 no branco |
| `--muted` | `#4B5A66` | Dicas, texto secundário | 7,1:1 no branco; 6,3:1 no fundo |
| `--brand` | `#0B5563` | Botão principal, seleção, foco | 8,4:1 no branco |
| `--line` | `#7A8A96` | Borda de campo | 3,6:1 no branco (1.4.11) |
| `--danger` | `#B42318` | Erro (sempre com ícone + texto) | 6,6:1 no branco; 5,9:1 no fundo de erro |
| `--ok` | `#1E6B45` | Sucesso | 6,5:1 no branco |
| `--signal` | `#F2B705` | Só nos cantos do visor de fotos (decorativo, sobre `--ink`) | 9,0:1 no `--ink` |

## Tipografia
- Títulos: **Archivo** 600/700 (sóbria, levemente técnica, combina com seguro).
- Corpo e campos: **Atkinson Hyperlegible** (feita para legibilidade; ajuda quem está nervoso ou com baixa visão).
- Fallback: `system-ui`. Escala: 14 · 16 · 18 · 22 · 28 px. Campos com 16 px (evita zoom automático no iOS).

## Espaçamento, raios, sombras
- Espaço: 4 · 8 · 12 · 16 · 24 · 32 · 48.
- Raios: 6 (chips/miniaturas) · 10 (campos/botões) · 16 (seções).
- Sombras: nenhuma em campos; uma leve na barra fixa de envio.

## Layout
Comparei **assistente em várias telas** × **página única em 4 seções numeradas**. Escolhi a página única: funciona sem JS, a pessoa vê tudo que será pedido (reduz ansiedade), e o progresso não se perde ao voltar. As seções são numeradas porque há sequência real. Botão de envio fixo no rodapé, ao alcance do polegar; `scroll-padding-bottom` impede que ele cubra o campo focado (WCAG 2.4.11).

```
[← Voltar]  Amparo Seguros
Comunicar sinistro
Leva cerca de 5 minutos...
┌ Precisa de guincho agora? 0800 ┐
① Seus dados
② O que aconteceu  (tipo em cartões, data, hora, local)
③ Conte como foi    (textarea + contador)
④ Fotos             [ visor com cantos amarelos ]
☐ Declaro que...
════ [ Enviar comunicado ] ════ (fixo)
```

## Elemento-assinatura
**O visor de câmera** na área de fotos: cantos em amarelo sinal (`--signal`) sobre fundo escuro, como o enquadramento de uma vistoria. Vem do mundo do assunto (foto de vistoria, sinalização de trânsito) e chama a atenção para a parte que mais demora. É o único ponto escuro e amarelo da tela; todo o resto é neutro.

## Componentes e estados
- **Campo:** rótulo visível acima, dica abaixo, erro abaixo da dica com ícone + texto (só aparece após a pessoa interagir — `:user-invalid`). Foco: anel de 3 px `--brand` com 2 px de afastamento.
- **Cartão de tipo (radio):** padrão, hover, foco, selecionado (borda 2 px + fundo tingido + ícone de check — não só cor).
- **Fotos:** vazio (convite + dicas do que fotografar), com fotos (miniaturas com "Remover" de 44 px), limite atingido (mensagem), erro de arquivo (formato/tamanho).
- **Botão principal:** padrão, hover, foco, ativo, desabilitado/enviando ("Enviando…" com spinner), sucesso (painel com protocolo).
- **Mensagens dinâmicas** em `role="status"` (4.1.3).

## O que evitar
Roxo, gradiente em texto, cards dentro de cards, emoji como ícone, placeholder como rótulo, `confirm()`, erro em toast que some, jargão de seguradora ("ressarcimento", "regulação") sem explicação.
