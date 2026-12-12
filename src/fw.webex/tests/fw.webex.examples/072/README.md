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

---

<img width="1359" height="676" alt="image" src="https://github.com/user-attachments/assets/42a30d46-06c0-47cd-a8fc-8572d721bb54" />
<img width="1354" height="680" alt="image" src="https://github.com/user-attachments/assets/c4b2e8a0-cb14-42ac-82c2-02aab0d8b153" />
<img width="1348" height="673" alt="image" src="https://github.com/user-attachments/assets/75186000-2798-4fdb-a015-7bce109f1bce" />
