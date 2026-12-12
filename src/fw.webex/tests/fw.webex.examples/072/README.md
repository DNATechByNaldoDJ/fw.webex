# Example 072 - `WebExGroupGrid` (Folha de Pagamento: SRA, SRD, SRV, CTT e SRJ)

Demonstra o componente **`WebExGroupGrid`** (Fase 14) conectado a dados reais do TOTVS Protheus via `TCSQLToArr()` realizando `JOIN` entre as tabelas `SRD` (Acumulados), `SRA` (Funcionários), `SRV` (Verbas), `CTT` (Centros de Custo) e `SRJ` (Funções).

## Recursos demonstrados
- **Agrupamento multinível dinâmico**: padrão `Centro de Custo (CTT) -> Função (SRJ) -> Funcionário (SRA)`, com opção de reagrupar em tempo real por `Competência (RD_DATARQ)`, `Tipo de Verba` e `Verba (SRV)`.
- **Subtotais automáticos por nível e Total Geral**: soma de `Proventos`, `Descontos`, `Bases` e `Líquido`.
- **Expansão/recolhimento em árvore**, filtro instantâneo, exportação (`Imprimir`, `CSV`, `Markdown`) e ação contextual `Auditar` via `FWWebEx.TWebChannel` abrindo modal arrastável e redimensionável.

## Como executar
```advpl
U_FWWebExExample_072()
```
