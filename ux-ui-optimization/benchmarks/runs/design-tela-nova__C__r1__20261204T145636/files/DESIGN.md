# Comunicar sinistro: decisões de design

**Quem usa:** o segurado, no celular, muitas vezes na rua e logo depois do ocorrido, com pressa e nervoso.
**Tarefa:** registrar o sinistro e sair com um número de protocolo.

## Princípios
1. Uma coluna e uma pergunta por vez. Nada compete com o preenchimento.
2. Pedir pouco e explicar onde achar cada dado (apólice, BO).
3. O erro diz o que fazer e nada do que já foi digitado se perde.
4. Segurança antes do formulário: o aviso de 192/190 vem no topo.

## Tokens
| Papel | Valor | Contraste |
|---|---|---|
| Texto / fundo | `#14212b` / `#f2f5f7` | 14,96:1 |
| Texto secundário | `#4a5965` | 7,22:1 sobre branco |
| Ação (botão, seleção, foco) | `#0b5c85` | 7,28:1 com branco |
| Borda de campo | `#74858f` | 3,82:1 (UI ≥ 3:1) |
| Perigo | `#b42318` | 6,57:1 |
| Sucesso | `#067647` | 5,69:1 (ícone) |

- **Fonte:** a do sistema. Não baixa nada, o que importa com sinal fraco de celular. Campos com 16 px, para o iOS não dar zoom ao focar.
- **Toque:** alvos de 48 px ou mais, botão de envio fixo no rodapé com 52 px de altura e respeito à `safe-area`.
- **Espaçamento:** base de 4 px (4/8/12/16/24/32/48).

## Estados cobertos
Vazio, foco, erro por campo (borda, ícone e texto, não só cor), resumo de erros com links, enviando (botão travado com spinner), falha de rede (aviso fixo e dados preservados), sucesso com protocolo e botão para copiar.

## Pendências de integração
- `enviarParaServidor` em `app.js` está simulado. Ligue à API real (`multipart/form-data`).
- Link da política de privacidade (`href="#"`).
- O prazo de contato na tela de sucesso foi deixado genérico. Ajuste ao SLA real.
- Rascunho local não foi implementado de propósito: guardaria CPF e fotos no aparelho (LGPD). Se for necessário, faça no servidor.
