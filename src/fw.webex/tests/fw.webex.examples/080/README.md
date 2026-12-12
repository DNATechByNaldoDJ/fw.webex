# Example 080 - WebExDashboard: Painel Executivo de Chamados (Modelo Fictício)

Exemplo interativo demonstrando o `WebExDashboard` aplicado à estrutura de análise de inventário de chamados (Módulo, Operadora/Alvo, Complexidade, Horas Brutas, Fator e Horas Ajustadas) com dados fictícios.

## Recursos Demonstrados
- **Filtros Globais e Cross-Filtering**: filtros por `Módulo`, `Complexidade` e `Operadora / Alvo` integrados ao clique interativo nos gráficos e na árvore.
- **4 KPIs Dinâmicos**: Total de Chamados (`COUNT`), Horas Brutas (`SUM`), Fator Médio (`AVG`) e Horas Ajustadas (`SUM`).
- **3 Gráficos SVG Compactos (4 + 4 + 4)**: Barras Horizontais (`HBAR`) por Módulo, `DONUT` por Complexidade e Barras Horizontais (`HBAR`) por Operadora/Alvo.
- **Árvore Hierárquica & Inventário**: widget `TREE` (`Módulo > Complexidade`) com alternância Árvore/Tabela + tabela completa de chamados com drill-down via `FWWebEx.TWebChannel`.
- **Presets & Exportação**: visões pré-configuradas (`Visao Executiva Completa`, `Foco Graficos & KPIs`, `Arvore & Inventario`) e exportação via `WebExReport`.
