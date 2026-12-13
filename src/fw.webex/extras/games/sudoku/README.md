# FWWebEx Sudoku (MVC 100% Web)

Recriação **100% Web em FWWebEx** do clássico **Sudoku 9x9** — cuja história começou em **novembro de 2008** no BlackTDN (*Sudoku Tutorial* e [Compilação Condicional no Protheus IDE](https://www.blacktdn.com.br/2008/11/protheus-ide-compilao-condicional.html)), evoluiu para **TL++ & MVC** com integração [MCP/Harbour/Python](https://www.blacktdn.com.br/2025/05/blacktdn-mcp-no-protheus-com-base-no.html) em 2025–2026 (`naldodj-advpl-tlpp-games`) e agora ganha jogabilidade *keyboard-first* instantânea no navegador dentro do Protheus via `FWWebEx.TWebChannel`.

## Ponto de Entrada

- **Standalone**: `FWWebEx.U_FWWebExSudoku(nLevel)`
- **Via Arcade Hub**: `FWWebEx.U_FWWebExGames("SUDOKU")`
- **Menu de Exemplos**: `U_FWWebExExample_000` -> `Games -> FWWebEx -> Sudoku`

## Funcionalidades

- **8 Níveis de Complexidade**: de *Iniciante* (51 pistas, 5 dicas) até *Extremo / Mestre* e *Aleatório*, gerados e validados pelo solver TL++ no servidor.
- **Jogabilidade *Keyboard-First* Instantânea**: digitação direta `1–9` (teclado principal ou Numpad) com validação otimista imediata no cliente — sem precisar clicar em botões a cada célula.
- **Ferramentas de produtividade no tabuleiro**:
  - **Modo Rascunho (`N`)**: anotações de candidatos (1–9) em cada célula.
  - **Modo Pincel (`B`)**: fixa um dígito para preenchimento rápido em série.
  - **Auto-Avançar (`F`)**: pula automaticamente para a próxima célula vazia após digitar.
  - **Desfazer (`Ctrl+Z`)**, **Dica (`H`)**, **Verificar** e **Resolver** pelo solver TL++.
  - Contadores de dígitos restantes no teclado rápido e destaque automático de linha, coluna, bloco 3x3 e números iguais.
- **Modo Foco**: botão **Ocultar Painel / Mostrar Painel** (atalho `P`, salvo em `localStorage`) que centraliza e amplia a grade até `600px`.
- **Persistência DBFCDX + Disco**:
  - **Ranking Top 10**: tabela DBFCDX `\sudoku\sudoku.dat` + índice `\sudoku\sudoku.cdx` (alias `SUDOKU`, campos `SUD_NAME`, `SUD_LEVEL`, `SUD_LVNAME`, `SUD_NPLAYS`, `SUD_ERRORS`, `SUD_HINTS`, `SUD_TIME`, `SUD_DPTIME`), com `dbCommit()`, `try/catch/finally`, `FreeObj(@oErr)` e restauração segura de área e `Set(_SET_DELETED)`.
  - **Salvar / Restaurar partida**: arquivo `\sudoku\sudoku_fwwebex.sav` no servidor Protheus.
- **Isolamento de aba (`isHostVisible`)**: pausa cronômetro e atalhos quando a aba está oculta no Arcade Hub.

## Atalhos de Teclado

| Tecla | Ação |
| --- | --- |
| `1–9` / Numpad | Insere número (ou alterna rascunho) na célula ativa |
| `Setas` / `WASD` | Navega pelas células do tabuleiro 9x9 |
| `Tab` / `Enter` | Avança para a próxima célula vazia |
| `Del` / `Backspace` / `0` | Limpa a célula |
| `Ctrl+Z` | Desfaz a última jogada |
| `N` / `F` / `H` / `P` | Rascunho / Auto-Avançar / Dica / Modo Foco |

## Estrutura MVC & Resources

- `fw.webex.sudoku.app.tlpp` — entrada `U_FWWebExSudoku()`
- `mvc/fw.webex.sudoku.model.tlpp` — gerador em 8 níveis, verificador, solver backtracking, Save/Load em disco e Top 10 DBFCDX
- `mvc/fw.webex.sudoku.controller.tlpp` — dispatcher `FWWEBEX_SUDOKU_ACTION`
- `mvc/fw.webex.sudoku.view.tlpp` — `WebExControl`
- `src/resource/js/fw.webex.sudoku.js` & `src/resource/css/fw.webex.games.css`
