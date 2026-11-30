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

---

<img width="1356" height="683" alt="image" src="https://github.com/user-attachments/assets/1614a1e7-3c14-44bb-8a4d-9b6372884b85" />
<img width="1359" height="685" alt="image" src="https://github.com/user-attachments/assets/c2d205df-52fe-4c30-b815-6ddc39ced030" />
<img width="1359" height="680" alt="image" src="https://github.com/user-attachments/assets/574e81fb-a5e3-4c52-ad6c-8c4f1b1a89c8" />
<img width="1359" height="677" alt="image" src="https://github.com/user-attachments/assets/892953b7-ec59-4501-bbe4-b332add063bc" />
