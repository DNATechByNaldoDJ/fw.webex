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

---

<img width="1359" height="677" alt="image" src="https://github.com/user-attachments/assets/77f3336c-4b35-42b2-9e3f-cc6a8cd24fae" />
<img width="1359" height="680" alt="image" src="https://github.com/user-attachments/assets/a5b351b9-d23d-4d73-b6bf-f5efc1ce8512" />
<img width="1358" height="679" alt="image" src="https://github.com/user-attachments/assets/e880ce82-aba6-41f7-948f-64c98b10088c" />
<img width="1359" height="679" alt="image" src="https://github.com/user-attachments/assets/96322c67-b417-4a6f-a86d-f951d1e387ba" />
<img width="1355" height="669" alt="image" src="https://github.com/user-attachments/assets/b0de0ab4-5640-4180-97a0-dbc445276dfc" />
<img width="1359" height="675" alt="image" src="https://github.com/user-attachments/assets/4353db57-5a4c-4efa-9881-cd60d2f8c95b" />
<img width="1359" height="675" alt="image" src="https://github.com/user-attachments/assets/42e580b7-b9d9-46ae-93b8-e5f2985f0ac9" />
<img width="1351" height="682" alt="image" src="https://github.com/user-attachments/assets/f427e167-791b-4ff1-a7f2-1ac563819773" />
