# FWWebEx Games Arcade (MVC 100% Web)

Port **100% Web em FWWebEx** dos três clássicos originalmente criados em **AdvPL (2008–2012)** no [BlackTDN](https://www.blacktdn.com.br/), evoluídos para **TL++ & MVC** no repositório [naldodj-advpl-tlpp-games](https://github.com/naldodj/naldodj-advpl-tlpp-games) (2025–2026) e agora reunidos em um **Arcade Hub MVC** rodando diretamente dentro do **TOTVS Protheus** (`TWebEngine` / `WebApp`) via `FWWebEx.TWebChannel`.

## Linha do Tempo Histórica

| Era | Tecnologia | Marcos |
| --- | --- | --- |
| **2008–2012** | AdvPL clássico (`MsDialog`, `TPaintPanel`, `Tone`) | [Sudoku (Nov/2008)](https://www.blacktdn.com.br/2008/11/protheus-ide-compilao-condicional.html), [SapuReCa v1.0b (Mar/2012)](https://www.blacktdn.com.br/2012/03/) e [Game 15 (Abr/2012)](https://www.blacktdn.com.br/2012/04/blacktdn-advpl-games-game-15-final.html) publicados no BlackTDN. |
| **2025–2026** | TL++ & MVC (`naldodj-advpl-tlpp-games`) | Refatoração 100% aderente a MVC em TL++: [Game 15 TL++ & MVC (Mai/2025)](https://www.blacktdn.com.br/2025/05/), Sudoku + [MCP Protheus/Harbour/Python (Mai/2025)](https://www.blacktdn.com.br/2025/05/blacktdn-mcp-no-protheus-com-base-no.html) e SapuReCa MVC com animações de GIF e áudio (Mai/2026). |
| **Dez/2026** | **FWWebEx MVC 100% Web** | Hub unificado (`U_FWWebExGames`) com os 3 jogos em abas, persistência DBFCDX, Modo Foco, isolamento de ciclo de vida entre abas (`isHostVisible`), Web Audio API (`Tone(3000,1)`) e tema completo em madeira no Game 15 Clássico. |

## Pontos de Entrada (Menu Protheus / SmartClient / WebApp)

| Função | Documentação | Destaques |
| --- | --- | --- |
| `FWWebEx.U_FWWebExGames(cTab)` | Este README | **Arcade Hub** — reúne Game 15, SapuReCa e Sudoku em abas (`WebExTabs`) na mesma tela. Aceita aba inicial opcional (`"GAME15"`, `"SAPURECA"`, `"SUDOKU"`). |
| `FWWebEx.U_FWWebExGame15()` | [game15/README.md](game15/README.md) | **Game 15** — tabuleiro 4x4, 3 skins (**Clássico Madeira** com ambientação completa, **Dark** e **Moderno**), som `Tone(3000,1)` via Web Audio API, Modo Foco, Save/Restore e Ranking Top 10 em DBFCDX. |
| `FWWebEx.U_FWWebExSapuReca()` | [sapureca/README.md](sapureca/README.md) | **SapuReCa** — 3 sapos verdes e 3 pererecas vermelhas com saltos animados (GIFs do RPO), áudio `sapos.wav` / `aplausos.wav` com fallback Web Audio, Desfazer, Reiniciar e pausa automática ao trocar de aba. |
| `FWWebEx.U_FWWebExSudoku(nLevel)` | [sudoku/README.md](sudoku/README.md) | **Sudoku 9x9** — 8 níveis de complexidade, digitação instantânea *keyboard-first*, modo Rascunho, Pincel, Auto-Avançar, Desfazer, Modo Foco, Save/Restore em disco e Ranking Top 10 em DBFCDX. |
| `FWWebEx.U_FWWebExPacMan()` | [pacman/README.md](pacman/README.md) | **Pac-Man** — baseado em `naldodj-html5-pacman`, labirinto 19x22, 4 fantasmas, áudio retrô Web Audio API, Tema Arcade Neon, Modo Foco e Ranking Top 10 em DBFCDX. |

Também disponíveis diretamente no menu de exemplos `U_FWWebExExample_000` em **`Games -> FWWebEx`**.

## Arquitetura MVC & Padrões Reutilizáveis no FWWebEx

Cada jogo vive em `src/fw.webex/extras/games/<jogo>/` mantendo estrita separação de responsabilidades:

- **Model (`mvc/fw.webex.<jogo>.model.tlpp`)**: regra de negócio pura em TL++ no AppServer (geração, validação, solver, persistência DBFCDX em `\game15\game15.dat` e `\sudoku\sudoku.dat`, com `try/catch/finally`, `FreeObj(@oErr)`, `dbCommit()` e restauração de área/`Set(_SET_DELETED)`).
- **Controller (`mvc/fw.webex.<jogo>.controller.tlpp`)**: orquestra `New()`, `Activate()`, `DeActivate()` e registra a rota no `WebExCustomDispatcher` (`FWWEBEX_GAME15_ACTION`, `FWWEBEX_SAPURECA_ACTION`, `FWWEBEX_SUDOKU_ACTION`).
- **View (`mvc/fw.webex.<jogo>.view.tlpp`)**: herda `WebExControl`, declara `GetRequiredResources()`, carrega sprites/GIFs/WAVs do RPO em Base64 e entrega a interface 100% Web (`fw.webex.game15.js`, `fw.webex.sapureca.js`, `fw.webex.sudoku.js`, `fw.webex.games.css`).

### O que esse Hub agrega ao core do FWWebEx
- **Ciclo de vida de abas (`isHostVisible`)**: módulos em abas ocultas pausam cronômetros, áudio e captura global de teclado automaticamente.
- **Modo Foco persistido (`localStorage`)**: alternância limpa (`Ocultar/Mostrar Painel`, atalho `P`) para priorizar a área principal em telas menores.
- **UX *keyboard-first***: interação instantânea no cliente com sincronização pontual via `FWWebEx.TWebChannel`.
- **Tematização isolada por escopo**: um módulo pode aplicar identidade visual própria (`.is-g15-classic`) sem afetar o tema global (`Light`/`Dark`/`Sunset`) do restante da aplicação.

## Resources RPO

Compilar no RPO:
- `src/resource/css/fw.webex.games.css`
- `src/resource/js/fw.webex.game15.js`
- `src/resource/js/fw.webex.sapureca.js`
- `src/resource/js/fw.webex.sudoku.js`
- `src/resource/js/fw.webex.pacman.js`
- `src/resource/games/game15/*` (sprites madeira `game15_b01.png`..`b16.png` e dark `game15_b01_dark.png`..`b16_dark.png`)
- `src/resource/games/sapureca/*` (cenário, GIFs animados e áudios `sapos.wav` / `aplausos.wav`)

Caso algum asset binário não esteja compilado no RPO, todos os jogos operam com fallback visual e sonoro nativo sem quebrar.
