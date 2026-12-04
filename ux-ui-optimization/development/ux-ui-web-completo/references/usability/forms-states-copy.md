# Formulários, estados e microcopy

## 1. Formulário

- **Rótulo visível** ligado ao campo (`<label for>` ou envolvendo o controle). Placeholder não é rótulo (WCAG 3.3.2) e some ao digitar.
- **Tipo e teclado certos**: `type="email"`, `tel`, `url`; `inputmode="decimal"/"numeric"` para números que não são quantidades (CPF, CEP, valor). `autocomplete` com o propósito do campo para dados pessoais (`name`, `email`, `tel`, `postal-code`, `cc-number`…): exigido por WCAG 1.3.5 e reduz erro. Não bloqueie colar.
- **Dica antes do erro**: formato e exemplo na dica (`aria-describedby`), não só depois de errar.
- **Obrigatoriedade** clara: marque o que é opcional quando a maioria é obrigatória (ou vice-versa), no texto do rótulo, não só com `*` de cor.
- **Validação**: no envio sempre; no `blur` para formato; ao digitar só para limpar um erro já mostrado. Não valide campo vazio enquanto a pessoa ainda não passou por ele.
- **Erro** (WCAG 3.3.1/3.3.3): texto junto ao campo, ligado por `aria-describedby` (ou `aria-errormessage`), `aria-invalid="true"`, foco no primeiro campo inválido. Com muitos campos, um resumo no topo com links para cada campo, focado após o envio. Preserve tudo o que foi digitado.
- **Envio**: botão diz o resultado ("Salvar cliente"); fica habilitado até o envio começar; durante o envio, desabilite ou ignore cliques repetidos e mostre progresso; depois, confirme o resultado no lugar onde a pessoa está olhando.
- **Entrada redundante** (WCAG 3.3.7): não peça de novo no mesmo fluxo o que já foi informado; ofereça "mesmo endereço de cobrança".
- **Autenticação acessível** (3.3.8): permita colar e gerenciador de senha; sem quebra-cabeça cognitivo sem alternativa.
- **Formulário longo**: agrupe com `<fieldset>`/`<legend>`; etapas só quando houver sequência real; salve rascunho; mostre progresso honesto.
- **Documentos brasileiros**: aceite CPF/CNPJ/CEP com ou sem pontuação, normalize, valide dígito verificador, formate na exibição.

Padrão reutilizável (HTML/JS): uma função `mostrarErro(form, campo, mensagem)` / `limparErro(form)` para todos os formulários. Exemplo funcionando em `evals/functional/melhora-ux-geral/referencia/gastos.html`. Variações por framework em `references/frameworks/`.

## 2. Estados de toda tela e lista

| Estado | Precisa de |
|---|---|
| Primeira vez (vazio) | Explicar o que aparece aqui + ação para começar |
| Vazio por filtro/busca | Dizer que é por causa do filtro + limpar filtros |
| Carregando | Skeleton com a forma do conteúdo se > ~300 ms; nada se < 100 ms (evita piscar) |
| Parcial | Mostrar o que veio e indicar o que falta |
| Erro | O que aconteceu + o que fazer + tentar de novo; preservar dados digitados |
| Offline | Indicar, permitir continuar se possível, sincronizar e avisar conflitos |
| Sucesso | Confirmar onde a pessoa está olhando; anunciar com `role="status"` |
| Sem permissão | Dizer por quê e a quem pedir |

Componentes interativos: padrão, hover, foco visível, ativo, desabilitado (com motivo quando não for óbvio), carregando, erro, sucesso.

## 3. Avisos (toasts)

- Contêiner `role="status"` + `aria-live="polite"` presente desde o carregamento; erros que exigem ação vão no lugar do erro, não em toast que some.
- Duração proporcional ao texto e à ação; pausa em hover e foco; botão de fechar quando há ação. Erro nunca some sozinho.
- Toast não é o único lugar de uma informação necessária para continuar.

## 4. Microcopy

- **Erro**: o que aconteceu + como resolver, sem culpar e sem "Ops!". "Informe um valor maior que zero. Ex.: 45,90" > "Valor inválido".
- **Rede**: "Sem conexão com o servidor. Confira a internet e tente de novo." Nunca "Erro 500", stack trace, nome de tabela.
- **Botão**: verbo + objeto, o mesmo nome no fluxo inteiro ("Publicar" → aviso "Publicado").
- **Vazio**: convite para agir, não humor genérico.
- **Linguagem do usuário**: nomeie pelo que a pessoa controla ("notificações"), não pela implementação ("webhooks").
- Voz ativa, frases curtas, maiúscula só na primeira palavra (padrão do português; Title Case é convenção do inglês).
- **Internacionalização**: textos fora do código; espaço para expansão (alemão ~30% maior); plurais com `Intl.PluralRules`; datas, números e moedas com `Intl`; `lang` correto na página e em trechos em outro idioma; `dir="rtl"` quando aplicável; nunca concatene frases traduzidas.
