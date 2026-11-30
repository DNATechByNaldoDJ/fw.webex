# Exemplo 049 — WebExKanban (Pipeline Comercial com Drag & Drop, WIP e Modal) (Fase 6)

Demonstra o componente reutilizável `WebExKanban` (`src/fw.webex/core/component/fw.webex.kanban.tlpp`) em um quadro de Pipeline Comercial com 4 colunas, limite WIP, validação de transição no Protheus e abertura de detalhes em `WebExModal` + `WebExFormView`.

## Recursos demonstrados

* Quadro Kanban 100% offline com **Drag & Drop HTML5** e botões rápidos `< / >` para mover cards sem arrastar.
* Limite **WIP** configurável por coluna (ex.: coluna `Em Analise` limitada a 2 cards) com indicador visual no cabeçalho.
* Faixas de prioridade nos cards, tags e valores comerciais.
* Validação *server-side* via `SetOnMove`: quando a regra TL++ retorna `ok: false` (ex.: estouro de WIP ou transição proibida), o card é revertido automaticamente para a coluna de origem e o motivo aparece no alerta de feedback.
* Clique no card (`SetOnCardClick`) abrindo `WebExModal` com `WebExFormView` preenchido com os dados da oportunidade.

## Exemplo de uso (TL++)

```tlpp
oKanban := WebExKanban():New("Pipeline Comercial")
oKanban:AddColumn("NOVO",    "Novos Leads", 0)
oKanban:AddColumn("ANALISE", "Em Analise",  2) // WIP maximo = 2
oKanban:AddColumn("FECHADO", "Fechado",     0)
oKanban:SetOnMove({|jMove| ValidarMovimento(jMove) })
oKanban:SetOnCardClick({|jCard| AbrirModalCard(jCard) })
```

## Execução no Protheus

Compile `src/fw.webex/core/component/`, `src/fw.webex/contrib/fw.webex.totvs.features/` e `src/fw.webex/tests/fw.webex.examples/049/` e execute:

```advpl
u_FWWebExExample_049()
```

--- 

<img width="1359" height="677" alt="image" src="https://github.com/user-attachments/assets/e0f95e66-910b-4ae1-9015-8fa5248a8236" />
<img width="1359" height="676" alt="image" src="https://github.com/user-attachments/assets/c04fefb9-3a31-4e41-8929-ae2832b100ec" />
<img width="1355" height="678" alt="image" src="https://github.com/user-attachments/assets/8a2e043f-9458-48da-a428-691f9d3ab23f" />
