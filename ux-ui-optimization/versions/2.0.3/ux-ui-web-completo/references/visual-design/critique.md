# Crítica visual e gate de entrega

Critique o **renderizado**, não o código. Sem captura de tela, declare que a qualidade visual não foi verificada.

## 1. Avalie eixos separados (não some numa nota só)
| Eixo | Pergunta | Evidência |
|---|---|---|
| Funcionalidade | A tarefa principal funciona do início ao fim, com dados reais e estados de erro? | Fluxo executado no navegador |
| Usabilidade | Dá para concluir sem ajuda, sem hesitar, sem erro evitável? | Heurísticas; idealmente teste com pessoas |
| Qualidade visual | Hierarquia, alinhamento, ritmo, tipografia, contraste estão intencionais e consistentes? | Capturas em 2–3 larguras |
| Adequação ao produto | Combina com o registro, o público e o contexto de uso? | Comparação com o briefing/PRODUCT.md |
| Consistência com a identidade | Usa tokens, componentes e tom existentes? | Comparação com DESIGN.md/tela vizinha |
| Acessibilidade | Teclado, foco, contraste, nomes, alvos, reflow | `scripts/browser_audit.cjs` + verificação manual |
Uma nota alta num eixo não compensa falha grave em outro. Falha funcional ou de acessibilidade grave bloqueia a entrega.

## 2. Roteiro de olhar (5 minutos)
1. **Piscar** (2 s, ou desfocar a captura): o que chama atenção primeiro é o que deveria?
2. **Grade**: bordas alinhadas? Espaçamentos da escala? Grupos claros?
3. **Tipografia**: níveis distinguíveis, medida confortável, sem viúvas em títulos, números tabulares onde comparam.
4. **Cor**: ação reconhecível, semântica consistente, contraste, nada só por cor.
5. **Conteúdo extremo**: nome muito longo, lista vazia, 1 item, 1000 itens, valor negativo, erro.
6. **Larguras**: 320, a do público principal e uma grande; zoom 200%.
7. **Estados**: foco, hover, desabilitado, carregando, erro.
8. **Tirar um acessório**: o que pode sair sem perda? Tire.

## 3. Simplificar e polir
- **Destilar**: cada elemento faz um trabalho; repetição de informação sai; ações raras vão para menu.
- **Reforçar**: interface sem hierarquia → aumente contraste de tamanho/peso entre níveis, não adicione cor.
- **Aquietar**: interface barulhenta → menos cores de destaque, menos bordas, menos sombras, um nível de elevação.
- **Polir**: seleção de texto, cursor, barras de rolagem e foco no tema; alinhamento óptico de ícones; estados de transição sem salto de layout.

## 4. Gate de entrega (marque e informe o resultado)
- [ ] Tarefa principal concluída no navegador, com dados de teste.
- [ ] Estados vazio, carregando, erro e sucesso presentes e com texto útil.
- [ ] Contraste medido (texto 4,5:1 / grande 3:1 / componentes e foco 3:1).
- [ ] Teclado: tudo operável, foco visível e não encoberto.
- [ ] Alvos ≥ 24 px (e espaço adequado em toque).
- [ ] Sem rolagem horizontal em 320 px; texto não cortado com conteúdo longo.
- [ ] Movimento com alternativa reduzida.
- [ ] Revisão contra padrões genéricos feita (o que mudou e por quê).
- [ ] Decisões registradas em `DESIGN.md`.
Item que falhar: corrija ou liste como pendência com motivo. Não marque o que não verificou.
