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

---

<img width="1354" height="682" alt="image" src="https://github.com/user-attachments/assets/f5f084ab-1a64-47da-b685-d94611ad2794" />
<img width="1359" height="675" alt="image" src="https://github.com/user-attachments/assets/40bf7ba3-364b-476c-84ed-c62f67611eda" />
<img width="1359" height="679" alt="image" src="https://github.com/user-attachments/assets/6e951c7b-8ad6-4a05-b84f-83e1b638102a" />
<img width="1359" height="675" alt="image" src="https://github.com/user-attachments/assets/904c7586-dab1-4014-927f-94dfaad26e6f" />
<img width="1359" height="671" alt="image" src="https://github.com/user-attachments/assets/47bead8f-ce40-494e-bbd6-cb13c5a7a471" />
