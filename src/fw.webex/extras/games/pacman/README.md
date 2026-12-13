# FWWebEx Pac-Man (MVC 100% Web)

Recriação **100% Web em FWWebEx** do clássico **Pac-Man** — baseada no projeto [naldodj-html5-pacman](https://github.com/naldodj/naldodj-html5-pacman), estruturada no mesmo paradigma **MVC (Model / Controller / View)** dos demais jogos do **FWWebEx Games Arcade**, com comunicação em tempo real via `FWWebEx.TWebChannel` e persistência de **Ranking Top 10 em DBFCDX** no AppServer Protheus.

## Ponto de Entrada

- **Standalone**: `FWWebEx.U_FWWebExPacMan()`
- **Via Arcade Hub**: `FWWebEx.U_FWWebExGames("PACMAN")`
- **Menu de Exemplos**: `U_FWWebExExample_000` -> `Games -> FWWebEx -> PACMAN`

## Funcionalidades

- **Labirinto 19x22 e física fiéis ao `naldodj-html5-pacman`**: paredes curvas originais (`Pacman.WALLS`), túnel lateral com teleporte, 182 pastilhas (`+10 pts`), 4 pílulas de poder (`+50 pts`), combo crescente de fantasmas (`200 / 400 / 800 / 1600 pts`) e vida extra a cada `10.000 pts`.
- **4 Fantasmas clássicos**: Blinky (`#FF0000`), Pinky (`#FFB8DE`), Inky (`#00FFDE`) e Clyde (`#FFB847`), com modo vulnerável (azul piscando em branco), retorno de olhos à casa central e progressão de velocidade por fase.
- **Tema Arcade Neon isolado por escopo (`.is-pacman-arcade`)**: ambientação completa de fliperama escuro (`#05070e`, azul neon `#38bdf8` e amarelo Pac-Man `#facc15`), alternável para o tema global do FWWebEx (Light/Dark/Sunset).
- **Áudio retrô 100% Web Audio API (zero dependência de MP3/OGG)**: trilha de abertura, *waka-waka*, pílula de poder, captura de fantasma, vida extra e *game over*, com botão **Som: ON / OFF** (atalho `M`, salvo em `localStorage`).
- **Modo Foco (`P`)**: oculta o painel lateral (D-Pad + Jogador + Ranking Top 10) para ampliar e centralizar o labirinto, com preferência persistida em `localStorage`.
- **Isolamento de aba (`isHostVisible`)**: pausa automaticamente o loop do jogo, cronômetro, áudio e captura de teclado quando o Pac-Man está em uma aba oculta do Arcade Hub.
- **Ranking Top 10 DBFCDX**: tabela `\pacman\pacman.dat` + índice `\pacman\pacman.cdx` (alias `PACMAN`, campos `PAC_NAME`, `PAC_SCORE`, `PAC_LEVEL`, `PAC_NPLAYS`, `PAC_TIME`, `PAC_DPTIME`), registro automático no Game Over, `dbCommit()`, `try/catch/finally` e `FreeObj(@oErr)`.

## Atalhos de Teclado

| Tecla | Ação |
| --- | --- |
| `Setas` / `WASD` | Controla a direção do Pac-Man |
| `N` | Inicia uma nova partida |
| `Espaço` / `Esc` | Pausa / retoma a partida |
| `M` | Liga / desliga o som retrô |
| `P` | Oculta / exibe o painel lateral (Modo Foco) |

## Estrutura MVC & Resources

- `fw.webex.pacman.app.tlpp` — entrada `U_FWWebExPacMan()`
- `mvc/fw.webex.pacman.model.tlpp` — estado e Ranking Top 10 DBFCDX (`\pacman\pacman.dat`)
- `mvc/fw.webex.pacman.controller.tlpp` — dispatcher `FWWEBEX_PACMAN_ACTION`
- `mvc/fw.webex.pacman.view.tlpp` — `WebExControl`
- `src/resource/js/fw.webex.pacman.js` & `src/resource/css/fw.webex.games.css`

## Créditos & Fonte Original

- **Implementação HTML5 original**: [daleharvey/pacman](https://github.com/daleharvey/pacman) por **Dale Harvey** (licença pública WTFPL v2).
- **Fork base de referência**: [naldodj/naldodj-html5-pacman](https://github.com/naldodj/naldodj-html5-pacman) por **Marinaldo de Jesus (Naldo DJ)**.
- **Port MVC 100% Web para TOTVS Protheus**: adaptado para a arquitetura `Model / Controller / View` do **FWWebEx** com persistência DBFCDX, Web Audio API, Modo Foco, isolamento de abas e tema Arcade Neon.
