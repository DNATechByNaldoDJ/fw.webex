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

---

<img width="1359" height="678" alt="image" src="https://github.com/user-attachments/assets/9c482ff1-c052-4e05-addc-f50f483d777f" />
<img width="1359" height="682" alt="image" src="https://github.com/user-attachments/assets/7de9404f-b171-4813-b942-201d2cd1022c" />
<img width="1353" height="673" alt="image" src="https://github.com/user-attachments/assets/b65ba6d8-7ac8-4219-a47a-16b7a528e1de" />
<img width="1353" height="673" alt="image" src="https://github.com/user-attachments/assets/8c80db22-12de-4c18-b9a5-7fa0c6462cbc" />
<img width="1358" height="677" alt="image" src="https://github.com/user-attachments/assets/a1b326a1-35fa-43c1-a4db-2008829177db" />
<img width="1358" height="671" alt="image" src="https://github.com/user-attachments/assets/2c53e2e5-84db-4b72-b6f6-40cf49ce754a" />
<img width="1359" height="676" alt="image" src="https://github.com/user-attachments/assets/ccd8449f-ab70-4716-9ce1-1ac5bd5798fe" />
