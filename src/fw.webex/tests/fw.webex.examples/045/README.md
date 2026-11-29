# Exemplo 045 — Dashboard Comercial (`WebExChart` + `WebExBrowse` + `WebExFormView` Modal) (Fase 4)

Demonstra um dashboard gerencial completo combinando gráficos interativos (`WebExChartFactory`) com três engines (**Chart.js**, **ApexCharts** e **SVG nativo offline**), conectados a um `WebExBrowse` filtrado por clique e consulta detalhada em `WebExModal` + `WebExFormView`.

## Recursos demonstrados

* `WebExChartFactory` alternando engines (`CHARTJS`, `APEXCHARTS` e `SVG` 100% offline, com fallback automático para SVG caso CDN esteja indisponível).
* Adaptação automática da paleta de cores aos temas `Dark`, `Light` e `SUNSET` (`--totvs-red` / `--bs-primary`).
* Clique interativo nas barras/fatias (`SetOnClick`) filtrando o `WebExBrowse` de pedidos via `reloadTargets`.
* Abertura de consulta MVC (`WebExFormView`) em `WebExModal` ao clicar em um pedido na grade.

## Execução no Protheus

Compile `src/fw.webex/contrib/fw.webex.totvs.features/` e `src/fw.webex/tests/fw.webex.examples/045/` e execute:

```advpl
u_FWWebExExample_045()
```

Código-fonte: [`fw.webex.example.045.tlpp`](./fw.webex.example.045.tlpp)
