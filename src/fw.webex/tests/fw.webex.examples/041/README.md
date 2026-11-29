# Exemplo 041 — Master-Detail Empilhado (`WebExBrowseRelation`) (Fase 3)

Demonstra o relacionamento **Master-Detail** entre dois `WebExBrowse` empilhados verticalmente (Pedidos no topo e Itens do Pedido abaixo), sincronizados automaticamente pelo `WebExBrowseRelation`.

## Recursos demonstrados

* Vinculação de grade pai (`oBrwPed`) e grade filha (`oBrwItens`) via `WebExBrowseRelation`.
* Recarga automática da grade filha (`reloadTargets`) ao selecionar qualquer linha no cabeçalho de pedidos.
* Destaque visual da linha selecionada preservado após paginação ou reload (`fwwebex-row-selected`).
* Comunicação 100% offline via `FWWebEx.TWebChannel`.

## Exemplo de uso (TL++)

```tlpp
oRel := WebExBrowseRelation():New(oBrwPed, oBrwItens)
oRel:AddRelation("NUMERO", "PEDIDO")
oRel:Activate()
```

## Execução no Protheus

Compile `src/fw.webex/contrib/fw.webex.totvs.features/` e `src/fw.webex/tests/fw.webex.examples/041/` e execute:

```advpl
u_FWWebExExample_041()
```

Código-fonte: [`fw.webex.example.041.tlpp`](./fw.webex.example.041.tlpp)
