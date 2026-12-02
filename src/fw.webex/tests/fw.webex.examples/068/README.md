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

---

<img width="1359" height="713" alt="image" src="https://github.com/user-attachments/assets/bd6d6e08-fa0b-41b7-9386-27ffbace8d88" />
<img width="1351" height="715" alt="image" src="https://github.com/user-attachments/assets/855c760f-0eea-4762-bc21-ce93329e0244" />
<img width="1359" height="713" alt="image" src="https://github.com/user-attachments/assets/bc972b17-fe54-4287-a864-7297b49beb5a" />
<img width="1359" height="717" alt="image" src="https://github.com/user-attachments/assets/707f3674-7f9f-441f-9b4c-2c97cb89e8b4" />
<img width="1359" height="715" alt="image" src="https://github.com/user-attachments/assets/30e26486-7f0e-42b0-89fa-ab8fe7951ccb" />
<img width="1359" height="717" alt="image" src="https://github.com/user-attachments/assets/2c06f2cd-718c-4267-b24e-17a3493d6358" />
