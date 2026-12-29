> **Language:** English | [Português (Brasil)](PHILOSOPHY.pt-BR.md)

# The Philosophy of FWWebEx
### Enterprise Web Architecture, Governance, and Continuous Engineering for TOTVS Protheus

- **Project:** [DNATechByNaldoDJ/fw.webex](https://github.com/DNATechByNaldoDJ/fw.webex)
- **Author:** Marinaldo de Jesus (Naldo DJ) — DNA Tech
- **Reference Release:** `fw.webex-v2026.12.29-22.5.1.8.14` (`FWWEBEX_VERSION = "2026.12.29-fase22.5"` | `FWWEBEX_TESTSUITE_VERSION = "1.8.14"`)
- **Date:** December 2026

---

## Executive Summary

**FWWebEx** is built on a pragmatic engineering thesis: **modernizing the TOTVS Protheus experience does not require rewriting the ERP outside Protheus, nor accepting fragile monolithic scripts inside it**. Between rigid legacy screens on one side and disconnected external web stacks on the other, FWWebEx establishes a disciplined middle ground — a hybrid architecture grounded in reusable Core components, strict TL++ MVC, offline-first operation, and automated quality engineering.

This document records the architectural pillars, engineering trade-offs, and long-term vision that guide the project.

---

## 1. The Modernization Dilemma in Protheus

Teams evolving mission-critical TOTVS Protheus environments repeatedly face a false dichotomy:

1. **The internal monolithic path:** packing screens, business rules, database access, inline HTML, and utilities into sprawling, tightly coupled AdvPL source files. While fast to prototype, this approach accumulates technical debt, resists automated testing, blurs boundaries, and turns every new tool into a hard-to-maintain silo.
2. **The external rewrite path:** moving user experience, BI views, operational workflows, and tools into external applications detached from the RPO. Although visually flexible, it introduces additional infrastructure layers, ongoing business-rule synchronization overhead, higher operational cost, and external service dependencies.

**FWWebEx** starts from the premise that Protheus itself — when structured with architectural discipline in **TL++**, asynchronous messaging over **`FWWebEx.TWebChannel`**, and a native Web UI — can host modern, responsive, auditable enterprise applications without giving up proximity to the ERP core.

---

## 2. Core Philosophical Pillars

Every evolution of the framework and its applications adheres to four non-negotiable pillars.

### 2.1 Core Component-First
No cross-cutting capability should remain trapped inside a single screen. Whenever an operational need recurs — building multi-criteria filters, picking columns or options, or persisting user preferences — it is elevated into the framework **Core** and consumed uniformly across all applications:

- **`WebExFilterBuilder`**: standardized, reusable query and filter builder.
- **`WebExOptionPicker`**: standardized modal picker with consistent header, search, and footer behavior.
- **`WebExStateStore`**: structured state and preference persistence (including the `PROFILE` driver supporting `SAVE_FILTERS`/`LOAD_FILTERS` and `SAVE_COLUMNS`/`LOAD_COLUMNS`).

The payoff goes beyond visual consistency: a single improvement or fix in the Core immediately upgrades the entire suite.

### 2.2 Strict MVC in TL++ (Format-Agnostic View)
Business logic and data models in TL++ remain unaware of presentation markup. The Controller orchestrates workflow and data contracts, while the **View** layer stays format-agnostic — able to render the same domain into **HTML**, **JSON**, **CSV**, or **XML** without duplicating business rules. The same foundation serves both rich SmartClient/Web interfaces and programmatic integrations or corporate exports.

### 2.3 Offline-First & Zero Fragile Lock-in
Enterprise ERP deployments frequently operate inside restricted networks, isolated intranets, or servers without unrestricted internet access. FWWebEx is engineered to run without relying on external CDNs or fragile third-party services:

- **RPO-embedded resources:** static assets, stylesheets, and essential scripts travel with the repository deployment lifecycle.
- **Self-contained outputs:** offline vector PDF generation and document outputs with zero remote renderer dependencies.
- **Controlled interoperability:** when high-performance native integration outside the AdvPL/TL++ runtime is required, the ecosystem adopts explicit, auditable bridges such as **[hb.bridge](https://github.com/naldodj/hb.bridge)**.

### 2.4 Governance by Default
Administrative and data-intensive ERP tools require built-in safeguards rather than afterthought controls:

- **`WebExPermissions`**: role-based access control (RBAC) integrated into sensitive operations.
- **`WebExSafeIO`**: active path-traversal protection and filesystem boundary enforcement.
- **JSONL Audit Trail & Assisted Rollback**: critical operations maintain structured JSONL audit logs and assisted rollback mechanisms, ensuring traceability for support, DBA, and compliance teams.

---

## 3. Hybrid Architecture (`TL++` + `FWWebEx.TWebChannel` + Native Web)

FWWebEx pairs the transactional rigor of the Protheus server with the expressiveness of the standard Web platform (HTML5, CSS3, and modular JavaScript), linked through a multiplexed asynchronous bridge.

```text
+-----------------------------------------------------------------------+
|  Native Web Experience Layer (SmartClient WebEngine / Browser)        |
|  HTML5 • CSS3 (Light / Dark / Sunset) • Modular JS • ERP Ergonomics   |
|  Shortcuts (Ctrl+K, cell navigation) • Core UI (Filter / Picker)      |
+----------------------------------^------------------------------------+
                                   |
                   FWWebEx.TWebChannel (Multiplexed Async
                         Bridge — JSON Messaging)
                                   |
+----------------------------------v------------------------------------+
|  Enterprise TL++ Layer (Protheus RPO)                                 |
|  Strict MVC (Model / Controller / View: HTML, JSON, CSV, XML)         |
|  Governance: WebExPermissions • WebExSafeIO • WebExStateStore • Audit |
+----------------------------------^------------------------------------+
                                   |
            Protheus Dictionaries / Tables • REST • hb.bridge
```

### Distinctive Engineering Decisions

- **Multiplexed Asynchronous Bridge (`FWWebEx.TWebChannel`):** replaces brittle synchronous coupling with explicit request/response contracts between the JavaScript runtime and TL++ controllers, keeping the interface responsive under heavy workloads.
- **100% 7-bit ASCII Source Code, 100% Accented Web UI:** all `.tlpp`, `.th`, and `src/resource/` files stay strictly **7-bit ASCII**, preventing codepage corruption across Windows/Linux environments and compiler configurations. Rich accented text in the Web UI is handled deterministically via `__Accentuation()`, `AsciiToWebAccentuation()`, and HTML entities.
- **Strict Compiler Hygiene:** enforced limits of **`<= 4096 bytes/line`** and **zero `W0003`/`W0004` warnings**, eliminating silent TL++/AdvPL compiler hazards.
- **ERP Keyboard Ergonomics:** daily ERP operators value speed without constant mouse switching. FWWebEx embeds command palettes (`Ctrl+K`), grid cell navigation, and calibrated themes (**Light**, **Dark**, and **Sunset**) designed for extended operational sessions.

---

## 4. From Thesis to Production: One Core, Multiple Applications

The strongest proof of a framework is not a conceptual diagram, but the breadth of production applications running on the same foundation. Built on the FWWebEx Core are **7 production enterprise applications**, alongside specialized ecosystem modules such as **[fw.webex.tax.studio](https://github.com/DNATechByNaldoDJ/fw.webex.tax.studio)**:

| Application | Functional Domain | Architectural Proof |
| :--- | :--- | :--- |
| **`WebExDBStudio`** | Database exploration, querying, and analysis | High-density grids, `WebExFilterBuilder`, `WebExOptionPicker` column selection, and persisted profiles |
| **`WebExDataStudio`** | Analytical visualization and data exploration | Transforming ERP datasets into responsive Web views with native theme support |
| **`WebExImportWizard`** | Guided enterprise data import | Multi-step validation workflow backed by `WebExSafeIO` governance and traceability |
| **`WebExFileConverter`** | Structured file format conversion | Format-agnostic View and pipeline (HTML, JSON, CSV, XML, and documents) |
| **`WebExLabelStudio`** | Operational label design and output | Layout precision and offline-first vector generation |
| **`WebExPictureLab`** | Visual image management inside the ERP | Fluid multimedia handling over `TWebChannel` with zero external dependencies |
| **`WebExRestGateway`** | REST service gateway and inspection | Standardized HTTP/JSON contract exposure and diagnostics over the same MVC core |

### `Games Arcade MVC`: The Runtime Stress-Test Proof

Alongside business tools, the repository includes **`Games Arcade MVC`** — featuring **Game 15**, **SapuReCa**, **Sudoku**, and **Pac-Man**. Beyond being a playful showcase, these games serve as a **runtime stress test**: they demand low-latency `TWebChannel` messaging, strict state management, continuous UI updates, and instant keyboard responsiveness. A framework that sustains interactive game loops cleanly under strict MVC handles demanding enterprise workflows with headroom to spare.

---

## 5. Engineering & Continuous Quality

In the Protheus ecosystem, automated UI and contract testing remains rare. FWWebEx treats automated verification as an inseparable part of the product, enforced continuously across multiple layers:

| Verification Layer | Scope & Tooling | Verified Metric (`v2026.12.29-22.5.1.8.14`) |
| :--- | :--- | :--- |
| **Node.js Contract Suite** | `twebchannel-bridge.test.mjs`, `browse-runtime.test.mjs`, `enterprise-runtime.test.mjs` | **219 / 219 PASS** (including **79 / 79** in `enterprise-runtime.test.mjs`) |
| **Headless Protheus + Python TestSuite** | `src/fw.webex/tests/fw.webex.testsuite/` (`U_FWWebExHtmlTestCli`) | **73 CLI test cases** executed |
| **HTML5 / DOM / Snapshot Validation** | Automated structural inspection of generated outputs | **53 validated HTMLs**, **0 accessibility (A11y) warnings** |
| **Static Engineering Gates** | `node scripts/check-fwwebex.mjs` + TL++ compilation | **100% 7-bit ASCII**, **`<= 4096 bytes/line`**, **0 `W0003`/`W0004` warnings** |

This verification net ensures that Core refactorings — from modal standardization and filter persistence to bridge optimizations — are contract-tested before reaching production environments.

---

## 6. Horizon & Roadmap

FWWebEx envisions TOTVS Protheus as an **open, extensible, and governable Web platform**. The published project roadmap translates that vision into focused, incremental milestones:

- **Controlled Runtime Compilation & Execution (`NX-037` — `WebExRpoCompiler`):** bringing controlled compilation and validation capabilities into the ecosystem under the same `WebExPermissions`, auditing, and safe I/O discipline established in the Core.
- **Enterprise Operations, Support & Diagnostics (P3 / Future):**
  - **`NX-038` (`WebExErrorInspector`):** structured inspection of environment error logs and incidents.
  - **`NX-039` (`WebExThreadMonitor`):** real-time observability of active threads and processes on the Protheus server.
  - **`NX-040` (`WebExDBStudio` Dev/DBA Plus):** advanced capabilities tailored for developer and DBA workflows.
  - **`NX-041` (`WebExOptionPicker` Reordering):** interactive column and option reordering directly inside the Core picker component.

Every new module follows the same golden rule that started the project: **if a capability elevates the entire suite, it belongs in the Core; if it touches ERP data or infrastructure, it ships with governance, contract tests, and offline-first resilience by default.**

---

*Maintained as an official document of the [DNATechByNaldoDJ/fw.webex](https://github.com/DNATechByNaldoDJ/fw.webex) repository.*
