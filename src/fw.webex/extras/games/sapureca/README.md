# FWWebEx SapuReCa (MVC 100% Web)

Recriação **100% Web em FWWebEx** do clássico quebra-cabeça lógico **SapuReCa** (3 sapos verdes e 3 pererecas vermelhas que precisam inverter suas posições no pântano) — publicado originalmente em **AdvPL** no BlackTDN em [março de 2012](https://www.blacktdn.com.br/2012/03/) (*SapuReca v1.0b*), refatorado para **TL++ & MVC** em maio de 2026 (`naldodj-advpl-tlpp-games`) e agora portado para o browser dentro do Protheus via `FWWebEx.TWebChannel`.

## Ponto de Entrada

- **Standalone**: `FWWebEx.U_FWWebExSapuReca()`
- **Via Arcade Hub**: `FWWebEx.U_FWWebExGames("SAPURECA")`
- **Menu de Exemplos**: `U_FWWebExExample_000` -> `Games -> FWWebEx -> SapuReCa`

## Funcionalidades

- **Saltos animados fiéis à versão TL++**: arco parabólico suave e troca sincronizada entre os GIFs de repouso (`sapo_direita.gif`, `sapo_esquerda.gif`) e salto (`sapo_direita_pulando.gif`, `sapo_esquerda_pulando.gif`) carregados diretamente do RPO sobre o cenário original (`lagoa.jpg`).
- **Áudio original + Fallback Web Audio**: reproduz `sapos.wav` (coaxar) e `aplausos.wav` (vitória) direto do RPO, com síntese automática via Web Audio API caso o áudio binário não esteja compilado.
- **Detecção automática de vitória e travamento**: avisa imediatamente quando não há mais movimentos válidos e permite **Desfazer** (`Ctrl+Z` / botão) ou **Reiniciar**.
- **Isolamento completo no Arcade Hub (`isHostVisible`)**: ao trocar para outra aba (ex.: Sudoku ou Game 15), o SapuReCa pausa automaticamente o áudio, o cronômetro e a captura das teclas `1–7` (nada de sapo coaxando enquanto você joga Sudoku).

## Atalhos de Teclado

| Tecla | Ação |
| --- | --- |
| `1` a `7` | Move o sapo/perereca da posição correspondente |
| `Ctrl+Z` / `Backspace` | Desfaz o último salto |
| `R` | Reinicia o tabuleiro |

## Estrutura MVC & Resources

- `fw.webex.sapureca.app.tlpp` — entrada `U_FWWebExSapuReca()`
- `mvc/fw.webex.sapureca.model.tlpp` — validação de saltos (passo simples e pulo sobre oposto), histórico de desfazer, vitória e deadlock
- `mvc/fw.webex.sapureca.controller.tlpp` — dispatcher `FWWEBEX_SAPURECA_ACTION`
- `mvc/fw.webex.sapureca.view.tlpp` — `WebExControl` e injeção Base64 dos GIFs/JPG/WAVs do RPO
- `src/resource/js/fw.webex.sapureca.js` & `src/resource/css/fw.webex.games.css`
- `src/resource/games/sapureca/` (`lagoa.jpg`, `sapo_*.gif`, `sapos.wav`, `aplausos.wav`)
