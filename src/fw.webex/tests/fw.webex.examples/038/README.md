# Exemplo 038 — WebExBrowse (Fase 1)

Demonstra o componente `WebExBrowse` (`src/fw.webex/contrib/fw.webex.totvs.features/`) em execução no `TWebEngine` com `TWebChannel`, reproduzindo o modelo de programação do `FWBrowse`:

* Provedor `SetDataArray()` com paginação, busca e ordenação *server-side* no AppServer (pronto para trocar para `SetDataTable()` + `SetAlias("SA1")` ou `SetDataQuery()` + `SetQuery(...)`).
* Legendas avaliadas no servidor (`AddLegend`).
* Definição de colunas compatível com `FWBrowse` (`AddColumn`).
* Eventos bidirecionais `SetChange`, `SetDoubleClick` e botão na barra de ações (`AddButton`) com recarga automática da página atual.

## Execução no Protheus

Compile o diretório `src/fw.webex/contrib/fw.webex.totvs.features/` e `src/fw.webex/tests/fw.webex.examples/038/` e execute:

```advpl
u_FWWebExExample_038()
```

---

<img width="1359" height="677" alt="image" src="https://github.com/user-attachments/assets/2057b33b-6f96-40cd-be3a-0df27546fa4c" />
<img width="1354" height="678" alt="image" src="https://github.com/user-attachments/assets/93e1b77c-b6e5-458c-9613-356c22cd4d6e" />
<img width="1357" height="675" alt="image" src="https://github.com/user-attachments/assets/c3f1b35e-941d-4e5c-9681-5ffd6ee3a60d" />
