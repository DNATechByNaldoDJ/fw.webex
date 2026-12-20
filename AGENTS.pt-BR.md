# Convenções do FWWebEx

[English](AGENTS.md)

* Utilize uma branch dedicada de funcionalidade ou WIP (por exemplo
  `feat/<modulo>-<assunto>` ou `codex/wip-<pacote>-<assunto>`) para trabalho
  incremental. Registre avanços coesos na branch de trabalho; atualize a branch
  `main` protegida somente após aprovação na compilação RPO e validação. Após
  integrar e confirmar a inclusão em `main`, exclua as branches temporárias
  local e remota.

* Use quatro espaços por nível de indentação nos fontes próprios. Preserve a
  formatação, os avisos de copyright e as licenças (`Public Domain` / `MIT`)
  em ativos e bibliotecas de terceiros.

* Trate `tmp/` como área inteiramente descartável. Comandos e testes não podem
  depender de execuções anteriores em `tmp/`. Compile arquivos `.tlpp` sempre a
  partir do caminho mantido em `src/`; nunca deixe cópias duplicadas de `.tlpp`
  em `tmp/`, pois duplicatas confundem a resolução de fontes da extensão TOTVS.

* Preserve os nomes convencionais do repositório (`README.md`, `LICENSE`,
  `AGENTS.md`, `AGENTS.pt-BR.md`, `ChangeLog.txt`). Pareie a documentação em
  inglês com arquivos `.pt-BR.md` em português. Redija documentação em estilo
  impessoal, com foco em decisões, resultados e evidências, distinguindo
  claramente verificações automatizadas locais (`node --test`) de compilação
  manual no RPO e execução no AppServer/`TWebEngine`.

* Projete todo componente de interface ou infraestrutura para amplo
  reaproveitamento em todo o ecossistema FWWebEx: mantenha os componentes
  genéricos, desacoplados e autocontidos sempre que possível, em vez de
  vinculá-los a uma única tela, exemplo ou módulo `contrib`. Extraia
  primitivas reutilizáveis (como `WebExTabs` e `WebExModal`) para
  `src/fw.webex/core/component/` com seus próprios estilos multi-tema,
  permitindo que módulos `core` e `contrib` (como `WebExBrowseLegend` e
  `WebExFormView`) componham esses blocos sem duplicar marcação HTML ou CSS.

* Siga a convenção de arquivos e módulos do repositório:

  * Componentes centrais ficam em `src/fw.webex/core/`, extensões em
    `src/fw.webex/contrib/<modulo>/`, headers em `include/` e exemplos
    executáveis em `src/fw.webex/tests/fw.webex.examples/<NNN>/`.

  * Nomes de arquivos usam palavras em minúsculas separadas por pontos
    (`WebExBrowse` em `fw.webex.totvs.feature.browse.tlpp`, `WebExFormView` em
    `fw.webex.totvs.feature.form.view.tlpp`, `WebExChart` em `fw.webex.totvs.feature.chart.tlpp`).

  * Namespaces (`FWWebEx`, `FWWebEx.Tools`), classes, métodos, funções e
    procedures usam PascalCase. Pontos de entrada de exemplos publicados seguem
    `user function FWWebExExample_<NNN>()`.

* Use `#include "fw.webex.th"` como header padrão do núcleo e
  `#include "fw.webex.browse.th"` nos módulos de browse, formulário MVC e
  gráficos. Acrescente outros headers (`totvs.ch`, `tlpp-core.th`, etc.)
  somente quando suas declarações ou macros forem efetivamente utilizadas.

* Aplique tipagem estrita e declarações `local` obrigatórias em TL++:

  * Declare explicitamente toda variável de controle de loop `for` e toda
    variável temporária como `local` tipada no topo do método ou função (por
    exemplo `local nI as numeric`, `local nG as numeric`) para evitar o warning
    de compilação `W0004 For variable is not Local`.

  * Agrupe declarações de variáveis por tipo de dado e ordene os grupos
    alfabeticamente pelo prefixo do tipo (`a`, `b`, `c`, `d`, `j`, `l`, `n`,
    `o`, `x`). Preserve dependências de inicialização; atribua valores
    dependentes após as declarações.

  * Padronize a tipagem de codeblocks entre TL++ e `paramtype`:
    - Em declarações de `class`/`method`, propriedades e variáveis `local`, use
      sempre `as codeblock` (nunca `as block`, que gera `Invalid Type BLOCK`).
    - O `include/fw.webex.th` carrega automaticamente `include/fw.webex.parmtype.th`
      logo após `parmtype.ch`, disponibilizando `#xcommand PARAMTYPE ... AS CODEBLOCK`
      -> `AS BLOCK` (`ValType == "B"`) sem interferir em `local` ou assinaturas de
      métodos. Fontes que usem `paramtype ... as codeblock` devem incluir
      `fw.webex.th` (ou `fw.webex.parmtype.th`); fontes isolados sem esse include
      devem usar `as block` dentro de `paramtype`.

  * Centralize operações de IO de arquivos e diretórios no servidor via
    `WebExSafeIO` (`src/fw.webex/core/tools/fw.webex.safe.io.tlpp`), usando
    `WebExSafeIO():RunElevated(bAction, cScope, cReason)` (com restauração
    obrigatória em `try/finally` e validação de `FWIsInCallStack`) somente nas
    rotinas autorizadas do core que precisam acessar pastas protegidas
    (`\fwwebex\security`, `\fwwebex\audit`, `\fwwebex\state`, `\profile`).

  * Declare o tipo de retorno exato em todos os métodos (`as character` para
    métodos que retornam IDs textuais como `AddButton`, `AddFilter` ou
    `AddRowAction`; nunca declare `as object` ao retornar um ID caractere).

  * Resolva constantes e expressões invariantes antes dos loops. Mantenha a
    negação dentro da expressão do alias: `(cAlias)->(!Eof())`.

* Respeite as salvaguardas validadas de runtime e herança em TL++:

  * Nunca chame `tlpp.ToStr()` diretamente sobre propriedades de `JSONObject`
    em filtros, pesquisas ou comparações; valide e converta com segurança usando
    `if(ValType(xVal) == "C", xVal, cValToChar(xVal))` e
    `AllTrim(cValToChar(...))`.

  * Evite atribuições com efeito colateral inline dentro de `if(...)` em
    codeblocks; extraia lógica de alteração de estado para `static function`
    dedicadas.

  * Nunca utilize chamadas multinível `_Super:_Super:RenderHTML()`; exponha um
    método protegido na classe base (como `__RenderControlHTML()`).

  * Nunca insira HTML contendo aspas duplas (como `type="checkbox"`) em
    propriedades de texto de `jDataTableOptions` (`ToJSObjectString` não escapa
    aspas internas); injete elementos DOM interativos em `bindEvents()` no JS
    ou trafegue JSON estruturado via `<script type="application/json">`.

* Mantenha gestão de memória rigorosa e diagnóstico completo de erros:

  * Libere arrays temporários próprios com `FWFreeArray(@aArr)` e objetos com
    `FreeObj(@oObj)` em toda saída. Encerre exemplos com `WEBEXOBJECT CLEAN`,
    `fErase(cFile)` e `WebFileTools():ObliterateFWWebExTmpFiles(.T.)`.

  * Nunca chame `FWFreeArray()` sobre um array temporário de agrupamento ou
    índice que armazene referências para sub-arrays de propriedades da classe
    (como `::aLegends`), pois `FWFreeArray` zera recursivamente os sub-arrays
    internos; utilize `aSize(aTemp, 0)` raso nesses casos.

  * Em todo bloco TL++ `try ... catch oError`, exiba ao usuário apenas a
    descrição limpa (`oError:Description` em `MsgStop` ou JSON `error`), envie
    o diagnóstico completo (`Description`, `ErrorStack` com fonte/linha e
    `ErrorEnv`) para o console do AppServer via `ConOut()` (por exemplo
    `WebExBrowseDispatcher():LogError(ProcName(0), oError)`) e libere o objeto
    com `if (ValType(oError) == "O"); FreeObj(@oError); endif`.

* Prefira comunicação via `TWebEngine` + `TWebChannel` (`JSToAdvPL` /
  `AdvPLToJS`) com payloads JSON correlacionados por UUID, evitando exigir
  infraestrutura REST para operações de interface. Sempre salve e restaure
  `oChannel:bJSToAdvPL` ao vincular um dispatcher. Renderize e exiba páginas
  nos exemplos usando `WebFileTools():HTMLFromControl(oPage, oPage:GetFWWebExTmpPath(), @cFile, @cHTML, .T.)` seguido de
  `FWExampleTools():HtmlFileShow(cHTML, cTitle, cFile, oChannel, oChannel:bJSToAdvPL)`.

* Garanta compatibilidade total com múltiplos temas (**Dark**, **Light** e
  **SUNSET**), sem nenhuma cor de texto ou destaque fixada:

  * Derive cores de destaque de CSS custom properties:
    `--fwwebex-browse-accent: var(--totvs-red, var(--bs-primary, #0d6efd))`
    e `color-mix()` para linhas selecionadas, checkboxes, abas ativas e séries
    de gráficos.

  * Derive cores de texto de `--fwwebex-browse-text: var(--totvs-text, var(--bs-body-color, inherit))` aplicando explicitamente a cabeçalhos
    (`h1`–`h6`), `.modal-title`, `.card-header`, `.form-label` e abas inativas
    `.nav-link`, impedindo que o PO UI (`po-theme-default.min.css`) sobrescreva
    textos no tema escuro com cores fixas.

  * Nos gráficos (`WebExChart`), ofereça escolha de motor de renderização
    (`CHARTJS` via `WebExFeatureChart`, `APEXCHARTS` via
    `WebExFeatureApexChart` e `SVG` vetorial puro sem dependência de CDN), com
    *fallback* automático para `SVG` quando a CDN estiver inacessível, e alinhe
    tooltips, eixos e legendas ao `data-bs-theme`.

* Otimize o aproveitamento de tela no `TWebEngine` do Protheus:

  * Utilize containers fluidos (`WebExContainer ARGS .T.`) com padding compacto
    (`px-2 py-2`), espaçamento reduzido no `WebExLayer` (`g-2`) e suprima o
    `<caption>` duplicado do DataTables quando o card ou toolbar já exibir o
    título.

* Mantenha testes de contrato automatizados para todo runtime JavaScript
  embutido:

  * Toda adição ou correção de runtime JS em arquivos `.tlpp` deve contar com
    testes executáveis localmente via `node --test` (por exemplo
    `node --test src/fw.webex/contrib/fw.webex.totvs.features/tests/browse-runtime.test.mjs`).

  * Execute a suíte completa de testes Node.js e confirme ausência de warnings
    `W0004` antes de cada commit e pull request.
* Mantenha todos os fontes `.tlpp` e `.th` estritamente ASCII 7-bit (sem
  travessões UTF-8, aspas tipográficas ou acentos literais no código) para
  evitar corrupção CP1252/ANSI no AppServer do Protheus; use entidades HTML
  quando precisar exibir acentuação na interface Web.
* Roteie sempre os eventos JS do cliente pelo bridge compartilhado
  `window.FWWebEx.TWebChannel` (`onAdvplToJs` com `unsubscribe()` + `send()`);
  nunca sobrescreva `window.twebchannel.advplToJs` diretamente quando
  `FWWebEx.TWebChannel` estiver presente, evitando colisoes e timeouts entre
  multiplos componentes na mesma pagina.
* Nunca passe `forceReconnect: true` por padrão nos runtimes de componentes ao
  chamar `FWWebEx.TWebChannel.send()` ou `connect()`; isso substitui o
  `MessageChannel` ativo criado pelo preloader. Reserve `forceReconnect: true`
  apenas para recuperação explícita de canal obsoleto em diagnóstico.
* Mantenha as strings de eventos `#define FWWEBEX_*_EVT_*` em
  `include/fw.webex.browse.th`, `WebExBrowseDispatcher:Callback` e nos runtimes
  JS estritamente sincronizadas (nunca coloque `_EVT_` dentro da string
  literal); o `scripts/check-fwwebex.mjs` valida esse contrato automaticamente
  via checagens `[EVENT]` e `[DISPATCHER]`.
* Faça alterações cirúrgicas em vez de reescrever arquivos `.tlpp`/`.th` já
  validados do zero, revisando `diff -u` antes de empacotar ou commitar para
  garantir zero regressão nos módulos não afetados.
* Antes de cada commit, execute `node scripts/check-fwwebex.mjs` para validar
  zero `W0004`, ASCII 7-bit, zero `:RemoveClass(`, uso correto de
  `FWWebEx.TWebChannel`, sincronismo `.th` <-> Dispatcher <-> JS e as suítes
  `twebchannel-bridge.test.mjs` + `browse-runtime.test.mjs`.
* Prefira sempre `beginContent var cText ... endContent` (com `StrTran()` ou
  `WebExHelper():StrReplace()` para placeholders) em blocos de string
  multi-linha de JS, CSS, HTML ou SQL em vez de concatenação com `+ ;`; nunca
  utilize `\"` para escapar aspas duplas dentro de strings `"..."` em
  AdvPL/TL++ (o compilador não suporta escape por barra invertida em literais
  e gera erro `C2002`).
* Antes de implementar helpers manuais de serialização, escape, arrays,
  arquivos, URLs ou headers, verifique `src/fw.webex/core/tools/` (como
  `JSONObjectTools():ToJSObjectString()`, `WebExHelper()` e `WebFileTools()`)
  para reutilizar os utilitários já existentes no framework.
* Prefira sempre declarar funções públicas com `Function U_<nome>` e
  procedures públicas com `Procedure U_<nome>`; nunca utilize `user procedure`
  (o pré-processador do Protheus converte apenas `User Function => U_`, e
  `user procedure` falha na resolução gerando erro `C2051`).
* Nunca chame `FreeObj(@xRef)` em variáveis locais que apontam para um
  objeto/JSON compartilhado ou retornado (como retornos de `Eval()` ou
  propriedades copiadas para outro JSON), pois `FreeObj()` destrói a
  instância na memória e invalida todas as referências externas. Para
  desreferenciar o ponteiro local com segurança, use `xRef := Nil` (ou gere
  uma cópia independente com `JSONObjectClone():CloneJSON(jObject)` em
  `src/fw.webex/core/tools/fw.webex.jsonobject.clone.tlpp`). Da mesma forma,
  use `aSize(aTemp, 0)` em vez de `FWFreeArray(@aTemp)` ao limpar arrays
  temporários que guardam referências para sub-arrays pertencentes à classe.
