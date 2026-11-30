# Exemplo 050 — WebExLookup (Consulta Padrão F3 / SXB) + WebExFormView (Fase 7)

Demonstra o componente reutilizável `WebExLookup` (`src/fw.webex/core/component/fw.webex.lookup.tlpp`), inspirado no clássico `ConPad1` / `SXB` do Protheus, integrado nativamente aos campos de um `WebExFormView`.

## Recursos demonstrados

* Botão de lupa F3 renderizado automaticamente pelo `WebExFormView` quando `cLookUp` é informado em `AddField`, além do atalho de teclado **F3** no campo.
* Seletor de **Ordem de Pesquisa** (`AddOrder`, equivalente ao `SXB` Tipo 2) com busca e paginação *server-side* via `FWWebEx.TWebChannel`.
* **Filtro fixo** (`SetFilter`, equivalente ao `SXB` Tipo 6) ocultando produtos inativos na consulta `SB1`.
* **Preenchimento automático de campos irmãos** (`SetFillMap`, equivalente ao `SXB` Tipo 5): selecionar um Cliente (`SA1`) preenche Código, Loja, Razão Social e Cidade; selecionar um Produto (`SB1`) preenche Código, Descrição e Preço Unitário.
* Navegação por teclado dentro do modal (`ArrowUp`, `ArrowDown`, `Enter`, duplo clique).
* Suporte nativo a `X3_CBOX` em string (`"C=CIF;F=FOB;..."`) ou expressão `#Funcao()` (`Ap5Translate.prw`), respeitando a precedência F3 x Combo do `msmgetpr.prw` (campo `C5_TPFRETE`).

## Exemplo de uso (TL++)

```tlpp
oLkpCli := WebExLookup():New("Consulta Padrao de Clientes (SA1)", "SA1")
oLkpCli:AddOrder("Codigo", "CODIGO")
oLkpCli:AddOrder("Razao Social", "NOME")
oLkpCli:AddColumn("Codigo", "CODIGO", "C", "left")
oLkpCli:AddColumn("Razao Social", "NOME", "C", "left")
oLkpCli:SetReturnField("CODIGO")
oLkpCli:SetFillMap({ "C5_LOJA": "LOJA", "C5_NOMCLI": "NOME" })
oLkpCli:SetData(aClientes)
```

## Execução no Protheus

Compile `src/fw.webex/core/component/`, `src/fw.webex/contrib/fw.webex.totvs.features/` e `src/fw.webex/tests/fw.webex.examples/050/` e execute:

```advpl
u_FWWebExExample_050()
```

Código-fonte: [`fw.webex.example.050.tlpp`](./fw.webex.example.050.tlpp)

---

<img width="1359" height="682" alt="image" src="https://github.com/user-attachments/assets/072554ca-fd3d-4753-acf1-7fddcff8faf6" />
<img width="1359" height="679" alt="image" src="https://github.com/user-attachments/assets/d4ba8da9-b2e7-4a19-99d3-4d679ec731a7" />
<img width="1359" height="677" alt="image" src="https://github.com/user-attachments/assets/837ab78c-dcbe-467d-94b8-d101fb28431a" />
<img width="1357" height="677" alt="image" src="https://github.com/user-attachments/assets/1e95e6e8-9856-40bf-9093-6664fe50364f" />
<img width="1354" height="675" alt="image" src="https://github.com/user-attachments/assets/fbf4134f-43f4-4ab8-9bc8-0b260d5ed999" />
<img width="1354" height="675" alt="image" src="https://github.com/user-attachments/assets/c5d18de9-1aef-4fb0-b3b2-97af83500fa6" />
