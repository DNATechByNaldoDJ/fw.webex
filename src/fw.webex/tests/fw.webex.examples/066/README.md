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

---

<img width="1359" height="715" alt="image" src="https://github.com/user-attachments/assets/d05cec1a-a664-4c9f-b31c-faf4362f8542" />
<img width="1359" height="713" alt="image" src="https://github.com/user-attachments/assets/dd2e75d8-af24-426d-86e7-91f7d98ce9b2" />
<img width="1359" height="725" alt="image" src="https://github.com/user-attachments/assets/4c6efe30-c891-440d-8db9-fb8630947460" />
<img width="1359" height="719" alt="image" src="https://github.com/user-attachments/assets/114d54ef-6d0f-4794-a616-bf47d539dd6f" />
