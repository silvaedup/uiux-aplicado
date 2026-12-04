# Comunicar sinistro: decisões

## Suposições (confirmar)
- Sem marca definida: "Sua Seguradora" e o azul-petróleo `#0E4F6B` são provisórios. Troque em `:root` (styles.css).
- Seguro genérico (auto/residencial): os tipos de sinistro são exemplos. Ajuste a lista ao produto.
- Sem backend: o envio é simulado em `enviar()` (app.js). Abra com `?falha` para ver o estado de erro.
- Prazo de retorno ("1 dia útil") e link da política de privacidade são textos provisórios.

## Público e contexto
O segurado, no celular, muitas vezes logo depois do ocorrido, nervoso, na rua, às vezes com sol na tela e conexão ruim.
Princípios: **uma coluna, uma tarefa por bloco**; **nada de surpresa no envio** (dicas antes do erro); **nunca perder o que foi digitado**.

## Plano visual
| Função | Cor | Contraste |
|---|---|---|
| Texto | `#1B2A33` | 13,7:1 sobre fundo |
| Texto secundário | `#556670` | 5,5:1 |
| Ação/seleção | `#0E4F6B` | 8,9:1 (texto branco) |
| Borda de campo | `#7A8B94` | 3,5:1 (UI) |
| Erro | `#B42318` | 6,6:1 / 5,8:1 sobre fundo rosado |
| Sucesso | `#067647` | 5,7:1 |

- Tipografia: fonte do sistema (sem download em rede móvel). Escala de 13 a 24 px; campos com 16 px para o iOS não dar zoom.
- Espaçamento de 4 px de base; alvos de toque com 48 px; botão principal com 52 px.
- Layout: página única em 5 blocos numerados (a sequência existe, então a numeração informa). Não usei passos/wizard porque são poucos campos e dá para revisar tudo rolando.

## Comportamentos
- Validação ao sair do campo (formato), no envio (tudo) e ao digitar só para limpar o erro. Resumo no topo com links que levam ao campo; o resumo se atualiza à medida que os erros são corrigidos.
- CPF com dígito verificador e máscara; telefone com máscara; os dados vão sem pontuação.
- Data: não aceita data no futuro. A hora é opcional.
- Roubo/furto mostra o campo de B.O. (opcional na hora do envio).
- Fotos: lista própria com id (remover não depende de índice), prévia, recusa de tipo e tamanho com mensagem, foco vai para a foto vizinha após remover. HEIC sem prévia mostra o nome do arquivo.
- Envio: botão com `aria-busy` e spinner, cliques repetidos ignorados. Em caso de erro, mensagem no lugar e dados preservados; em caso de sucesso, protocolo em destaque e foco na confirmação.

## LGPD / segurança (pendente no backend)
- O checkbox de declaração e consentimento é obrigatório; o texto precisa passar pelo jurídico.
- Não há rascunho em `localStorage` de propósito: CPF e dados pessoais não devem ficar no aparelho sem decisão explícita.
- O backend precisa validar tudo de novo, conferir o tipo real dos arquivos (não só a extensão), limitar tamanho e remover EXIF de localização se não for usada.
