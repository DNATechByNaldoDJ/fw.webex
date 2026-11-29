# Exemplo 042 — Master-Detail Lado a Lado (`WebExLayer` + `WebExBrowseRelation`) (Fase 3)

Demonstra o mesmo cenário **Master-Detail** (Pedidos x Itens) do Exemplo 041 distribuído em layout horizontal responsivo (`col-md-5` à esquerda e `col-md-7` à direita), evitando rolagem vertical em telas widescreen.

## Recursos demonstrados

* Composição de duas grades lado a lado usando colunas Bootstrap / `WebExLayer`.
* Sincronização automática de itens via `WebExBrowseRelation` ao clicar em um pedido.
* Aproveitamento otimizado de espaço com botões compactos do DataTables.

## Execução no Protheus

Compile `src/fw.webex/contrib/fw.webex.totvs.features/` e `src/fw.webex/tests/fw.webex.examples/042/` e execute:

```advpl
u_FWWebExExample_042()
```

Código-fonte: [`fw.webex.example.042.tlpp`](./fw.webex.example.042.tlpp)
