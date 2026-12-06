# Tabelas, dashboards e interfaces corporativas

Registro "Operar": a pessoa usa todo dia, sob pressão, para decidir e agir. Clareza, densidade útil, velocidade e consistência valem mais que ornamento. Para opções concretas: `python3 scripts/search_knowledge.py "dashboard operacional" --category dashboards`.

## 1. Comece pela decisão
Para cada tela, escreva: quem usa, que decisão toma, com que frequência, o que precisa ver primeiro, o que faz em seguida. Dashboard sem decisão vira mural de números.
- **Operacional** (fila de sinistros, chamados): lista acionável, prioridade, SLA, filtros salvos, ações em lote.
- **Analítico** (carteira, sinistralidade): tendência, comparação com período/meta, drill-down.
- **Estratégico** (diretoria): poucos indicadores com contexto (meta, variação, período) e explicação.

## 2. Densidade
- Ofereça densidade confortável e compacta quando o público for misto; lembre a escolha.
- Altura de linha compacta ~32–36 px, confortável ~44–52 px; nunca alvos < 24 px (WCAG 2.5.8).
- Alinhe números à direita com `tabular-nums`, texto à esquerda, status com ícone + texto.
- Reduza bordas e caixas: espaçamento e alinhamento agrupam melhor que linhas por toda parte.

## 3. Tabelas
- Colunas: as que decidem primeiro; cabeçalho fixo em rolagem longa; primeira coluna fixa em tabelas largas; largura mínima para não cortar valores.
- Ordenação explícita (indicador + `aria-sort`); padrão útil (ex.: SLA mais próximo).
- Ações: frequentes visíveis na linha; raras em menu; ações em lote com contagem ("3 selecionados") e desfazer.
- Texto longo: truncar com acesso ao texto completo (tooltip acessível ou expandir).
- No celular: lista de cartões com os 3–4 campos principais, ou tabela com rolagem horizontal **contida** (tabela de dados é exceção do reflow 1.4.10, a página não).
- Edição em linha só para campos simples; salvar explícito ou automático com indicação.

## 4. Filtros, busca e paginação
- Filtros visíveis para os 2–4 mais usados; resto em painel. Mostre filtros ativos como chips removíveis + "Limpar filtros".
- Estado no URL (compartilhar, voltar). Filtros salvos para rotinas repetidas.
- Busca: tolera acentos e caixa; mostra o termo e a quantidade; vazio por busca ≠ vazio geral.
- Paginação: por cursor para dados que mudam; mostre total quando barato; "carregar mais" para feeds, páginas numeradas para tabelas de trabalho; preserve posição ao voltar do detalhe.
- Debounce de 200–300 ms na busca digitada e cancelamento da requisição anterior.

## 5. Indicadores e gráficos
- Cada número com período, unidade, comparação e fonte. Variação com sinal e texto, não só cor.
- Escolha do gráfico: tendência no tempo → linha; comparação entre categorias → barras (eixo começando em zero); parte do todo com poucas partes → barra empilhada 100% (pizza só com 2–3 fatias); distribuição → histograma/boxplot; correlação → dispersão.
- Paleta categórica com contraste 3:1 contra o fundo para marcas necessárias (1.4.11), legíveis para daltonismo; rótulos diretos quando possível.
- Alternativa acessível: tabela de dados ou resumo em texto do que o gráfico mostra.
- Sem 3D, sem eixo duplo enganoso, sem eixo truncado em barras.

## 6. Estados
Carregando com skeleton da tabela; vazio inicial com ação; vazio por filtro; erro parcial (um widget falhou, o resto funciona); dados desatualizados ("atualizado há 5 min" + atualizar); sem permissão para um widget.

## 7. Performance
Paginação ou virtualização acima de algumas centenas de linhas (meça); agregação no servidor; não refaça cálculo pesado por render; gráficos com muitos pontos em canvas.
