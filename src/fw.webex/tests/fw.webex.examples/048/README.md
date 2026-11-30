# Exemplo 048 — WebExTree (DBTree com Legendas) + WebExBrowse (BOM / SG1) (Fase 6)

Demonstra o componente reutilizável `WebExTree` (`src/fw.webex/core/component/fw.webex.tree.tlpp`), equivalente web ao clássico `DBTree` do Protheus, aplicado a uma Estrutura de Produto (`SG1` / BOM) sincronizada com um `WebExBrowse` de componentes.

## Recursos demonstrados

* API compatível com `DBTree`: `AddTree`, `AddTreeItem`, `EndTree`, `TreeSeek`, `GetCargo` e `GetNode`.
* Ícones e cores de legenda do Protheus nos nós (`BR_VERDE`, `BR_AMARELO`, `BR_VERMELHO`, etc.), cores CSS, classes `bi`/`fa`, imagens/Data URIs e mapa customizável pelo desenvolvedor via `SetIconMap(jIconMap)`.
* Busca instantânea na árvore preservando ancestrais expandidos, além dos botões **Expandir** e **Recolher** todos.
* Seleção de nó (`SetOnChange`) sincronizando automaticamente o `WebExBrowse` lateral (`reloadTargets`) e exibindo resumo de custo no alerta contextual.

## Exemplo de uso (TL++)

```tlpp
oTree := WebExTree():New("Estrutura de Produto (BOM)")
oTree:SetIconMap({ ;
    "OK_CUSTOM": "#198754", ;
    "WARN_ICON": "bi bi-exclamation-triangle-fill text-warning" ;
})
oTree:AddTree("PA-1000 Maquina CNC Industrial", .T., "FOLDER", "FOLDER", "PA-1000")
    oTree:AddTreeItem("MP-201 CLP Industrial 24VDC", "BR_VERDE", "MP-201")
    oTree:AddTreeItem("MP-203 Disjuntor Tripolar 32A", "BR_AMARELO", "MP-203")
    oTree:AddTreeItem("MP-303 Fuso de Esferas 25mm", "BR_VERMELHO", "MP-303")
oTree:EndTree()
```

## Execução no Protheus

Compile `src/fw.webex/core/component/`, `src/fw.webex/contrib/fw.webex.totvs.features/` e `src/fw.webex/tests/fw.webex.examples/048/` e execute:

```advpl
u_FWWebExExample_048()
```

---

<img width="1359" height="684" alt="image" src="https://github.com/user-attachments/assets/7192fca0-2d45-4d13-93a5-72308d697b73" />
<img width="1359" height="679" alt="image" src="https://github.com/user-attachments/assets/2f22e22a-19a6-4804-b0a5-59f1379b475c" />
<img width="1359" height="675" alt="image" src="https://github.com/user-attachments/assets/c5d192e1-2b57-46fb-b2df-16ab71b0de7d" />
<img width="1357" height="673" alt="image" src="https://github.com/user-attachments/assets/60875c79-1c4c-41bf-9269-adaf08374375" />
<img width="1359" height="677" alt="image" src="https://github.com/user-attachments/assets/ea0c3a3d-29ce-4818-a9f8-dfd26c04eafe" />
