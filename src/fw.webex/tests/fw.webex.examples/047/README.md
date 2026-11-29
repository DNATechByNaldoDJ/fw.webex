# Exemplo 047 — WebExCalendar (Agenda Corporativa + Browse + Modal MVC) (Fase 5)

Demonstra o componente reutilizável `WebExCalendar` (`src/fw.webex/core/component/fw.webex.calendar.tlpp`), equivalente web ao `FWCalend`, integrado a um `WebExBrowse` de compromissos e a um `WebExModal` + `WebExFormView` para edição/consulta de eventos.

## Recursos demonstrados

* Grade mensal 100% offline com navegação de mês/ano, destaque do dia atual e badges coloridos por categoria de evento.
* Clique no dia (`SetOnDateClick`) filtrando os compromissos no `WebExBrowse` lateral via `reloadTargets`.
* Clique no evento (`SetOnEventClick`) abrindo `WebExModal` preenchido com `WebExFormView`.
* Estilização multi-tema (`Dark`, `Light`, `SUNSET`) sem dependências de bibliotecas externas de calendário.

## Execução no Protheus

Compile `src/fw.webex/core/component/`, `src/fw.webex/contrib/fw.webex.totvs.features/` e `src/fw.webex/tests/fw.webex.examples/047/` e execute:

```advpl
u_FWWebExExample_047()
```

Código-fonte: [`fw.webex.example.047.tlpp`](./fw.webex.example.047.tlpp)
