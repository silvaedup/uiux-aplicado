# DESIGN — Painel de sinistros abertos

> Proposta inicial (2026-12-04). Suposições a confirmar estão marcadas com **[S]**.

## Público e contexto
- Analistas de sinistros (uso diário, várias horas, desktop 1366–1920 px) e supervisores (visão da equipe, redistribuição).
- **[S]** Volume: centenas a poucos milhares de sinistros abertos ao mesmo tempo.
- Tarefa principal: **"o que eu preciso tocar hoje?"**, ou seja, achar os sinistros com prazo vencendo ou parados e abrir o detalhe.
- Caminho mínimo: abrir o painel → visão "Meus abertos" já ordenada por prazo → clicar na linha → detalhe abre no painel lateral, sem perder a lista.

## Tom
Ferramenta de trabalho: densa, calma, sem enfeite. A única coisa que "grita" é prazo vencido.

## Layout (escolhido: tabela + painel lateral)
Comparado com um kanban por status: o kanban fica ilegível com mais de ~30 cards por coluna, não ordena por prazo e
convida a arrastar para mudar status (ação de negócio que precisa de regra e registro). A tabela ganha em densidade, ordenação e leitura de prazo.

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Sinistros abertos                                   Atualizado há 2 min  ⟳   │
│ [Meus 38] [Vencendo SLA 12] [Sem responsável 7] [Todos abertos 412]          │  ← visões salvas (abas)
├──────────────────────────────────────────────────────────────────────────────┤
│ 🔍 Nº sinistro, apólice, segurado ou placa   Status ▾  Ramo ▾  Responsável ▾ │
│ Prazo ▾  Aberto entre [__] e [__]                         Limpar filtros     │
│ Filtros ativos: (Em análise ✕) (Auto ✕)                                      │
├──────────────────────────────────────────────────────────────────────────────┤
│ Nº sinistro │ Segurado     │ Ramo │ Status          │ Prazo         │Resp.│ Valor est. │
│ 2026-004812 │ Maria S.     │ Auto │ ◔ Em análise    │ ▰▰▰▰▰▱ 2 dias │ Ana │ 18.400,00  │
│ 2026-004790 │ Transp. Lima │ RCF  │ ⧗ Aguard. docs  │ ▰▰▰▰▰▰ venceu │ —   │ 92.150,00  │
│ …                                                                            │
│                                     1–50 de 412   ‹ 1 2 3 … 9 ›              │
└──────────────────────────────────────────────────────────────────────────────┘
                     clique na linha → painel lateral (direita, 480 px) com
                     resumo, documentos pendentes, histórico de status, "Abrir no sistema"
```
Em telas < 1024 px o painel lateral vira página cheia e a tabela esconde Ramo e Valor (acessíveis no detalhe).

## Elemento-assinatura: régua de prazo
Uma barra curta por linha mostrando o tempo consumido do prazo de regulação, sempre acompanhada de texto
("vence em 2 dias", "vencido há 3 dias"). Vem direto do trabalho real de sinistro (prazo regulatório/SLA interno).
Cores: no prazo = marca, < 48 h = atenção, vencido = perigo. **Nunca só cor**: texto + ícone.
O cálculo do prazo é feito **na API** (regra de negócio), o front só desenha.

## Paleta (contraste medido sobre #FFFFFF / #F4F5F2)
| Token | Hex | Função | Contraste |
|---|---|---|---|
| `--fundo` | #F4F5F2 | fundo da página | — |
| `--superficie` | #FFFFFF | tabela, painel | — |
| `--texto` | #1C2526 | texto principal | 15,7 / 14,3 |
| `--texto-2` | #4A5759 | rótulos, metadados | 7,5 / 6,9 |
| `--marca` | #0B5563 | ações, link, foco, prazo ok | 8,4 / 7,7 |
| `--perigo` | #B42318 | vencido, erro | 6,6 / 6,0 |
| `--atencao` | #8A5A00 | vence em < 48 h | 5,9 / 5,4 |
| `--sucesso` | #1F7A4D | confirmação | 5,3 / 4,9 |
| `--borda` | #7A8688 | borda de campo (componente) | 3,8 / 3,4 |

Fundos de badge: perigo #FDECEA (5,75), atenção #FDF3DC (5,37), sucesso #E6F4EC (4,69), marca #E3F0F2 (7,22).
Foco: contorno 2 px `--marca` com 2 px de afastamento.

## Tipografia
- IBM Plex Sans: UI e corpo. Tem algarismos tabulares, boa leitura densa e tom institucional sem ser genérico.
- IBM Plex Mono: nº de sinistro e apólice (fácil de ditar e conferir).
- Escala: 12 (metadado) · 14 (tabela, padrão) · 16 (campos) · 20 (título do painel lateral) · 24 (título da página).
- Valores: `font-variant-numeric: tabular-nums`, alinhados à direita, `Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL'})`.

## Espaçamento, raios, sombras
- Espaços: 4 · 8 · 12 · 16 · 24 · 32. Linha da tabela: 40 px (alvo ≥ 24 px garantido).
- Raios: 4 (campos, badges) · 8 (painel lateral). Sombra só no painel lateral.

## Status (texto + ícone, nunca só cor)
Aviso recebido · Em análise · Aguardando documentos · Em vistoria/regulação · Aguardando aprovação · Aprovado, aguardando pagamento.
**[S]** A lista real vem do sistema de sinistros; o mapa status → rótulo/ícone fica num arquivo único no front (`model/status.ts`).

## Estados da lista
| Estado | O que aparece |
|---|---|
| Carregando | 8 linhas-esqueleto; filtros continuam usáveis |
| Vazio (sem nada aberto) | "Nenhum sinistro aberto para você agora." + link "Ver todos abertos" |
| Vazio por filtro | "Nenhum sinistro com esses filtros." + botão "Limpar filtros" |
| Erro | "Não conseguimos carregar os sinistros. Verifique a conexão e tente de novo." + "Tentar de novo"; filtros preservados |
| Dados velhos | "Atualizado há 12 min" + ⟳; recarrega ao voltar à aba |
| Sucesso | contagem anunciada via `aria-live="polite"`: "412 sinistros" |

## Acessibilidade e comportamento
- `<table>` semântica com `<th scope="col">` e `aria-sort` nas colunas ordenáveis.
- Linha clicável tem um link real no nº do sinistro (teclado e "abrir em nova aba" funcionam).
- Filtros com rótulo visível; estado dos filtros **na URL** (compartilhável, botão voltar funciona).
- Painel lateral: foco vai para o título ao abrir, Esc fecha, foco volta para a linha de origem.
- CPF/CNPJ mascarados na lista (LGPD); completos só no detalhe, para quem tem permissão.
- `prefers-reduced-motion`: painel lateral aparece sem deslizar. Transição padrão 200 ms ease-out.
- Ícones: um único conjunto SVG (Lucide). Sem emoji.

## O que evitar
- Mudar status arrastando ou direto na tabela sem registro de motivo.
- Status indicado só por cor.
- Gráficos/indicadores no topo antes de a lista funcionar bem (a tarefa é agir, não contemplar).
- Roxo, gradiente, cards dentro de cards.
