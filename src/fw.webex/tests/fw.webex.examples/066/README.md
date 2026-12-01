# Example 066 - MVC Hierarquico 3 Niveis (Master -> Detail 1 -> Detail 2)

Exemplo didatico de persistencia MVC em 3 niveis sincronizados via `TWebChannel`:

- **Nivel 1 (Master — `SA1`)**: Clientes, com `Incluir Cliente` e menu `Acoes` (dropdown compacto fixado a direita) com `Ver Pedidos`, `Visualizar`, `Alterar` e `Excluir`.
- **Nivel 2 (Detail 1 — `SC5`)**: Pedidos de Venda filtrados pelo Cliente selecionado, com `Novo Pedido` e menu `Acoes` (`Ver Itens`, `Visualizar`, `Alterar`, `Excluir`).
- **Nivel 3 (Detail 2 / Sub-Detail — `SC6`)**: Itens do Pedido filtrados pelo Pedido selecionado no Nivel 2, com `Novo Item`, `Alterar Item` e `Excluir Item`, recalculando automaticamente o valor total do pedido no Nivel 2 via `reloadTargets`.

## Como executar

Compile `src/fw.webex/core/`, `src/fw.webex/contrib/fw.webex.totvs.features/` e `src/fw.webex/tests/fw.webex.examples/066/` e execute:

```advpl
u_FWWebExExample_066()
```
