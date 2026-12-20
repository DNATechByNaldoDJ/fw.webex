# FWWebEx conventions

[Português](AGENTS.pt-BR.md)

- Use a dedicated feature or WIP branch (for example `feat/<module>-<topic>` or
  `codex/wip-<package>-<topic>`) for incremental work. Commit coherent progress
  on the working branch; update the protected `main` branch only after RPO
  compilation and validation pass. After merging and verifying inclusion in
  `main`, delete temporary local and remote working branches.
- Use four spaces per indentation level in project-owned sources. Preserve
  upstream formatting, copyright and license notices (`Public Domain` / `MIT`)
  in third-party assets and libraries.
- Treat `tmp/` as entirely disposable scratch. Commands and tests must not
  depend on previous `tmp/` runs. Compile `.tlpp` files from their maintained
  source paths under `src/`; never leave duplicate `.tlpp` copies in `tmp/`,
  as duplicates confuse TOTVS VS Code source resolution.
- Preserve conventional repository document names (`README.md`, `LICENSE`,
  `AGENTS.md`, `AGENTS.pt-BR.md`, `ChangeLog.txt`). Pair English documentation
  with Portuguese `.pt-BR.md` files. Write documentation in an impersonal style
  focused on decisions, results and evidence, clearly distinguishing local
  automated checks (`node --test`) from manual Protheus RPO compilation and
  AppServer/`TWebEngine` validation.
- Design every UI and infrastructure component for broad reuse across the
  entire FWWebEx ecosystem: keep components generic, decoupled and
  self-contained whenever possible rather than tying them to a single screen,
  example or contrib module. Extract reusable primitives (such as `WebExTabs`
  and `WebExModal`) into `src/fw.webex/core/component/` with their own
  theme-safe styles so both core and contrib modules (such as
  `WebExBrowseLegend` and `WebExFormView`) compose them without duplicating
  markup or CSS.
- Follow the repository file and module naming conventions:
  - Core components live under `src/fw.webex/core/`, extensions under
    `src/fw.webex/contrib/<module>/`, headers under `include/`, and runnable
    examples under `src/fw.webex/tests/fw.webex.examples/<NNN>/`.
  - Files are lowercase words separated by dots (`WebExBrowse` lives in
    `fw.webex.totvs.feature.browse.tlpp`, `WebExFormView` in `fw.webex.totvs.feature.form.view.tlpp`,
    `WebExChart` in `fw.webex.totvs.feature.chart.tlpp`).
  - Namespaces (`FWWebEx`, `FWWebEx.Tools`), classes, methods, functions and
    procedures use PascalCase. Published example entry points follow
    `user function FWWebExExample_<NNN>()`.
- Use `#include "fw.webex.th"` as the default core header and
  `#include "fw.webex.browse.th"` for browse, MVC form and chart modules.
  Add extra headers (`totvs.ch`, `tlpp-core.th`, etc.) only for declarations or
  macros actually used in the source file.
- Enforce strict TL++ typing and `local` declarations:
  - Always declare every `for` loop index variable and every temporary variable
    explicitly as typed `local` at the top of the method or function (for
    example `local nI as numeric`, `local nG as numeric`) to prevent compiler
    warning `W0004 For variable is not Local`.
  - Group variable declarations by data type and order groups alphabetically by
    type prefix (`a`, `b`, `c`, `d`, `j`, `l`, `n`, `o`, `x`). Preserve
    initialization dependencies; assign dependent values after declarations.
  - Type codeblocks consistently across TL++ and `paramtype`:
    - Always declare codeblock parameters, properties and locals with `as codeblock`
      (never `as block`, which causes `Invalid Type BLOCK` in TL++).
    - `include/fw.webex.th` automatically loads `include/fw.webex.parmtype.th`
      right after `parmtype.ch`, providing `#xcommand PARAMTYPE ... AS CODEBLOCK`
      -> `AS BLOCK` (`ValType == "B"`) without interfering with `local` or method
      signatures. Any source using `paramtype ... as codeblock` must include
      `fw.webex.th` (or `fw.webex.parmtype.th`); standalone sources without it
      must use `as block` inside `paramtype`.
  - Use `WebExSafeIO` (`src/fw.webex/core/tools/fw.webex.safe.io.tlpp`) for
    server-side file and directory I/O (`Directory`, `aDir`, `File`, `MemoRead`,
    `MemoWrite`, `FOpen`, `FCreate`, `FErase`, `FRename`, `MakeDir`, `CopyFile`,
    `CpyS2T`, `CpyT2S`); core routines accessing protected folders
    (`\fwwebex\security`, `\fwwebex\audit`, `\fwwebex\state`, `\profile`)
    must elevate temporarily via `WebExSafeIO():RunElevated(bAction, cScope, cReason)`
    with guaranteed `try/finally` restoration.
  - Declare exact return types on all methods (`as character` for methods that
    return string IDs such as `AddButton`, `AddFilter` or `AddRowAction`; never
    declare `as object` when returning a character ID).
  - Resolve constants and loop-invariant expressions before loops. Keep
    alias-scoped negation inside the expression: `(cAlias)->(!Eof())`.
- Follow validated TL++ runtime and object-orientation safeguards:
  - Never call `tlpp.ToStr()` directly on `JSONObject` properties in filters,
    seeks or comparisons; validate and convert safely with
    `if(ValType(xVal) == "C", xVal, cValToChar(xVal))` and
    `AllTrim(cValToChar(...))`.
  - Avoid inline state-mutating assignments inside `if(...)` expressions in
    codeblocks; extract side-effect actions into dedicated `static function`
    helpers.
  - Never call multi-level `_Super:_Super:RenderHTML()`; expose a protected
    helper method (such as `__RenderControlHTML()`) on the base class instead.
  - Never place raw HTML containing double quotes (such as `type="checkbox"`)
    inside `jDataTableOptions` string properties (`ToJSObjectString` does not
    escape internal double quotes); inject interactive DOM nodes in JS
    `bindEvents()` or pass structured JSON via `<script type="application/json">`.
- Enforce strict memory management and error diagnostics:
  - Release owned temporary arrays with `FWFreeArray(@aArr)` and objects with
    `FreeObj(@oObj)` on every exit path. End example routines with
    `WEBEXOBJECT CLEAN`, `fErase(cFile)` and
    `WebFileTools():ObliterateFWWebExTmpFiles(.T.)`.
  - Never call `FWFreeArray()` on a temporary grouping or index array that
    holds references to sub-arrays owned by class properties (such as
    `::aLegends`), because `FWFreeArray` recursively zeroes nested sub-arrays;
    use shallow `aSize(aTemp, 0)` instead.
  - In every TL++ `try ... catch oError` block, display only the clean
    `oError:Description` to the user (`MsgStop` or JSON `error`), log the full
    error context (`Description`, `ErrorStack` with source/line and `ErrorEnv`)
    to the Protheus AppServer console via `ConOut()` (for example
    `WebExBrowseDispatcher():LogError(ProcName(0), oError)`), and release the
    object with `if (ValType(oError) == "O"); FreeObj(@oError); endif`.
- Prefer `TWebEngine` + `TWebChannel` (`JSToAdvPL` / `AdvPLToJS`) with
  UUID-correlated JSON payloads over mandatory REST infrastructure. Always
  save and restore `oChannel:bJSToAdvPL` when binding a dispatcher. Render and
  display pages in examples using `WebFileTools():HTMLFromControl(oPage,
  oPage:GetFWWebExTmpPath(), @cFile, @cHTML, .T.)` followed by
  `FWExampleTools():HtmlFileShow(cHTML, cTitle, cFile, oChannel,
  oChannel:bJSToAdvPL)`.
- Guarantee full multi-theme compatibility (**Dark**, **Light** and **SUNSET**)
  with zero hardcoded text or accent colors:
  - Derive accents from CSS custom properties:
    `--fwwebex-browse-accent: var(--totvs-red, var(--bs-primary, #0d6efd))`
    and `color-mix()` for selected rows, checkboxes, active tabs and chart
    series.
  - Derive text from `--fwwebex-browse-text: var(--totvs-text,
    var(--bs-body-color, inherit))` and explicitly apply it to headings
    (`h1`–`h6`), `.modal-title`, `.card-header`, `.form-label` and inactive
    `.nav-link` tabs so PO UI (`po-theme-default.min.css`) never overrides
    Dark-mode text with dark hardcoded colors.
  - For charts (`WebExChart`), support selectable rendering engines
    (`CHARTJS` via `WebExFeatureChart`, `APEXCHARTS` via
    `WebExFeatureApexChart` and pure vector `SVG` with zero CDN dependency),
    automatically falling back to `SVG` when an external CDN is unavailable,
    and align tooltips/axes/legends to `data-bs-theme`.
- Optimize layouts for the Protheus `TWebEngine` viewport:
  - Use fluid containers (`WebExContainer ARGS .T.`) with compact padding
    (`px-2 py-2`), compact `WebExLayer` gutters (`g-2`), and suppress duplicate
    DataTable `<caption>` headers when a card or toolbar already renders the
    title.
- Maintain automated contract tests for all embedded JavaScript runtimes:
  - Every JS runtime addition or fix in `.tlpp` must include contract tests
    runnable locally via `node --test` (for example
    `node --test src/fw.webex/contrib/fw.webex.totvs.features/tests/browse-runtime.test.mjs`).
  - Run the full Node.js test suite and verify zero `W0004` undeclared loop
    variables before every commit and pull request.

- Keep all `.tlpp` and `.th` source files strictly 7-bit ASCII (no
  UTF-8 dashes, curly quotes or accented literals in source code) to prevent
  CP1252/ANSI mojibake in the Protheus AppServer; use HTML entities when
  accented web text is required.
- Always route client-side JS events through the shared `window.FWWebEx.TWebChannel`
  bridge (`onAdvplToJs` with `unsubscribe()` + `send()`); never overwrite
  `window.twebchannel.advplToJs` directly when `FWWebEx.TWebChannel` is present,
  so multiple components on the same page never collide or time out.
- Never pass `forceReconnect: true` by default in component runtimes when calling
  `FWWebEx.TWebChannel.send()` or `connect()`; it replaces the preloader's active
  `MessageChannel` transport. Reserve `forceReconnect: true` strictly for explicit
  stale-channel recovery diagnostics.
- Keep `#define FWWEBEX_*_EVT_*` event strings in `include/fw.webex.browse.th`,
  `WebExBrowseDispatcher:Callback`, and client JS runtimes strictly synchronized
  (never include `_EVT_` inside the string literal); `scripts/check-fwwebex.mjs`
  enforces this contract automatically via `[EVENT]` and `[DISPATCHER]` checks.
- Apply surgical edits rather than rewriting existing validated `.tlpp`/`.th`
  files from scratch, and review `diff -u` before packaging or committing so
  unchanged modules stay untouched.
- Run `node scripts/check-fwwebex.mjs` before every commit; it validates zero
  `W0004`, 7-bit ASCII, zero `:RemoveClass(`, `FWWebEx.TWebChannel` bridge usage,
  `.th` <-> Dispatcher <-> JS event alignment, and runs both
  `twebchannel-bridge.test.mjs` and `browse-runtime.test.mjs`.
- Always prefer `beginContent var cText ... endContent` (with `StrTran()` or
  `WebExHelper():StrReplace()` for placeholders) for multi-line JS, CSS, HTML,
  or SQL string blocks instead of `+ ;` string concatenation; never use `\"`
  to escape double quotes inside AdvPL/TL++ `"..."` string literals (AdvPL/TL++
  does not support backslash escapes inside quoted strings and will fail with
  `C2002`).
- Before implementing custom serialization, escaping, array, file, URL, or
  header helpers, check `src/fw.webex/core/tools/` (such as
  `JSONObjectTools():ToJSObjectString()`, `WebExHelper()`, and
  `WebFileTools()`) to reuse existing framework utilities.
- Always declare public user functions as `Function U_<name>` and public
  procedures as `Procedure U_<name>`; never use `user procedure` (the
  Protheus preprocessor only translates `User Function` into `U_`, whereas
  `user procedure` fails to resolve and causes `C2051`).
- Never call `FreeObj(@xRef)` on a local variable that holds a shared or
  returned object/JSON reference (for example, `Eval()` results or nested
  properties copied into another JSON object), because `FreeObj()` destroys
  the underlying instance in memory along with all external references to it.
  To dereference a local pointer without destroying the target object, assign
  `xRef := Nil` (or clone independently via `JSONObjectClone():CloneJSON(jObject)`
  from `src/fw.webex/core/tools/fw.webex.jsonobject.clone.tlpp`). Likewise,
  use shallow `aSize(aTemp, 0)` instead of `FWFreeArray(@aTemp)` when clearing
  temporary arrays holding references to owned sub-arrays.
