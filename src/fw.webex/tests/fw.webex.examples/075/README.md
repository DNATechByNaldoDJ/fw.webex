# Example 075 - WebExDashboard (BI Executivo com Cross-Filtering)

Exemplo interativo da **Fase 16** demonstrando o componente `WebExDashboard` conectado a dados reais de Pedidos de Venda (`SC5`, `SC6`, `SA1`, `SB1`, `SE4`) via `TCSQLToArr()` (com fallback demonstrativo automático).

## Recursos demonstrados
- **4 KPIs dinâmicos**: Faturamento Total (`SUM`), Ticket Médio (`AVG`), Pedidos Únicos (`DISTINCT`) e Itens Vendidos (`SUM`).
- **3 Gráficos SVG vetoriais offline com Cross-Filtering**: Donut por Status, Barras Horizontais (Top Clientes) e Barras Verticais (Condição de Pagamento). Clicar em qualquer fatia/barra filtra instantaneamente todos os demais widgets.
- **Tabela analítica ordenável**: com totalizador automático no rodapé e drill-down via `FWWebEx.TWebChannel`.
- **Modo Builder**: drag-and-drop de widgets, redimensionamento de largura (`-` / `+`), seletor de widgets visíveis, presets de layout e persistência em `localStorage`.
- **Exportação `WebExReport`**: Preview QuickReport, PDF vetorial, `.xlsx`, `.csv` e `.md` respeitando o recorte filtrado.

---

<img width="1349" height="672" alt="image" src="https://github.com/user-attachments/assets/16239ddb-28ec-4392-a12c-08fdc0d1e0ba" />
<img width="1359" height="677" alt="image" src="https://github.com/user-attachments/assets/cb89a6ec-c203-4b0a-abfe-af7aee1a9a00" />
