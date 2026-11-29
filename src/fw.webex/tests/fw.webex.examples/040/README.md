# Exemplo 040 — WebExMarkBrowse (Fase 3)

Demonstra o `WebExMarkBrowse` para seleção em lote de títulos/registros com marcação persistida no servidor Protheus via `TWebChannel` (`FWWEBEX_BROWSE_MARK`).

## Recursos demonstrados

* Coluna de seleção com checkboxes estilizados para os temas `Dark`, `Light` e `SUNSET`.
* Operações em lote: **Marcar Todos**, **Desmarcar Todos** e **Inverter Seleção**.
* Contador dinâmico de registros marcados e ação em lote (`AddAction`) consumindo os itens marcados no servidor.
* Integração com `WebExBrowseDispatcher` e feedback contextual (`SetFeedbackMode`).

## Exemplo de uso (TL++)

```tlpp
oBrowse := WebExMarkBrowse():New("Titulos a Pagar (SE2)")
oBrowse:SetArray(aTitulos)
oBrowse:AddColumn("Numero",  "NUMERO",  "C")
oBrowse:AddColumn("Fornecedor", "FORN", "C")
oBrowse:AddColumn("Valor",   "VALOR",   "N", "@E 999,999.99")
oBrowse:AddAction("BAIXAR", "Baixar Marcados", {|oBrw| ProcessarLote(oBrw:GetMarkedKeys()) })
```

## Execução no Protheus

Compile `src/fw.webex/contrib/fw.webex.totvs.features/` e `src/fw.webex/tests/fw.webex.examples/040/` e execute:

```advpl
u_FWWebExExample_040()
```

Código-fonte: [`fw.webex.example.040.tlpp`](./fw.webex.example.040.tlpp)
