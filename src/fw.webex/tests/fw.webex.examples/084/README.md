# Example 084 - WebExOptionPicker (Seleção Única, Múltipla e Reversível)

Exemplo interativo demonstrando o componente reutilizável de núcleo `WebExOptionPicker` (`src/fw.webex/core/component/fw.webex.option.picker.tlpp` + `fw.webex.option.picker.js/.css`), equivalente moderno do `f_Opcoes()` / MarkList do Protheus, 100% offline e compatível com os temas Light, Dark e Sunset.

## Recursos Demonstrados
- **Seleção Múltipla Reversível com Controle Auxiliar**: lista de relacionamentos (`SRB`, `SRD`, `SRC`, `SRF`, `CTT`, `SRJ`) com filtro em tempo real, filtro por categoria (`GPE`, `CTB`), seletor auxiliar por item (`INNER`, `LEFT`, `RIGHT`), badges, `codeHint` e chips removíveis de resumo.
- **Seleção Única Reversível**: lista de filiais (`01` a `04`) permitindo desmarcar o item ativo via clique ou `Espaço`/`Enter`, além de botão `Limpar` e `Reverter`.
- **Abertura em Modal (`FWWebEx.OptionPicker.openModal`)**: demonstração do padrão `f_Opcoes()` moderno para seleção de verbas (`PROVENTOS` / `DESCONTOS`) com retorno no callback `onConfirm`.
- **Operações Reversíveis & Histórico**: pilha de desfazer (`Reverter` / `Ctrl+Z`), inversão de seleção (`Inverter` / `Ctrl+I`), marcação em lote (`Marcar` / `Ctrl+A`) e limpeza (`Limpar`).
- **Navegação por Teclado e Célula**: `ArrowUp`/`ArrowDown` entre itens, `ArrowLeft`/`ArrowRight` entre a célula principal e o controle auxiliar, `Home`/`End`, `PageUp`/`PageDown` e `Espaço`/`Enter` para alternar a marcação.
- **Inspetor de Estado em Tempo Real**: painel sincronizado via evento DOM `fwwebex:optionpicker:change` exibindo em JSON a seleção combinada dos dois pickers e do modal.

## Onde encontrar no Catálogo (`Example 000`)
`FWWebEx -> TOTVSFeatures -> Forms & Lookups -> Example 084 - WebExOptionPicker`
