# FWWebEx Game 15 (MVC 100% Web)

Recriação **100% Web em FWWebEx** do clássico quebra-cabeça deslizante **Game 15** — publicado originalmente em **AdvPL** no BlackTDN em [abril de 2012](https://www.blacktdn.com.br/2012/04/blacktdn-advpl-games-game-15-final.html) (mais de 2.000 linhas com `TPaintPanel`, `MsDialog` e `Tone(3000,1)`), modernizado para **TL++ & MVC** em [maio de 2025](https://www.blacktdn.com.br/2025/05/) (`naldodj-advpl-tlpp-games`) e agora portado para o navegador dentro do Protheus via `FWWebEx.TWebChannel`.

## Ponto de Entrada

- **Standalone**: `FWWebEx.U_FWWebExGame15()`
- **Via Arcade Hub**: `FWWebEx.U_FWWebExGames("GAME15")`
- **Menu de Exemplos**: `U_FWWebExExample_000` -> `Games -> FWWebEx -> Game 15`

## Funcionalidades

- **3 Skins visuais com ambientação completa**:
  - **Clássico (Madeira)** *(padrão)*: usa os sprites de madeira originais (`game15_b01.png`..`game15_b16.png`) e aplica a classe `.is-g15-classic` em toda a área do jogo — fundo em textura de madeira, moldura chanfrada, botões em latão, cabeçalhos dourados e painel Top 10 em madeira escura.
  - **Dark**: sprites escuros (`game15_b01_dark.png`..`game15_b16_dark.png`) integrados ao tema global do FWWebEx.
  - **Moderno**: peças vetoriais CSS limpas e responsivas, com realce das peças movíveis.
- **Áudio clássico `Tone(3000, 1)`**: sintetizado nativamente via **Web Audio API** a cada movimento de peça + fanfarra de vitória, com botão **Som: ON / OFF** (atalho `M`, preferência salva em `localStorage`).
- **Modo Foco**: botão **Ocultar Painel / Mostrar Painel** (atalho `P`, salvo em `localStorage`) que centraliza e amplia o tabuleiro (até `520px`).
- **Persistência no AppServer (DBFCDX + Disco)**:
  - **Ranking Top 10**: tabela DBFCDX `\game15\game15.dat` + índice `\game15\game15.cdx` (mesma estrutura e regra de ordenação da versão TL++), com `dbCommit()` imediato, `try/catch/finally` e `FreeObj(@oErr)`.
  - **Salvar / Restaurar partida**: persistência do estado atual no servidor Protheus.
- **Isolamento de aba (`isHostVisible`)**: pausa o cronômetro e ignora atalhos de teclado quando o jogo está em uma aba oculta do Arcade Hub.

## Atalhos de Teclado

| Tecla | Ação |
| --- | --- |
| `Setas` (`↑ ↓ ← →`) | Move a peça adjacente ao espaço vazio |
| `M` | Liga / desliga o som (`Tone(3000, 1)`) |
| `P` | Oculta / exibe o painel lateral (Modo Foco) |

## Estrutura MVC & Resources

- `fw.webex.game15.app.tlpp` — entrada `U_FWWebExGame15()`
- `mvc/fw.webex.game15.model.tlpp` — estado 4x4, embaralhamento solucionável, Save/Restore e Top 10 DBFCDX
- `mvc/fw.webex.game15.controller.tlpp` — dispatcher `FWWEBEX_GAME15_ACTION`
- `mvc/fw.webex.game15.view.tlpp` — `WebExControl` e injeção Base64 dos sprites do RPO
- `src/resource/js/fw.webex.game15.js` & `src/resource/css/fw.webex.games.css`
- `src/resource/games/game15/` (`game15_b01.png`..`b16.png` e `game15_b01_dark.png`..`b16_dark.png`)
