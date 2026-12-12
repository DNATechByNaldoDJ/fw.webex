# Example 074 - WebExGroupGrid: Turnover Analítico (SRA / CTT / SRJ)

Exemplo analítico de **Turnover** baseado no Example 064, 100% standalone (sem exigir `hb.bridge`), utilizando `WebExGroupGrid` com dados reais do TOTVS Protheus via `TCSQLToArr()`.

## Recursos Demonstrados
- Seleção de período (`Periodo Inicial (YYYYMM)` / `Periodo Final (YYYYMM)`) via `ParamBox`, com detecção automática do último período na `SRD`/`SRA`.
- Cálculo mensal por Filial × Centro de Custo × Função: Ativos, Admissões, Demissões, Turnover (%) e faixas de status (`Saudavel (< 2%)`, `Atencao (2% a 5%)`, `Critico (> 5%)`).
- Reagrupamento dinâmico completo (arrastar e soltar chips, setas, presets de 1 clique, clique no cabeçalho da coluna, `Padrão` e `Limpar`).
- Impressão e exportação offline integradas ao `WebExReport` (Preview QuickReport, PDF Vetorial `.pdf`, Excel `.xlsx`, CSV `.csv` e Markdown `.md`).
- Respeito integral ao tema ativo do FWWebEx (`Dark`, `Light` e `SUNSET`).
