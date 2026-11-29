# Exemplo 044 — WebExFormView (Formulário MVC com Abas, Validação e Grid Filho) (Fase 4)

Demonstra o `WebExFormView` e `WebExFormViewStruct` em um formulário completo de Pedido de Venda com abas, agrupamentos, campos tipados, validação *server-side* e grid filho `WebExBrowse`.

## Recursos demonstrados

* Organização em abas/pastas (`AddFolder`) e grupos de campos (`AddGroup`).
* Campos tipados (`C`, `N`, `D`, `L`, `Combo`) com validação *server-side* disparada no `blur` via `TWebChannel` (`FWWEBEX_FORMVIEW_VALIDATE`).
* Alternância de modos de operação (`VIEW`, `INSERT`, `UPDATE`, `DELETE`) e ações customizadas no rodapé (`Confirmar`, `Cancelar`, `Simular Total`).
* Grid filho `WebExBrowse` integrado (Itens do Pedido / `SC6`) dentro do formulário.

## Exemplo de uso (TL++)

```tlpp
oStruct := WebExFormViewStruct():New("SC5")
oStruct:AddField("C5_NUM",    "Numero",  "C", 6,  .T.)
oStruct:AddField("C5_CLIENTE","Cliente", "C", 40, .T.)
oStruct:AddField("C5_DESC",   "Desconto (%)","N", 5, .F.)

oFormView := WebExFormView():New("Pedido de Venda")
oFormView:SetStruct(oStruct)
oFormView:SetOnValidate({|cField, xVal, jAll| ValidarCampo(cField, xVal, jAll) })
oFormView:SetOnSubmit({|jData| GravarPedido(jData) })
```

## Execução no Protheus

Compile `src/fw.webex/contrib/fw.webex.totvs.features/` e `src/fw.webex/tests/fw.webex.examples/044/` e execute:

```advpl
u_FWWebExExample_044()
```

Código-fonte: [`fw.webex.example.044.tlpp`](./fw.webex.example.044.tlpp)
