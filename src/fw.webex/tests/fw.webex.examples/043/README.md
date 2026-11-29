# Exemplo 043 — Master-Detail em Dialog Modal Bootstrap 5 (Fase 3)

Demonstra a grade principal de Pedidos em tela cheia com abertura sob demanda dos Itens em um **Dialog Modal Bootstrap 5**, acionado tanto por duplo clique na linha quanto pelo botão de ação por linha (`AddRowAction`).

## Recursos demonstrados

* Ação contextual diretamente na linha da grade (`AddRowAction` com `Ver Itens`).
* Abertura de Modal Bootstrap 5 (`openModal`) com atualização dinâmica do título e recarga dos itens filtrados do pedido.
* Grade filha `WebExBrowse` renderizada dentro do modal com paginação e pesquisa independentes.

## Execução no Protheus

Compile `src/fw.webex/contrib/fw.webex.totvs.features/` e `src/fw.webex/tests/fw.webex.examples/043/` e execute:

```advpl
u_FWWebExExample_043()
```

Código-fonte: [`fw.webex.example.043.tlpp`](./fw.webex.example.043.tlpp)
