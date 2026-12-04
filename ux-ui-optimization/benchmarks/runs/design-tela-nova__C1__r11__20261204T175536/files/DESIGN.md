# Comunicar sinistro: decisões de design

## Contexto e suposições
- Quem usa: o segurado, pelo celular, muitas vezes logo depois do ocorrido (na rua, sob estresse, com uma mão).
- Seguradora e telefones são placeholders ("Sua Seguradora", 0800 000 0000).
- Tipos de sinistro cobrem auto e residencial. Ajuste a lista para o seu produto.
- Não há backend: o envio é simulado (`DEMO = true` em `app.js`). Use `?erro` na URL para ver a falha de envio.

## Princípios
1. Calma e clareza acima de decoração: uma coluna, um botão principal e nada que distraia.
2. Segurança antes do formulário: o aviso para ligar 192/193 vem primeiro.
3. Nunca perder o que foi digitado: erros de validação e de rede mantêm tudo preenchido.
4. Pedir só o necessário: apólice opcional (localizamos pelo CPF), B.O. aparece só em roubo/furto.

## Visual
- Cores por função: ação/marca `#0b5e6b` (petróleo, sóbrio, longe do vermelho de erro), texto `#14232b`, secundário `#4d5f68`, erro `#b3261e`, sucesso `#1e6b3a`, aviso âmbar só no alerta de emergência. Todos os pares conferidos com AA (ver topo de `styles.css`).
- Tipografia: fonte do sistema, sem download. Na rede móvel isso conta mais que identidade tipográfica. Campos com 16 px para o iOS não dar zoom.
- Espaçamento em escala de 4/8 px; alvos de toque de 48 px (boa prática; o AA pede 24 px).
- Seções em `<fieldset>`, sem numeração de etapas: é uma página só, sem sequência obrigatória.

## Estados
| Estado | Como aparece |
|---|---|
| Inicial | Dicas de formato antes do erro |
| Erro de campo | Ao sair do campo (formato) e no envio; texto junto do campo, `aria-invalid`, borda de 2 px e ícone (não depende só de cor) |
| Resumo de erros | No topo após o envio, recebe o foco e tem links para cada campo |
| Fotos | Prévia em grade, remoção por id, avisos de arquivo inválido, grande demais ou acima do limite (`role="status"`) |
| Enviando | Botão com spinner e texto "Enviando comunicado e fotos…"; cliques repetidos são ignorados |
| Falha de rede | Alerta acima do botão (`role="alert"`), dados preservados, mesmo botão para tentar de novo |
| Sucesso | Protocolo em destaque, e-mail de confirmação, próximos passos; o foco vai para a tela |

## Privacidade (LGPD)
- Nada é guardado em `localStorage` (CPF e fotos num aparelho que pode ser compartilhado). Os blobs das prévias são liberados após remover ou enviar.
- A declaração com link para a política de privacidade é obrigatória. A base legal e o texto final precisam passar pelo jurídico.

## Próximos passos
- Backend: `POST /api/sinistros` multipart, devolvendo `{ protocolo }`. Validar tudo de novo no servidor (CPF, tamanho e tipo real do arquivo), limite de requisições, antivírus nas imagens.
- Comprimir as fotos no cliente antes do envio (redes 3G) e mostrar progresso por foto.
- Rascunho criptografado ou ligado à sessão autenticada, se a pesquisa mostrar abandono.
- Testar com leitor de tela real (TalkBack e VoiceOver) e com segurados.
