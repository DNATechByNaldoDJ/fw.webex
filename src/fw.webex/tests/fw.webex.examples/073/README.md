# Example 073 - `WebExGroupGrid` (Carteira de Pedidos: SC5, SC6, SA1, SB1 e SE4)

Demonstra o componente **`WebExGroupGrid`** (Fase 14) utilizando as mesmas tabelas reais do Exemplo 071 (`SC5`, `SC6`, `SA1`, `SB1` e `SE4`) via `TCSQLToArr()`.

## Recursos demonstrados
- **Agrupamento multinível dinâmico**: padrão `Cliente (SA1) -> Pedido (SC5)`, com opção de reagrupar em tempo real por `Cond. Pagamento (SE4)`, `Produto (SB1)` e `Status`.
- **Subtotais automáticos por nível e Total Geral**: soma de `Quantidade` e `Valor Total`, além de `Prc. Médio` (`AVG`).
- **Badges de status**, expansão/recolhimento em árvore, filtro rápido, exportação (`Imprimir`, `CSV`, `Markdown`) e ação contextual `Inspecionar` via `FWWebEx.TWebChannel`.

## Como executar
```advpl
U_FWWebExExample_073()
```
