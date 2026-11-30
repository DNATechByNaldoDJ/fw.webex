# Exemplo 054 — `WebExGantt` (Cronograma PCP / Projetos)

Demonstração do componente **`WebExGantt`** (`src/fw.webex/core/component/fw.webex.gantt.tlpp`) integrado ao **`WebExBrowse`** para programação de ordens de produção (PCP) ou projetos sem dependência de CDN externo.

## Recursos Demonstrados

- **Cronograma 100% offline** em HTML/CSS/JS puro com barras proporcionais, indicador visual de progresso (`%`), dependências (`Dep: OP001`) e adaptação aos temas `Dark`, `Light` e `SUNSET`.
- **Escalas dinâmicas** (`Dia`, `Semana`, `Mês`) e filtro instantâneo por tarefa/setor.
- **Reagendamento via `TWebChannel`** (`-1d` / `+1d`) validado pelo callback `SetOnTaskMove(...)` no TL++, atualizando e recarregando o `WebExBrowse` (`SC2`) via `AddReloadTarget`.

## Execução no Protheus

```advpl
u_FWWebExExample_054()
```

--- 

<img width="1354" height="680" alt="image" src="https://github.com/user-attachments/assets/c1ba603f-eca0-4fa7-a983-859aa997694e" />
<img width="1357" height="683" alt="image" src="https://github.com/user-attachments/assets/f0e07bac-292d-4512-9b57-0f63e1a0939c" />
