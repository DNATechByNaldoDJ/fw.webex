# Example 068 — Laboratório Interativo de Pictures Protheus / Clipper (SX3)

Valida ao vivo todas as famílias reais de `X3_PICTURE` do dicionário `SX3` do TOTVS Protheus suportadas pelo `WebExFormView`, formatando os valores já na carga inicial e auditando no `WebExBrowse` inferior o `ValType` e o valor cru recebidos no AppServer (TL++).

## Cobertura (3 Abas)

- **Texto & Documentos:** `@!`, `@!S20`, `@R 999.999.999-99` (CPF), `@R 99.999.999/9999-99` (CNPJ), `@!R NN.NNN.NNN/NNNN-99` (CNPJ Alfanumérico 2026), `@R 99999-999` (CEP), `@R (99) 99999-9999` (Celular), `@R! AAA-9N99` (Placa Mercosul), `@K!` e `@A!`.
- **Templates SX3 Reais:** modificadores colados sem espaço (`@R99:99:99`, `@R!.!!!`), Timestamp (`@R 9999-99-99 99:99:99`), UUID (`@R NNNNNNNN-NNNN-NNNN-NNNN-NNNNNNNNNNNN`), cartão mascarado (`@R****.****.****.9999`) e template puro sem `@` (`AA.999.999999`).
- **Numéricas SX3:** `@E 999,999,999,999.99`, `@EZ 999,999.99` (zero em branco), sufixos literais (`@E 999.99%`, `@E 99.99 m`), modificador colado (`@E999,999.99`) e contábil (`@EC 999,999.99`).

## Como executar

```advpl
u_FWWebExExample_068()
```
