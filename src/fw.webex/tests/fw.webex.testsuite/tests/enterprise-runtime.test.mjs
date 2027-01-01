import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import vm from "node:vm";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "../../../../..");

async function readDBStudioMvcBundle() {
    const parts = await Promise.all([
        readFile(resolve(repoRoot, "src/fw.webex/core/component/fw.webex.db.studio.tlpp"), "utf8"),
        readFile(resolve(repoRoot, "src/fw.webex/mvc/dbstudio/model/fw.webex.db.studio.model.tlpp"), "utf8"),
        readFile(resolve(repoRoot, "src/fw.webex/mvc/dbstudio/controller/fw.webex.db.studio.controller.tlpp"), "utf8"),
        readFile(resolve(repoRoot, "src/fw.webex/mvc/dbstudio/view/fw.webex.db.studio.view.tlpp"), "utf8"),
        readFile(resolve(repoRoot, "include/fw.webex.db.studio.th"), "utf8")
    ]);
    return parts.join("\n");
}

async function readFileConverterMvcBundle() {
    const parts = await Promise.all([
        readFile(resolve(repoRoot, "src/fw.webex/core/component/fw.webex.file.converter.tlpp"), "utf8"),
        readFile(resolve(repoRoot, "src/fw.webex/mvc/fileconverter/model/fw.webex.file.converter.model.tlpp"), "utf8"),
        readFile(resolve(repoRoot, "src/fw.webex/mvc/fileconverter/controller/fw.webex.file.converter.controller.tlpp"), "utf8"),
        readFile(resolve(repoRoot, "src/fw.webex/mvc/fileconverter/view/fw.webex.file.converter.view.tlpp"), "utf8")
    ]);
    return parts.join("\n");
}

function unrefSetTimeout(fn, ms, ...args) {
    const t = setTimeout(fn, ms, ...args);
    if (Number(ms) >= 1000 && t && typeof t.unref === "function") t.unref();
    return t;
}

async function readDataStudioMvcBundle() {
    const parts = await Promise.all([
        readFile(resolve(repoRoot, "src/fw.webex/core/component/fw.webex.data.studio.tlpp"), "utf8"),
        readFile(resolve(repoRoot, "src/fw.webex/mvc/datastudio/model/fw.webex.data.studio.model.tlpp"), "utf8"),
        readFile(resolve(repoRoot, "src/fw.webex/mvc/datastudio/controller/fw.webex.data.studio.controller.tlpp"), "utf8"),
        readFile(resolve(repoRoot, "src/fw.webex/mvc/datastudio/view/fw.webex.data.studio.view.tlpp"), "utf8")
    ]);
    return parts.join("\n");
}

const groupGridTlpp = await readFile(resolve(repoRoot, "src/fw.webex/core/component/fw.webex.group.grid.tlpp"), "utf8");
const groupGridJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.group.grid.js"), "utf8");
const groupGridCSS = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.group.grid.css"), "utf8");
const reportTlpp = await readFile(resolve(repoRoot, "src/fw.webex/core/component/fw.webex.report.tlpp"), "utf8");
const reportJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.report.js"), "utf8");
const reportCSS = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.report.css"), "utf8");
const dashboardTlpp = await readFile(resolve(repoRoot, "src/fw.webex/core/component/fw.webex.dashboard.tlpp"), "utf8");
const dashboardJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.dashboard.js"), "utf8");
const dashboardCSS = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.dashboard.css"), "utf8");
const modalTlpp = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.modal.css"), "utf8");
const pageTlpp = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.page.theme.css"), "utf8");
const browseFilterTlpp = await readFile(resolve(repoRoot, "src/fw.webex/contrib/fw.webex.totvs.features/fw.webex.totvs.feature.browse.filter.tlpp"), "utf8");
const example071Tlpp = await readFile(resolve(repoRoot, "src/fw.webex/tests/fw.webex.examples/071/fw.webex.example.071.tlpp"), "utf8");

function extractBeginContentVar(source, varName) {
    const re = new RegExp(`beginContent\\s+var\\s+${varName}\\b([\\s\\S]*?)endContent`, "i");
    const m = source.match(re);
    assert.ok(m, `Bloco beginContent var ${varName} nao encontrado`);
    return m[1].trim();
}


function createMockElement(id = "", tagName = "div") {
    const attrs = new Map();
    const listeners = new Map();
    const classes = new Set();
    const el = {
        id,
        tagName: tagName.toUpperCase(),
        innerHTML: "",
        textContent: "",
        value: "",
        disabled: false,
        checked: false,
        style: {},
        dataset: {},
        children: [],
        parentNode: null,
        classList: {
            add: (...c) => c.forEach((x) => classes.add(x)),
            remove: (...c) => c.forEach((x) => classes.delete(x)),
            toggle: (c, force) => {
                if (force === true) { classes.add(c); return true; }
                if (force === false) { classes.delete(c); return false; }
                if (classes.has(c)) { classes.delete(c); return false; }
                classes.add(c); return true;
            },
            contains: (c) => classes.has(c)
        },
        setAttribute(k, v) { attrs.set(k, String(v)); },
        getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
        hasAttribute(k) { return attrs.has(k); },
        removeAttribute(k) { attrs.delete(k); },
        addEventListener(ev, fn) {
            if (!listeners.has(ev)) listeners.set(ev, []);
            listeners.get(ev).push(fn);
        },
        dispatchEvent(ev) {
            const list = listeners.get(ev.type) || [];
            for (const fn of list) fn(ev);
        },
        appendChild(child) {
            child.parentNode = el;
            el.children.push(child);
            return child;
        },
        remove() {
            if (el.parentNode) {
                el.parentNode.children = el.parentNode.children.filter((c) => c !== el);
            }
        },
        querySelector() { return null; },
        querySelectorAll() { return []; },
        closest() { return null; },
        focus() {},
        click() {}
    };
    return el;
}

function createEnterpriseSandbox(handler) {
    const elements = new Map();
    const storage = new Map();
    const sent = [];
    const channelListeners = new Set();

    const body = createMockElement("__body__", "body");
    const head = createMockElement("__head__", "head");

    const registerEl = (id, tag = "div") => {
        const el = createMockElement(id, tag);
        elements.set(id, el);
        return el;
    };

    const documentObj = {
        body,
        head,
        documentElement: createMockElement("__html__", "html"),
        getElementById(id) {
            return elements.get(id) || null;
        },
        createElement(tag) {
            return createMockElement("", tag);
        },
        querySelector() { return null; },
        querySelectorAll() { return []; },
        addEventListener() {}
    };

    const localStorageObj = {
        getItem: (k) => (storage.has(k) ? storage.get(k) : null),
        setItem: (k, v) => storage.set(k, String(v)),
        removeItem: (k) => storage.delete(k),
        clear: () => storage.clear()
    };

    const bridge = {
        onAdvplToJs(fn) {
            channelListeners.add(fn);
            return () => channelListeners.delete(fn);
        },
        send(type, content) {
            sent.push({ type, content });
            const parsed = JSON.parse(content);
            if (typeof handler === "function") {
                queueMicrotask(() => {
                    const reply = handler(type, parsed);
                    if (reply) {
                        for (const fn of [...channelListeners]) {
                            fn(reply.type, JSON.stringify(reply.payload));
                        }
                    }
                });
            }
            return Promise.resolve();
        }
    };

    const windowObj = {
        FWWebEx: { TWebChannel: bridge },
        document: documentObj,
        localStorage: localStorageObj,
        navigator: { userAgent: "node-test" },
        location: { href: "http://localhost/" },
        URL: { createObjectURL: () => "blob:mock", revokeObjectURL: () => {} },
        Blob: class MockBlob {
            constructor(parts, opts) { this.parts = parts; this.type = opts?.type || ""; }
        },
        addEventListener() {},
        matchMedia: () => ({ matches: false, addEventListener() {} })
    };

    const sandbox = {
        window: windowObj,
        globalThis: windowObj,
        document: documentObj,
        localStorage: localStorageObj,
        navigator: windowObj.navigator,
        Blob: windowObj.Blob,
        URL: windowObj.URL,
        TextEncoder,
        TextDecoder,
        Uint8Array,
        DataView,
        ArrayBuffer,
        setTimeout: unrefSetTimeout,
        clearTimeout,
        setInterval: () => 0,
        clearInterval: () => {},
        requestAnimationFrame: (fn) => setTimeout(fn, 0),
        Promise,
        Date,
        Math,
        Map,
        Set,
        Object,
        Array,
        String,
        Number,
        Boolean,
        RegExp,
        Error,
        JSON,
        encodeURIComponent,
        decodeURIComponent,
        isNaN,
        isFinite,
        parseFloat,
        parseInt,
        console
    };

    vm.runInNewContext(reportJS, sandbox);
    vm.runInNewContext(groupGridJS, sandbox);
    vm.runInNewContext(dashboardJS, sandbox);

    return {
        GroupGrid: windowObj.FWWebEx.GroupGrid,
        Report: windowObj.FWWebEx.Report,
        Dashboard: windowObj.FWWebEx.Dashboard,
        documentObj,
        registerEl,
        elements,
        storage,
        sent
    };
}

function registerGroupGridDom(registerEl, id) {
    const suffixes = [
        "", "_host", "_chips", "_body", "_meta", "_feedback", "_pager", "_search",
        "_levels", "_qfilters", "_bulkbar", "_presets_menu", "_cols_menu",
        "_summary_only", "_pagesize", "_reset"
    ];
    for (const s of suffixes) {
        registerEl(id + s, s === "_body" ? "tbody" : "div");
    }
}

const sampleCols = [
    { field: "DEPTO", label: "Departamento", type: "C", align: "left", mask: "", agg: "" },
    { field: "CARGO", label: "Cargo", type: "C", align: "left", mask: "", agg: "" },
    { field: "NOME", label: "Colaborador", type: "C", align: "left", mask: "", agg: "" },
    { field: "SALARIO", label: "Sal&aacute;rio", type: "N", align: "right", mask: "R$", agg: "SUM" },
    { field: "HORAS", label: "Horas", type: "N", align: "right", mask: "", agg: "AVG" }
];

const sampleRows = [
    { DEPTO: "Engenharia", CARGO: "Senior", NOME: "Ana", SALARIO: 12000.5, HORAS: 160 },
    { DEPTO: "Engenharia", CARGO: "Senior", NOME: "Bruno", SALARIO: 10000.0, HORAS: 180 },
    { DEPTO: "Engenharia", CARGO: "Pleno", NOME: "Carla", SALARIO: 7500.25, HORAS: 170 },
    { DEPTO: "Comercial", CARGO: "Pleno", NOME: "Diego", SALARIO: 6000.0, HORAS: 150 }
];

// ============================================================================
// 1. WebExGroupGrid Runtime Tests
// ============================================================================

test("GroupGrid.aggregateRows calcula SUM, AVG, MIN, MAX e COUNT corretamente", () => {
    const { GroupGrid } = createEnterpriseSandbox();
    const col = sampleCols[3]; // SALARIO
    assert.equal(GroupGrid.aggregateRows(sampleRows, col, "SUM"), 35500.75);
    assert.equal(GroupGrid.aggregateRows(sampleRows, col, "AVG"), 35500.75 / 4);
    assert.equal(GroupGrid.aggregateRows(sampleRows, col, "MIN"), 6000);
    assert.equal(GroupGrid.aggregateRows(sampleRows, col, "MAX"), 12000.5);
    assert.equal(GroupGrid.aggregateRows(sampleRows, col, "COUNT"), 4);
});

test("GroupGrid.buildGroupTree agrupa em 2 niveis e calcula subtotais por no", () => {
    const { GroupGrid } = createEnterpriseSandbox();
    const tree = GroupGrid.buildGroupTree(sampleRows, ["DEPTO", "CARGO"], sampleCols, 0, "", null, {});
    assert.equal(tree.isLeafList, false);
    assert.equal(tree.nodes.length, 2);
    const eng = tree.nodes.find((n) => n.label === "Engenharia");
    assert.ok(eng, "Grupo Engenharia deve existir");
    assert.equal(eng.count, 3);
    assert.equal(eng.aggs.SALARIO, 29500.75);
    assert.equal(eng.children.isLeafList, false);
    assert.equal(eng.children.nodes.length, 2);
    const senior = eng.children.nodes.find((n) => n.label === "Senior");
    assert.ok(senior, "Subgrupo Senior deve existir");
    assert.equal(senior.count, 2);
    assert.equal(senior.aggs.SALARIO, 22000.5);
});

test("GroupGrid.filterRows aplica busca global e filtro por coluna combinados", () => {
    const { GroupGrid } = createEnterpriseSandbox();
    const byGlobal = GroupGrid.filterRows(sampleRows, sampleCols, "engenharia", {});
    assert.equal(byGlobal.length, 3);
    const byCol = GroupGrid.filterRows(sampleRows, sampleCols, "", { DEPTO: "Engenharia", CARGO: "Pleno" });
    assert.equal(byCol.length, 1);
    assert.equal(byCol[0].NOME, "Carla");
});

test("GroupGrid.formatValue e decodeEntities formatam moeda PT-BR e entidades HTML", () => {
    const { GroupGrid } = createEnterpriseSandbox();
    const formatted = GroupGrid.formatValue(1250.5, sampleCols[3]);
    assert.match(formatted, /R\$\s*1\.250,50/);
    assert.equal(GroupGrid.decodeEntities("Sal&aacute;rio &amp; A&ccedil;&atilde;o"), "Salário & Ação");
});

test("GroupGrid.mount e idempotente e suporta selecao em cascata (grupo + linha + todos)", () => {
    const { GroupGrid, registerEl, elements } = createEnterpriseSandbox();
    const id = "gg_test_sel";
    registerGroupGridDom(registerEl, id);

    const cfg = {
        id,
        title: "Folha Analitica",
        subtitle: "Teste E2E",
        columns: sampleCols,
        groupLevels: ["DEPTO", "CARGO"],
        groupOptions: [{ field: "DEPTO", label: "Departamento" }, { field: "CARGO", label: "Cargo" }],
        presets: [{ label: "Depto > Cargo", levels: ["DEPTO", "CARGO"] }],
        data: sampleRows.map((r) => ({ ...r })),
        selectable: true,
        persistState: true,
        pageSize: 2,
        expandedDepth: 2
    };

    GroupGrid.mount(cfg);
    // Mount 2a vez no mesmo ID e idempotente (ignora duplicata)
    GroupGrid.mount(cfg);

    assert.equal(GroupGrid.getSelectedRows(id).length, 0);
    GroupGrid.toggleSelectAll(id);
    assert.equal(GroupGrid.getSelectedRows(id).length, 4);
    GroupGrid.toggleSelectAll(id);
    assert.equal(GroupGrid.getSelectedRows(id).length, 0);

    // Seleciona apenas o grupo Engenharia (3 colaboradores)
    GroupGrid.toggleSelectGroup(id, "0:Engenharia");
    assert.equal(GroupGrid.getSelectedRows(id).length, 3);

    // Desmarca 1 linha especifica (uid 0 = Ana) -> sobram 2
    GroupGrid.toggleSelectRow(id, 0);
    assert.equal(GroupGrid.getSelectedRows(id).length, 2);

    // Verifica que Total Geral global aparece no HTML renderizado mesmo com pageSize=2
    const hostHtml = elements.get(id + "_host").innerHTML;
    assert.match(hostHtml, /35\.500,75/);
});

test("GroupGrid.setColumnAgg, setSummaryOnly, setLevels, saveState e resetLayout funcionam em cadeia", () => {
    const { GroupGrid, registerEl, storage } = createEnterpriseSandbox();
    const id = "gg_test_state";
    registerGroupGridDom(registerEl, id);

    GroupGrid.mount({
        id,
        title: "Estado",
        columns: sampleCols,
        groupLevels: ["DEPTO"],
        groupOptions: [{ field: "DEPTO", label: "Departamento" }, { field: "CARGO", label: "Cargo" }],
        data: sampleRows.map((r) => ({ ...r })),
        persistState: true,
        pageSize: 10,
        expandedDepth: 1
    });

    GroupGrid.setColumnAgg(id, "SALARIO", "AVG");
    GroupGrid.setSummaryOnly(id, true);
    GroupGrid.setLevels(id, ["CARGO", "DEPTO"]);
    GroupGrid.saveState(id);
    assert.ok(storage.size > 0, "Estado deve ser persistido no localStorage");

    const md = GroupGrid.buildMarkdown(id);
    assert.match(md, /\|/);
    const csv = GroupGrid.buildCsv(id);
    assert.match(csv, /;/);

    const rptCfg = GroupGrid.buildReportConfig(id);
    assert.equal(rptCfg.sections.length, 1);
    assert.ok(rptCfg.sections[0].rows.length > 0);

    GroupGrid.resetLayout(id);
});

test("GroupGrid.sendAction despacha FWWEBEX_GROUPGRID_ACTION via FWWebEx.TWebChannel", async () => {
    const { GroupGrid, registerEl, sent } = createEnterpriseSandbox((type, req) => {
        assert.equal(type, "FWWEBEX_GROUPGRID_ACTION");
        assert.equal(req.actionId, "BULK_APPROVE");
        return {
            type: "FWWEBEX_GROUPGRID_ACTION_RESULT",
            payload: { id: req.id, ok: true, message: "Lote aprovado" }
        };
    });
    const id = "gg_test_act";
    registerGroupGridDom(registerEl, id);
    GroupGrid.mount({ id, title: "Acoes", columns: sampleCols, groupLevels: ["DEPTO"], data: sampleRows.map((r) => ({ ...r })) });

    const res = await GroupGrid.sendAction(id, "BULK_APPROVE", { scope: "bulk", count: 2 });
    assert.equal(res.ok, true);
    assert.equal(res.message, "Lote aprovado");
    assert.equal(sent.length, 1);
});

// ============================================================================
// 2. WebExReport Runtime Tests
// ============================================================================

test("Report.filterSectionRows filtra registros sem diferenciar maiusculas/minusculas", () => {
    const { Report } = createEnterpriseSandbox();
    const rows = [
        ["001", "Notebook Pro", "5.200,00"],
        ["002", "Mouse Sem Fio", "150,00"]
    ];
    const filtered = Report.filterSectionRows(rows, "notebook");
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0][0], "001");
});

test("Report.buildReportMarkup, buildMarkdown, buildXlsxBytes e buildPrintDocumentHtml geram saidas validas offline", () => {
    const { Report, registerEl } = createEnterpriseSandbox();
    const id = "rpt_test_01";
    for (const s of ["", "_paper", "_search", "_feedback"]) registerEl(id + s);

    const cfg = {
        id,
        title: "Relatorio de Vendas",
        subtitle: "Periodo 12/2026",
        company: "Empresa 99",
        branch: "Filial 01",
        reportCode: "RPT001",
        reportFileName: "FWWebEx_Vendas",
        user: "naldodj",
        orientation: "landscape",
        fontFamily: "system",
        fontSize: "10pt",
        summary: [{ label: "Total Geral", value: "R$ 5.350,00", color: "primary" }],
        sections: [
            {
                id: "sec1",
                title: "Itens",
                columns: [
                    { field: "COD", title: "Codigo", align: "left" },
                    { field: "DESC", title: "Descricao", align: "left" },
                    { field: "VAL", title: "Valor", align: "right" }
                ],
                rows: [
                    ["001", "Notebook Pro", "5.200,00"],
                    ["002", "Mouse Sem Fio", "150,00"]
                ],
                totals: ["Total", "", "5.350,00"]
            }
        ]
    };

    Report.mount(cfg);

    const markup = Report.buildReportMarkup(cfg, "");
    assert.match(markup, /Relatorio de Vendas/);
    assert.match(markup, /Notebook Pro/);
    assert.match(markup, /5\.350,00/);

    const md = Report.buildMarkdown(id);
    assert.match(md, /# Relatorio de Vendas/);
    assert.match(md, /\| Codigo \| Descricao \| Valor \|/);

    const xlsxBytes = Report.buildXlsxBytes(id);
    assert.ok(xlsxBytes instanceof Uint8Array, "XLSX deve retornar Uint8Array");
    assert.ok(xlsxBytes.length > 500, "XLSX deve ter conteudo ZIP valido");
    // Assinatura ZIP: PK\x03\x04
    assert.equal(xlsxBytes[0], 0x50);
    assert.equal(xlsxBytes[1], 0x4b);
    assert.equal(xlsxBytes[2], 0x03);
    assert.equal(xlsxBytes[3], 0x04);

    const printHtml = Report.buildPrintDocumentHtml(cfg, markup);
    assert.match(printHtml, /<!DOCTYPE html>/i);
    assert.match(printHtml, /landscape/i);
    assert.equal(Report.shouldUseVectorPdf(cfg), true);
});

// ============================================================================
// 3. UX & Regression Guardrail Contracts (Modal Close X + Decimal PT-BR)
// ============================================================================

test("Contratos UX: botao fechar (X) uniforme 0.65rem presente em Modal, Page, Report e GroupGrid", () => {
    assert.match(modalTlpp, /0\.65rem/, "WebExModal deve manter tamanho uniforme 0.65rem no botao fechar");
    assert.match(pageTlpp, /0\.65rem/, "WebExPage deve manter tamanho uniforme 0.65rem no botao fechar");
    assert.match(reportCSS, /0\.65rem/, "WebExReport CSS deve manter tamanho uniforme 0.65rem no botao fechar");
    assert.match(groupGridCSS, /0\.65rem/, "WebExGroupGrid CSS deve manter tamanho uniforme 0.65rem no botao fechar");
});

test("Contrato numerico PT-BR: Example 071 e BrowseFilter preservam decimais com ponto ou virgula sem converter 1,50 em 15", () => {
    assert.match(example071Tlpp, /At\(",",cNum\)\s*>\s*0/, "B71ToNum deve checar virgula antes de remover ponto de milhar");
    assert.match(browseFilterTlpp, /At\(",",cRowVal\)\s*>\s*0/, "WebExBrowseFilter deve checar virgula antes de remover ponto de milhar");
    assert.match(browseFilterTlpp, /At\(",",cTarget\)\s*>\s*0/, "WebExBrowseFilter deve checar virgula no valor alvo antes de remover ponto");
});

// ============================================================================
// 4. WebExDashboard Runtime Tests (Fase 16 - BI + Cross-Filtering + Builder)
// ============================================================================

function registerDashboardDom(registerEl, id) {
    for (const s of ["", "_meta", "_feedback", "_filters", "_activebar", "_grid", "_widgets_menu", "_presets_menu", "_search"]) {
        registerEl(id + s);
    }
}

const dashSampleData = [
    { C5_NUM: "PV01", A1_NOME: "Alpha", STATUS: "Faturado", E4_DESCRI: "30 Dias", C6_QTDVEN: 4, C6_VALOR: 20000 },
    { C5_NUM: "PV01", A1_NOME: "Alpha", STATUS: "Faturado", E4_DESCRI: "30 Dias", C6_QTDVEN: 2, C6_VALOR: 10000 },
    { C5_NUM: "PV02", A1_NOME: "Beta",  STATUS: "Liberado", E4_DESCRI: "A Vista", C6_QTDVEN: 5, C6_VALOR: 15000 },
    { C5_NUM: "PV03", A1_NOME: "Gamma", STATUS: "Em Aberto", E4_DESCRI: "30 Dias", C6_QTDVEN: 1, C6_VALOR: 5000 }
];

test("Dashboard.aggregate calcula SUM, AVG, MIN, MAX, COUNT e DISTINCT corretamente", () => {
    const { Dashboard } = createEnterpriseSandbox();
    assert.equal(Dashboard.aggregate(dashSampleData, "C6_VALOR", "SUM"), 50000);
    assert.equal(Dashboard.aggregate(dashSampleData, "C6_VALOR", "AVG"), 12500);
    assert.equal(Dashboard.aggregate(dashSampleData, "C6_VALOR", "MIN"), 5000);
    assert.equal(Dashboard.aggregate(dashSampleData, "C6_VALOR", "MAX"), 20000);
    assert.equal(Dashboard.aggregate(dashSampleData, "C6_VALOR", "COUNT"), 4);
    assert.equal(Dashboard.aggregate(dashSampleData, "C5_NUM", "DISTINCT"), 3);
});

test("Dashboard.filterData e buildSeries aplicam Cross-Filtering e agrupam series ordenadas", () => {
    const { Dashboard } = createEnterpriseSandbox();
    const filtered = Dashboard.filterData(dashSampleData, { E4_DESCRI: "30 Dias" }, { STATUS: "Faturado" }, "", null);
    assert.equal(filtered.length, 2);
    assert.equal(Dashboard.aggregate(filtered, "C6_VALOR", "SUM"), 30000);

    // Excluindo dimensao STATUS para o proprio grafico de STATUS manter outras fatias visiveis
    const forStatusChart = Dashboard.filterData(dashSampleData, { E4_DESCRI: "30 Dias" }, { STATUS: "Faturado" }, "", "STATUS");
    assert.equal(forStatusChart.length, 3);

    const series = Dashboard.buildSeries(dashSampleData, "A1_NOME", "C6_VALOR", "SUM", 5);
    assert.equal(series[0].label, "Alpha");
    assert.equal(series[0].value, 30000);
});

test("Dashboard.mount e idempotente, renderiza SVG/KPI/Tabela e sincroniza Cross-Filtering", () => {
    const { Dashboard, registerEl, elements } = createEnterpriseSandbox();
    const id = "dash_test_cf";
    registerDashboardDom(registerEl, id);

    const cfg = {
        id,
        title: "BI Vendas",
        subtitle: "Fase 16",
        editable: true,
        persistLayout: true,
        globalFilters: [{ field: "STATUS", label: "Status" }],
        widgets: [
            { id: "kpi_fat", kind: "KPI", title: "Faturamento", field: "C6_VALOR", agg: "SUM", mask: "R$", color: "primary", colSpan: 4 },
            { id: "ch_st", kind: "CHART", title: "Status", chartType: "DONUT", dimField: "STATUS", valField: "C6_VALOR", agg: "SUM", mask: "R$", colSpan: 4, topN: 6 },
            { id: "ch_cli", kind: "CHART", title: "Clientes", chartType: "HBAR", dimField: "A1_NOME", valField: "C6_VALOR", agg: "SUM", mask: "R$", colSpan: 4, topN: 6 },
            { id: "tbl_1", kind: "TABLE", title: "Itens", colSpan: 12, maxRows: 10, columns: [
                { field: "C5_NUM", label: "Pedido", type: "C", align: "center" },
                { field: "C6_VALOR", label: "Valor", type: "N", align: "right", mask: "R$", agg: "SUM" }
            ] }
        ],
        presets: [{ label: "Compacto", widgets: ["kpi_fat", "ch_st"] }],
        data: dashSampleData
    };

    Dashboard.mount(cfg);
    Dashboard.mount(cfg); // idempotente

    assert.match(elements.get(id + "_grid").innerHTML, /50\.000,00/);
    assert.match(elements.get(id + "_grid").innerHTML, /<svg/);

    // Ativa cross-filter em STATUS = Liberado -> KPI cai para 15.000,00
    Dashboard.toggleCrossFilter(id, "STATUS", "Liberado");
    assert.match(elements.get(id + "_grid").innerHTML, /15\.000,00/);
    assert.match(elements.get(id + "_activebar").innerHTML, /STATUS: Liberado/);

    // Toggle novamente limpa o filtro -> volta para 50.000,00
    Dashboard.toggleCrossFilter(id, "STATUS", "Liberado");
    assert.match(elements.get(id + "_grid").innerHTML, /50\.000,00/);
});

test("Dashboard Builder: resizeWidget, moveWidget, applyPreset, localStorage e resetLayout funcionam", () => {
    const { Dashboard, registerEl, storage, elements } = createEnterpriseSandbox();
    const id = "dash_test_builder";
    registerDashboardDom(registerEl, id);

    Dashboard.mount({
        id,
        title: "Builder",
        editable: true,
        persistLayout: true,
        widgets: [
            { id: "w1", kind: "KPI", title: "W1", field: "C6_VALOR", agg: "SUM", colSpan: 4 },
            { id: "w2", kind: "KPI", title: "W2", field: "C6_QTDVEN", agg: "SUM", colSpan: 4 },
            { id: "w3", kind: "KPI", title: "W3", field: "C5_NUM", agg: "DISTINCT", colSpan: 4 }
        ],
        presets: [{ label: "So W1", widgets: ["w1"] }],
        data: dashSampleData
    });

    Dashboard.resizeWidget(id, "w1", 1); // 4 -> 6
    Dashboard.moveWidget(id, "w3", "w1");
    assert.ok(storage.size > 0, "Layout deve ser salvo em localStorage");
    assert.match(elements.get(id + "_grid").innerHTML, /col-lg-6/);

    Dashboard.applyPreset(id, 0);
    const afterPreset = elements.get(id + "_grid").innerHTML;
    assert.match(afterPreset, /data-dash-widget="w1"/);
    assert.doesNotMatch(afterPreset, /data-dash-widget="w2"/);

    Dashboard.resetLayout(id);
    assert.match(elements.get(id + "_grid").innerHTML, /data-dash-widget="w2"/);
});

test("Dashboard.buildReportConfig exporta KPIs e secoes respeitando o Cross-Filter ativo", () => {
    const { Dashboard, registerEl } = createEnterpriseSandbox();
    const id = "dash_test_rpt";
    registerDashboardDom(registerEl, id);

    Dashboard.mount({
        id,
        title: "BI Export",
        widgets: [
            { id: "kpi1", kind: "KPI", title: "Total", field: "C6_VALOR", agg: "SUM", mask: "R$", colSpan: 4 },
            { id: "ch1", kind: "CHART", title: "Por Cliente", chartType: "BAR", dimField: "A1_NOME", valField: "C6_VALOR", agg: "SUM", mask: "R$", colSpan: 8, topN: 5 }
        ],
        data: dashSampleData
    });

    Dashboard.toggleCrossFilter(id, "A1_NOME", "Alpha");
    const rpt = Dashboard.buildReportConfig(id);
    assert.equal(rpt.summary.length, 1);
    assert.match(rpt.summary[0].value, /30\.000,00/);
    assert.equal(rpt.sections.length, 1);
    assert.equal(rpt.sections[0].rows.length, 1);
    assert.equal(rpt.sections[0].rows[0][0], "Alpha");
});

test("Dashboard.sendAction despacha FWWEBEX_DASHBOARD_ACTION via FWWebEx.TWebChannel e mantem botao fechar 0.65rem", async () => {
    const { Dashboard, registerEl, sent } = createEnterpriseSandbox((type, req) => {
        assert.equal(type, "FWWEBEX_DASHBOARD_ACTION");
        assert.equal(req.actionId, "ROW_CLICK");
        return {
            type: "FWWEBEX_DASHBOARD_ACTION_RESULT",
            payload: { id: req.id, ok: true, message: "Drill-down OK" }
        };
    });
    const id = "dash_test_act";
    registerDashboardDom(registerEl, id);
    Dashboard.mount({ id, title: "Acao", widgets: [], data: dashSampleData });

    const res = await Dashboard.sendAction(id, "ROW_CLICK", { widgetId: "tbl_1" });
    assert.equal(res.ok, true);
    assert.equal(res.message, "Drill-down OK");
    assert.equal(sent.length, 1);
    assert.match(dashboardCSS, /0\.65rem/, "WebExDashboard CSS deve manter botao fechar uniforme 0.65rem");
});

test("Dashboard.buildTreeNodes agrupa hierarquicamente e ordena ramos por subtotal", () => {
    const { Dashboard } = createEnterpriseSandbox();
    const tree = Dashboard.buildTreeNodes(dashSampleData, ["STATUS", "A1_NOME"], "C6_VALOR", 0, "");
    assert.equal(tree.isLeaf, false);
    assert.equal(tree.nodes.length, 3);
    assert.equal(tree.nodes[0].label, "Faturado");
    assert.equal(tree.nodes[0].totalVal, 30000);
    assert.equal(tree.nodes[0].children.nodes[0].label, "Alpha");
    assert.equal(tree.nodes[0].children.nodes[0].count, 2);
});

test("Dashboard TREE widget alterna nos, expande/recolhe e alterna modo Arvore/Tabela", () => {
    const { Dashboard, registerEl, elements, documentObj } = createEnterpriseSandbox();
    const id = "dash_test_tree";
    registerDashboardDom(registerEl, id);

    Dashboard.mount({
        id,
        title: "Tree BI",
        css: dashboardCSS,
        editable: true,
        widgets: [
            {
                id: "tree_1",
                kind: "TREE",
                title: "Hierarquia",
                groupFields: ["STATUS", "A1_NOME"],
                colSpan: 12,
                expandedDepth: 1,
                columns: [
                    { field: "C5_NUM", label: "Pedido", type: "C", align: "center" },
                    { field: "C6_QTDVEN", label: "Qtd", type: "N", align: "right", agg: "SUM" },
                    { field: "C6_VALOR", label: "Valor", type: "N", align: "right", mask: "R$", agg: "SUM" }
                ]
            }
        ],
        data: dashSampleData
    });

    assert.ok(documentObj.head.children.some((c) => c.id === 'fwwebex_dashboard_style' && c.textContent.includes('.fwwebex-dash-widget')), 'Dashboard.mount deve injetar CSS fwwebex_dashboard_style no document.head');
    assert.match(elements.get(id + "_grid").innerHTML, /fwwebex-dash-tree/);
    assert.match(elements.get(id + "_grid").innerHTML, /Alpha/);

    Dashboard.expandAllTree(id, "tree_1", true);
    assert.match(elements.get(id + "_grid").innerHTML, /PV01/);

    Dashboard.expandAllTree(id, "tree_1", false);
    assert.doesNotMatch(elements.get(id + "_grid").innerHTML, /PV01/);

    Dashboard.toggleTreeViewMode(id, "tree_1", "table");
    assert.match(elements.get(id + "_grid").innerHTML, /fwwebex-dash-tbl/);

    Dashboard.toggleTreeViewMode(id, "tree_1", "tree");
    assert.match(elements.get(id + "_grid").innerHTML, /fwwebex-dash-tree/);
});

test("WebExDashboard RPO resources existem, mantem contratos e TL++ respeita limite de 4096 bytes por linha", () => {
    assert.ok(dashboardJS.length > 5000, "src/resource/js/fw.webex.dashboard.js deve estar populado");
    assert.match(dashboardJS, /window\.FWWebEx\.Dashboard/, "fw.webex.dashboard.js deve expor window.FWWebEx.Dashboard");
    assert.match(dashboardJS, /buildTreeNodes/, "fw.webex.dashboard.js deve conter buildTreeNodes");

    assert.ok(dashboardCSS.length > 1000, "src/resource/css/fw.webex.dashboard.css deve estar populado");
    assert.match(dashboardCSS, /\.fwwebex-dash-widget/, "fw.webex.dashboard.css deve conter .fwwebex-dash-widget");
    assert.match(dashboardCSS, /\.fwwebex-dash-tree/, "fw.webex.dashboard.css deve conter .fwwebex-dash-tree");
    assert.match(dashboardCSS, /0\.65rem/, "fw.webex.dashboard.css deve manter botao fechar 0.65rem");

    assert.match(dashboardTlpp, /method GetRequiredResources\(\)/, "fw.webex.dashboard.tlpp deve sobrescrever GetRequiredResources()");
    assert.match(dashboardTlpp, /"fw\.webex\.dashboard\.js"/, "fw.webex.dashboard.tlpp deve declarar fw.webex.dashboard.js");
    assert.match(dashboardTlpp, /"fw\.webex\.dashboard\.css"/, "fw.webex.dashboard.tlpp deve declarar fw.webex.dashboard.css");
    assert.match(dashboardTlpp, /GetResourceContent\("fw\.webex\.dashboard\.js"\)/, "fw.webex.dashboard.tlpp deve carregar JS via GetResourceContent");
    assert.match(dashboardTlpp, /GetResourceContent\("fw\.webex\.dashboard\.css"\)/, "fw.webex.dashboard.tlpp deve carregar CSS via GetResourceContent");

    const maxLineBytes = Math.max(...dashboardTlpp.split(/\r?\n/).map((line) => Buffer.byteLength(line, "utf8")));
    assert.ok(maxLineBytes < 4096, `fw.webex.dashboard.tlpp excedeu 4096 bytes em uma linha (${maxLineBytes} bytes)`);
});

test("Dashboard Carrossel Executivo: buildPresentationSlides e buildCarouselHtml geram deck standalone com SVGs e Cross-Filter", () => {
    const { Dashboard, registerEl } = createEnterpriseSandbox();
    const id = "dash_test_carousel";
    registerDashboardDom(registerEl, id);

    Dashboard.mount({
        id,
        title: "BI Diretoria",
        widgets: [
            { id: "kpi1", kind: "KPI", title: "Faturamento", field: "C6_VALOR", agg: "SUM", mask: "R$", color: "primary", colSpan: 4 },
            { id: "ch1", kind: "CHART", title: "Por Status", chartType: "DONUT", dimField: "STATUS", valField: "C6_VALOR", agg: "SUM", mask: "R$", colSpan: 8, topN: 5 },
            { id: "tr1", kind: "TREE", title: "Resumo", groupFields: ["STATUS"], colSpan: 12, columns: [
                { field: "C5_NUM", label: "Pedido", type: "C" },
                { field: "C6_VALOR", label: "Valor", type: "N", mask: "R$", agg: "SUM" }
            ] }
        ],
        data: dashSampleData
    });

    Dashboard.toggleCrossFilter(id, "STATUS", "Faturado");
    const slides = Dashboard.buildPresentationSlides(id);
    assert.equal(slides.length, 3, "Deve gerar slide KPI + slide Grafico + slide Resumo");
    assert.match(slides[0].html, /30\.000,00/, "Slide KPI deve refletir Cross-Filter ativo");
    assert.match(slides[1].html, /<svg/, "Slide Grafico deve conter SVG vetorial");

    const html = Dashboard.buildCarouselHtml(id);
    assert.match(html, /^<!DOCTYPE html>/, "Carrossel exportado deve ser HTML5 standalone");
    assert.match(html, /Auto-play/, "Carrossel exportado deve conter controle de Auto-play");
    assert.match(html, /<svg/, "Carrossel exportado deve embutir graficos SVG");
    assert.match(html, /30\.000,00/, "Carrossel exportado deve preservar valores filtrados");
});

test("WebExReport Carrossel nativo e resources RPO: gera slides, HTML standalone e respeita limite de 4096 bytes/linha", () => {
    const { Report } = createEnterpriseSandbox();
    const cfg = {
        id: "rpt_carousel_01",
        title: "Relatorio Gerencial",
        subtitle: "Consolidado Mensal",
        reportFileName: "FWWebEx_Gerencial",
        summary: [{ label: "Faturamento", value: "R$ 120.000,00", color: "primary" }],
        sections: [{
            id: "s1",
            title: "Vendas por Regiao",
            columns: [{ field: "REG", title: "Regiao", align: "left" }, { field: "VAL", title: "Valor", align: "right" }],
            rows: [["Sudeste", "R$ 80.000,00"], ["Sul", "R$ 40.000,00"]],
            totals: { REG: "Total", VAL: "R$ 120.000,00" }
        }]
    };

    const slides = Report.buildCarouselSlides(cfg);
    assert.equal(slides.length, 2, "WebExReport deve gerar slide de KPIs + slide de secao");
    assert.match(slides[0].html, /120\.000,00/);
    assert.match(slides[1].html, /Sudeste/);

    const html = Report.buildCarouselHtml(cfg);
    assert.match(html, /^<!DOCTYPE html>/);
    assert.match(html, /Auto-play/);
    assert.match(html, /Sudeste/);

    assert.match(reportTlpp, /method GetRequiredResources\(\)/, "fw.webex.report.tlpp deve declarar GetRequiredResources()");
    assert.match(reportTlpp, /"fw\.webex\.report\.js"/);
    assert.match(reportTlpp, /"fw\.webex\.report\.css"/);
    const maxLineBytes = Math.max(...reportTlpp.split(/\r?\n/).map((line) => Buffer.byteLength(line, "utf8")));
    assert.ok(maxLineBytes < 4096, `fw.webex.report.tlpp excedeu 4096 bytes em uma linha (${maxLineBytes} bytes)`);
});

test("Fase 17 Bloco 2: GroupGrid, FormView, Browse e Chart declaram GetRequiredResources(), usam src/resource e respeitam limite de 4096 bytes/linha", async () => {
    const checks = [
        ["src/fw.webex/core/component/fw.webex.group.grid.tlpp", ["fw.webex.group.grid.js", "fw.webex.group.grid.css"]],
        ["src/fw.webex/contrib/fw.webex.totvs.features/fw.webex.totvs.feature.form.view.tlpp", ["fw.webex.form.view.js", "fw.webex.form.view.css"]],
        ["src/fw.webex/contrib/fw.webex.totvs.features/fw.webex.totvs.feature.browse.tlpp", ["fw.webex.browse.js", "fw.webex.browse.css"]],
        ["src/fw.webex/contrib/fw.webex.totvs.features/fw.webex.totvs.feature.chart.tlpp", ["fw.webex.chart.js"]]
    ];
    for (const [tlppRel, resList] of checks) {
        const src = await readFile(resolve(repoRoot, tlppRel), "utf8");
        assert.match(src, /method GetRequiredResources\(\)/, `${tlppRel} deve sobrescrever GetRequiredResources()`);
        for (const res of resList) {
            assert.ok(src.includes(`"${res}"`), `${tlppRel} deve declarar ${res}`);
            const sub = res.endsWith(".css") ? "css" : "js";
            const asset = await readFile(resolve(repoRoot, "src/resource", sub, res), "utf8");
            assert.ok(asset.length > 500, `src/resource/${sub}/${res} deve estar populado`);
        }
        const maxLine = Math.max(...src.split(/\r?\n/).map((l) => Buffer.byteLength(l, "utf8")));
        assert.ok(maxLine < 4096, `${tlppRel} excedeu 4096 bytes em uma linha (${maxLine})`);
    }
});

test("Fase 17 Bloco 3: Core, Page e DataTable declaram GetRequiredResources(), usam src/resource e respeitam limite de 4096 bytes/linha", async () => {
    const specs = [
        {
            tlpp: "src/fw.webex/core/component/fw.webex.page.tlpp",
            res: ["css/fw.webex.page.sunset.css", "css/fw.webex.page.theme.css", "js/fw.webex.page.assets.loader.js", "js/fw.webex.page.js", "js/fw.webex.state.store.js"]
        },
        {
            tlpp: "src/fw.webex/core/component/fw.webex.modal.tlpp",
            res: ["css/fw.webex.modal.css", "js/fw.webex.modal.js"]
        },
        {
            tlpp: "src/fw.webex/core/component/fw.webex.tabs.tlpp",
            res: ["css/fw.webex.tabs.css", "js/fw.webex.tabs.js"]
        },
        {
            tlpp: "src/fw.webex/core/component/fw.webex.table.tlpp",
            res: ["js/fw.webex.table.js"]
        },
        {
            tlpp: "src/fw.webex/contrib/fw.webex.totvs.features/fw.webex.totvs.feature.form.browse.tlpp",
            res: ["js/fw.webex.form.browse.branch.js"]
        },
        {
            tlpp: "src/fw.webex/core/component/fw.webex.datatable.filter.panel.ex.tlpp",
            res: ["js/fw.webex.datatable.filter.panel.ex.body.js", "js/fw.webex.datatable.filter.panel.ex.footer.js"]
        },
        {
            tlpp: "src/fw.webex/core/component/fw.webex.datatable.filter.tlpp",
            res: ["js/fw.webex.datatable.filter.js"]
        },
        {
            tlpp: "src/fw.webex/core/component/fw.webex.datatable.search.tlpp",
            res: ["js/fw.webex.datatable.search.js"]
        },
        {
            tlpp: "src/fw.webex/core/component/fw.webex.datatable.filter.panel.tlpp",
            res: ["js/fw.webex.datatable.filter.panel.body.js", "js/fw.webex.datatable.filter.panel.footer.js"]
        }
    ];
    for (const s of specs) {
        const tlppSrc = await readFile(resolve(repoRoot, s.tlpp), "utf8");
        assert.ok(tlppSrc.includes("GetRequiredResources()"), `${s.tlpp} deve declarar GetRequiredResources()`);
        assert.ok(tlppSrc.includes("GetResourceContent("), `${s.tlpp} deve carregar assets via GetResourceContent()`);
        assert.ok(!/beginContent\s+var\s+(?:cPageStyle|cFWWebExThemeStyle|cPageScript|cCss|cJS|cScript|cBranchJS)/i.test(tlppSrc), `${s.tlpp} nao deve manter beginContent de JS/CSS`);
        for (const line of tlppSrc.split(/\r?\n/)) {
            assert.ok(Buffer.byteLength(line, "utf8") < 4096, `Linha > 4096 bytes em ${s.tlpp}`);
        }
        for (const r of s.res) {
            const content = await readFile(resolve(repoRoot, "src/resource", r), "utf8");
            assert.ok(content.trim().length > 50, `Resource ${r} deve existir e nao estar vazio`);
        }
    }
    for (const extra of ["js/fw.webex.backurlbutton.js", "css/fw.webex.file.tools.css", "js/fw.webex.file.tools.js"]) {
        const content = await readFile(resolve(repoRoot, "src/resource", extra), "utf8");
        assert.ok(content.trim().length > 50, `Resource ${extra} deve existir e nao estar vazio`);
    }
});

test("Fase 17 Bloco 4: 15 componentes Enterprise declaram GetRequiredResources(), usam src/resource e respeitam limite de 4096 bytes/linha", async () => {
    const specs = [
        { tlpp: "src/fw.webex/core/component/fw.webex.tree.tlpp", res: ["css/fw.webex.tree.css", "js/fw.webex.tree.js"] },
        { tlpp: "src/fw.webex/core/component/fw.webex.lookup.tlpp", res: ["css/fw.webex.lookup.css", "js/fw.webex.lookup.js"] },
        { tlpp: "src/fw.webex/core/component/fw.webex.kanban.tlpp", res: ["css/fw.webex.kanban.css", "js/fw.webex.kanban.js"] },
        { tlpp: "src/fw.webex/core/component/fw.webex.calendar.tlpp", res: ["css/fw.webex.calendar.css", "js/fw.webex.calendar.js"] },
        { tlpp: "src/fw.webex/core/component/fw.webex.gantt.tlpp", res: ["js/fw.webex.gantt.js"] },
        { tlpp: "src/fw.webex/core/component/fw.webex.wizard.tlpp", res: ["css/fw.webex.wizard.css", "js/fw.webex.wizard.js"] },
        { tlpp: "src/fw.webex/core/component/fw.webex.pivot.tlpp", res: ["js/fw.webex.pivot.js"] },
        { tlpp: "src/fw.webex/core/component/fw.webex.upload.tlpp", res: ["js/fw.webex.upload.js"] },
        { tlpp: "src/fw.webex/core/component/fw.webex.commandpalette.tlpp", res: ["css/fw.webex.commandpalette.css", "js/fw.webex.commandpalette.js"] },
        { tlpp: "src/fw.webex/core/component/fw.webex.parambox.tlpp", res: ["css/fw.webex.parambox.css", "js/fw.webex.parambox.js"] },
        { tlpp: "src/fw.webex/core/component/fw.webex.notifications.tlpp", res: ["css/fw.webex.notifications.css", "js/fw.webex.notifications.js"] },
        { tlpp: "src/fw.webex/core/component/fw.webex.richeditor.tlpp", res: ["css/fw.webex.richeditor.css", "js/fw.webex.richeditor.js"] },
        { tlpp: "src/fw.webex/core/component/fw.webex.timeline.tlpp", res: ["js/fw.webex.timeline.js"] },
        { tlpp: "src/fw.webex/core/component/fw.webex.approval.tlpp", res: ["js/fw.webex.approval.js"] },
        { tlpp: "src/fw.webex/core/component/fw.webex.signature.tlpp", res: ["js/fw.webex.signature.js"] }
    ];
    for (const s of specs) {
        const tlppSrc = await readFile(resolve(repoRoot, s.tlpp), "utf8");
        assert.ok(tlppSrc.includes("GetRequiredResources()"), `${s.tlpp} deve declarar GetRequiredResources()`);
        assert.ok(tlppSrc.includes("GetResourceContent("), `${s.tlpp} deve carregar assets via GetResourceContent()`);
        assert.ok(!/beginContent\s+var\s+(?:cCss|cCSS|cJS)\b/.test(tlppSrc), `${s.tlpp} nao deve manter beginContent de cJS/cCSS`);
        for (const line of tlppSrc.split(/\r?\n/)) {
            assert.ok(Buffer.byteLength(line, "utf8") < 4096, `Linha > 4096 bytes em ${s.tlpp}`);
        }
        for (const r of s.res) {
            const content = await readFile(resolve(repoRoot, "src/resource", r), "utf8");
            assert.ok(content.trim().length > 50, `Resource ${r} deve existir e nao estar vazio`);
        }
    }
});

test("Fase 17 Bloco 5 (100% Base Externalizada): Labels, Features e DataTable Contrib declaram GetRequiredResources() e usam src/resource", async () => {
    const specs = [
        { tlpp: "src/fw.webex/contrib/fw.webex.labels/fw.webex.labels.tlpp", res: ["css/fw.webex.labels.css", "js/fw.webex.labels.runtime.js", "js/fw.webex.labels.designer.js", "js/fw.webex.labels.pdf.facade.js"] },
        { tlpp: "src/fw.webex/contrib/fw.webex.labels/fw.webex.label.generator.panel.tlpp", res: ["js/fw.webex.label.generator.panel.js"] },
        { tlpp: "src/fw.webex/contrib/fw.webex.features/features/fw.webex.feature.asciiloader.tlpp", res: ["js/fw.webex.feature.asciiloader.js"] },
        { tlpp: "src/fw.webex/contrib/fw.webex.features/features/fw.webex.feature.exifreader.tlpp", res: ["js/fw.webex.feature.exifreader.js"] },
        { tlpp: "src/fw.webex/contrib/fw.webex.datatable/fw.webex.datatable.form.tlpp", res: ["css/fw.webex.datatable.form.css", "js/fw.webex.datatable.form.frame.js", "js/fw.webex.datatable.form.validation.js", "js/fw.webex.datatable.form.update.js", "js/fw.webex.datatable.form.lookup.js"] },
        { tlpp: "src/fw.webex/contrib/fw.webex.features/features/fw.webex.feature.datatable.tlpp", res: ["css/fw.webex.feature.datatable.css", "js/fw.webex.feature.datatable.js"] },
        { tlpp: "src/fw.webex/contrib/fw.webex.features/features/fw.webex.feature.markdown.tlpp", res: ["css/fw.webex.feature.markdown.css", "js/fw.webex.feature.markdown.js"] },
        { tlpp: "src/fw.webex/contrib/fw.webex.features/features/fw.webex.feature.pdfjs.tlpp", res: ["js/fw.webex.feature.pdfjs.js"] },
        { tlpp: "src/fw.webex/contrib/fw.webex.features/features/fw.webex.feature.jspdf.tlpp", res: ["js/fw.webex.feature.jspdf.js", "js/fw.webex.feature.jspdf.html.js"] },
        { tlpp: "src/fw.webex/contrib/fw.webex.features/features/fw.webex.feature.fwloader.tlpp", res: ["js/fw.webex.feature.fwloader.js", "img/fw.webex.fwloader.svg"] },
        { tlpp: "src/fw.webex/contrib/fw.webex.asciiloader/fw.webex.asciiloader.tlpp", res: ["js/fw.webex.asciiloader.js"] },
        { tlpp: "src/fw.webex/contrib/fw.webex.datatable/fw.webex.datatable.tlpp", res: ["js/fw.webex.datatable.action.render.js", "js/fw.webex.datatable.init.js"] }
    ];
    for (const s of specs) {
        const tlppSrc = await readFile(resolve(repoRoot, s.tlpp), "utf8");
        assert.ok(tlppSrc.includes("GetRequiredResources()"), `${s.tlpp} deve declarar GetRequiredResources()`);
        for (const line of tlppSrc.split(/\r?\n/)) {
            assert.ok(Buffer.byteLength(line, "utf8") < 4096, `Linha > 4096 bytes em ${s.tlpp}`);
        }
        for (const r of s.res) {
            const content = await readFile(resolve(repoRoot, "src/resource", r), "utf8");
            assert.ok(content.trim().length > 50, `Resource ${r} deve existir e nao estar vazio`);
        }
    }
});

test("Fase 18: WebExStateStore JS runtime sincroniza via TWebChannel com Optimistic UI, debounce, flush e fallback offline", async () => {
    const stateTlpp = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.state.store.tlpp"), "utf8");
    assert.ok(stateTlpp.includes("class WebExStateStore"), "fw.webex.state.store.tlpp deve declarar WebExStateStore");
    assert.ok(stateTlpp.includes("method Resolve("), "WebExStateStore deve suportar resolucao em cascata USER -> GROUP -> GLOBAL");
    assert.ok(stateTlpp.includes("method HandleRequest("), "WebExStateStore deve implementar HandleRequest");

    const stateJs = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.state.store.js"), "utf8");
    const storage = new Map();
    const sent = [];
    let advplListener = null;

    const fakeWin = {
        FWWebEx: {
            TWebChannel: {
                onAdvplToJs: (fn) => { advplListener = fn; return () => { advplListener = null; }; },
                send: (evt, raw) => {
                    const payload = JSON.parse(raw);
                    sent.push({ evt, payload });
                    if (advplListener) {
                        if (payload.op === "SAVE") {
                            advplListener("FWWEBEX_STATE_ACTION_RESULT", JSON.stringify({ id: payload.id, ok: true, scope: "USER" }));
                        } else if (payload.op === "RESOLVE") {
                            advplListener("FWWEBEX_STATE_ACTION_RESULT", JSON.stringify({
                                id: payload.id,
                                ok: true,
                                found: true,
                                scope: "GLOBAL",
                                state: { density: "comfortable", bordered: true, striped: true, wrap: false }
                            }));
                        } else if (payload.op === "DELETE") {
                            advplListener("FWWEBEX_STATE_ACTION_RESULT", JSON.stringify({ id: payload.id, ok: true, deleted: true }));
                        }
                    }
                    return Promise.resolve(true);
                }
            }
        },
        localStorage: {
            getItem: (k) => (storage.has(k) ? storage.get(k) : null),
            setItem: (k, v) => storage.set(k, v),
            removeItem: (k) => storage.delete(k)
        }
    };

    const vmMod = await import("node:vm");
    vmMod.default.runInNewContext(stateJs, {
        window: fakeWin, globalThis: fakeWin,
        Map, Set, Object, Array, String, Number, JSON, Date, Promise, setTimeout: unrefSetTimeout, clearTimeout
    });

    // 1) Optimistic UI save + flush imediato
    const savePromise = fakeWin.FWWebEx.StateStore.save("browse:brw_071", { density: "compact", striped: true }, { debounceMs: 500 });
    assert.ok(storage.get("fwwebex:state:browse:brw_071").includes('"compact"'), "Optimistic UI deve gravar em localStorage em 0ms");
    assert.equal(sent.length, 0, "Debounce deve segurar envio imediato ao Protheus");

    const flushRes = await fakeWin.FWWebEx.StateStore.flush("browse:brw_071");
    assert.equal(flushRes.ok, true);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].evt, "FWWEBEX_STATE_ACTION");
    assert.equal(sent[0].payload.op, "SAVE");

    // 2) Resolve do servidor atualiza cache local
    const resolved = await fakeWin.FWWebEx.StateStore.resolve("browse:brw_071");
    assert.equal(resolved.found, true);
    assert.equal(resolved.source, "server");
    assert.equal(resolved.scope, "GLOBAL");
    assert.equal(resolved.state.density, "comfortable");
    assert.ok(storage.get("fwwebex:state:browse:brw_071").includes('"comfortable"'));

    // 3) Remove limpa localStorage e envia DELETE
    const delRes = await fakeWin.FWWebEx.StateStore.remove("browse:brw_071");
    assert.equal(delRes.deleted, true);
    assert.equal(storage.has("fwwebex:state:browse:brw_071"), false);
    void savePromise;
});

test("Fase 18 Polish: WebExLookup decodifica entidades HTML nos cabecalhos e posiciona no codigo atual via seekValue sem filtrar o catalogo", async () => {
    const lkpJs = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.lookup.js"), "utf8");
    const sent = [];
    let listener = null;
    const bodyEl = { innerHTML: "", querySelectorAll: () => [], querySelector: () => null };
    const searchEl = { value: "", focus: () => {}, addEventListener() {} };
    const modalEl = { classList: { add() {}, remove() {} }, setAttribute() {}, style: {}, addEventListener() {} };
    const targetInput = { value: "FATMATA56000001" };
    const els = { lkp_sb1_table: bodyEl, lkp_sb1_search: searchEl, lkp_sb1_modal: modalEl, fld_prod: targetInput };
    const fakeWin = {
        FWWebEx: {
            TWebChannel: {
                onAdvplToJs: (fn) => { listener = fn; return () => { listener = null; }; },
                send: (evt, raw) => {
                    const p = JSON.parse(raw);
                    sent.push({ evt, p });
                    if (listener) {
                        listener("FWWEBEX_LOOKUP_QUERY_RESULT", JSON.stringify({
                            id: p.id, ok: true, page: 3, totalPages: 5, total: 38, activeIndex: 1,
                            rows: [
                                { B1_COD: "FATMATA56000000", B1_DESC: "PROD A" },
                                { B1_COD: "FATMATA56000001", B1_DESC: "PROD B" }
                            ]
                        }));
                    }
                    return Promise.resolve(true);
                }
            }
        },
        document: { getElementById: (id) => els[id] || null, addEventListener() {}, body: { classList: { add() {}, remove() {} } } }
    };
    const vmMod = await import("node:vm");
    vmMod.default.runInNewContext(lkpJs, {
        window: fakeWin, globalThis: fakeWin, document: fakeWin.document,
        Object, Array, String, Number, JSON, Date, Promise, Math, parseInt, setTimeout: unrefSetTimeout, clearTimeout
    });

    const markup = fakeWin.FWWebEx.Lookup.buildTableMarkup(
        [{ field: "B1_COD", title: "C&oacute;digo" }, { field: "B1_DESC", title: "Descri&ccedil;&atilde;o" }, { field: "B1_PRV1", title: "Pre&ccedil;o" }],
        [{ B1_COD: "001", B1_DESC: "<script>x</script>", B1_PRV1: 10 }],
        0
    );
    assert.ok(markup.includes("Código") && markup.includes("Descrição") && markup.includes("Preço"), "Cabecalhos F3 devem decodificar entidades PT-BR");
    assert.ok(!markup.includes("&amp;oacute;"), "Nao deve escapar duplamente entidades HTML nos cabecalhos");
    assert.ok(markup.includes("&lt;script&gt;"), "Dados de celula devem continuar escapados contra XSS");

    fakeWin.FWWebEx.Lookup.mount({ id: "lkp_sb1", lookupCode: "SB1_071", returnField: "B1_COD", pageSize: 8, columns: [{ field: "B1_COD", title: "Codigo" }], orders: [{ field: "B1_COD", label: "Codigo" }] });
    fakeWin.FWWebEx.Lookup.open("SB1_071", "fld_prod", { initialTerm: "FATMATA56000001" });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(sent.length, 1);
    assert.equal(sent[0].p.term, "", "Abertura F3 deve manter catalogo completo (term vazio)");
    assert.equal(sent[0].p.seekValue, "FATMATA56000001", "Abertura F3 deve enviar seekValue com codigo atual");
    assert.ok(bodyEl.innerHTML.includes('class="fwwebex-lkp-row is-active" data-lkp-idx="1"'), "Linha ativa deve posicionar no activeIndex retornado");
});

// ============================================================================
// Fase 19: WebExImportWizard & ImportParsers (XLSX, CSV, XML, JSON, DBF, SQLite)
// ============================================================================
const importParsersJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.import.parsers.js"), "utf8");
const importWizardJS  = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.import.wizard.js"), "utf8");
const importWizardCSS = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.import.wizard.css"), "utf8");
const importWizardTlpp = await readFile(resolve(repoRoot, "src/fw.webex/core/component/fw.webex.import.wizard.tlpp"), "utf8");

function createImportSandbox() {
    const windowObj = { FWWebEx: {} };
    const ctx = vm.createContext({
        window: windowObj,
        globalThis: windowObj,
        TextEncoder, TextDecoder, Uint8Array, DataView, ArrayBuffer,
        Blob, URL, DecompressionStream: globalThis.DecompressionStream, Response: globalThis.Response,
        setTimeout: unrefSetTimeout, clearTimeout, Promise, Date, Math, Map, Set, Object, Array,
        String, Number, Boolean, RegExp, Error, JSON, isNaN, isFinite, parseFloat, parseInt, console
    });
    return { ctx, windowObj };
}

test("Fase 19 ImportParsers: detectFormat, CSV, JSON/JSONL, XML, DBF e XLSX round-trip", async () => {
    const { ctx, windowObj } = createImportSandbox();
    vm.runInContext(importParsersJS, ctx);
    const P = windowObj.FWWebEx.ImportParsers;
    assert.ok(P, "FWWebEx.ImportParsers deve ser registrado");

    // 1. detectFormat (extensao + assinatura magica SQLite)
    assert.equal(P.detectFormat("produtos.xlsx"), "xlsx");
    assert.equal(P.detectFormat("dados.csv"), "csv");
    assert.equal(P.detectFormat("pedidos.xml"), "xml");
    assert.equal(P.detectFormat("verbas.json"), "json");
    assert.equal(P.detectFormat("legado.dbf"), "dbf");
    assert.equal(P.detectFormat("base.sqlite"), "sqlite");
    const sqliteMagic = new TextEncoder().encode("SQLite format 3\0");
    assert.equal(P.detectFormat("sem_extensao.bin", sqliteMagic), "sqlite");

    // 2. CSV auto-delimitador (;) + aspas
    const csvRes = P.parseCsv('B1_COD;B1_DESC;B1_PRV1\nIMP-001;"NOTEBOOK; 16 POL";6490,50\nIMP-002;MOUSE;149,90');
    assert.equal(csvRes.delimiter, ";");
    assert.deepEqual(Array.from(csvRes.columns), ["B1_COD", "B1_DESC", "B1_PRV1"]);
    assert.equal(csvRes.rows.length, 2);
    assert.equal(csvRes.rows[0].B1_DESC, "NOTEBOOK; 16 POL");

    // 3. JSON aninhado + JSONL
    const jsonRes = P.parseJson(JSON.stringify([{ id: 1, prod: { cod: "A1", preco: 10.5 } }]));
    assert.equal(jsonRes.rows.length, 1);
    assert.equal(jsonRes.rows[0]["prod.cod"], "A1");
    const jsonlRes = P.parseJson('{"cod":"X1","val":10}\n{"cod":"X2","val":20}');
    assert.equal(jsonlRes.rows.length, 2);
    assert.equal(jsonlRes.rows[1].cod, "X2");

    // 4. XML com auto-deteccao de no repetidor (regex fallback no Node)
    const xmlRes = P.parseXml("<root><item><cod>P1</cod><desc>Alpha</desc></item><item><cod>P2</cod><desc>Beta</desc></item></root>");
    assert.equal(xmlRes.rows.length, 2);
    assert.equal(xmlRes.rows[0].cod, "P1");
    assert.equal(xmlRes.rows[1].desc, "Beta");

    // 5. DBF binario round-trip (buildDbfBytes -> parseDbf)
    const sampleRows = [
        { B1_COD: "IMP-001", B1_DESC: "NOTEBOOK PRO", B1_PRV1: 6490.5 },
        { B1_COD: "IMP-002", B1_DESC: "MONITOR 4K", B1_PRV1: 2190 }
    ];
    const dbfBytes = P.buildDbfBytes(["B1_COD", "B1_DESC", "B1_PRV1"], sampleRows);
    const dbfRes = P.parseDbf(dbfBytes);
    assert.equal(dbfRes.rows.length, 2);
    assert.equal(dbfRes.rows[0].B1_COD, "IMP-001");
    assert.equal(Number(dbfRes.rows[0].B1_PRV1), 6490.5);

    // 6. XLSX OOXML round-trip (buildXlsxBytes -> parseXlsxAsync)
    const xlsxBytes = P.buildXlsxBytes(["B1_COD", "B1_DESC", "B1_PRV1"], sampleRows, "SB1");
    const xlsxRes = await P.parseXlsxAsync(xlsxBytes);
    assert.equal(xlsxRes.sheetName, "SB1");
    assert.equal(xlsxRes.rows.length, 2);
    assert.equal(xlsxRes.rows[1].B1_COD, "IMP-002");
    assert.equal(Number(xlsxRes.rows[1].B1_PRV1), 2190);
});

test("Fase 19 ImportWizard: autoMatch, transforms, reconcileLocal (Diff Antes x Depois) e RPO", () => {
    const { ctx, windowObj } = createImportSandbox();
    vm.runInContext(importParsersJS, ctx);
    vm.runInContext(importWizardJS, ctx);
    const W = windowObj.FWWebEx.ImportWizard;
    assert.ok(W, "FWWebEx.ImportWizard deve ser registrado");

    // 1. autoMatchColumns + applyTransform
    const targetFields = [
        { field: "B1_COD", title: "Codigo", type: "C", size: 15, required: true },
        { field: "B1_DESC", title: "Descricao", type: "C", size: 40, required: true },
        { field: "B1_PRV1", title: "Preco", type: "N", size: 12, required: false }
    ];
    const mapping = W.autoMatchColumns(["b1_cod", "Descricao", "B1_PRV1"], targetFields);
    assert.equal(mapping.B1_COD.source, "b1_cod");
    assert.equal(mapping.B1_DESC.source, "Descricao");
    assert.equal(W.applyTransform(" 1.234,56 ", "number_ptbr"), 1234.56);
    assert.equal(W.applyTransform("08/12/2026", "date_iso"), "20261208");
    assert.equal(W.applyTransform("12.345.678/0001-99", "digits"), "12345678000199");

    // 2. reconcileLocal: NEW, UPDATE (Diff Antes x Depois), UNCHANGED, ERROR
    const existingMap = {
        P1: { B1_COD: "P1", B1_DESC: "ITEM UM", B1_PRV1: 100 },
        P2: { B1_COD: "P2", B1_DESC: "ITEM DOIS", B1_PRV1: 200 }
    };
    const incoming = [
        { B1_COD: "P1", B1_DESC: "ITEM UM", B1_PRV1: 125 },   // UPDATE
        { B1_COD: "P2", B1_DESC: "ITEM DOIS", B1_PRV1: 200 }, // UNCHANGED
        { B1_COD: "P3", B1_DESC: "ITEM TRES", B1_PRV1: 300 }, // NEW
        { B1_COD: "",   B1_DESC: "SEM COD",   B1_PRV1: 50 }   // ERROR
    ];
    const rec = W.reconcileLocal(incoming, targetFields, existingMap, ["B1_COD"]);
    assert.equal(rec[0].status, "UPDATE");
    assert.equal(rec[0].changes.B1_PRV1.before, 100);
    assert.equal(rec[0].changes.B1_PRV1.after, 125);
    assert.equal(rec[1].status, "UNCHANGED");
    assert.equal(rec[2].status, "NEW");
    assert.equal(rec[3].status, "ERROR");
    assert.ok(rec[3].errors.length > 0);

    // 3. Integridade TL++ / CSS / RPO
    assert.ok(importWizardTlpp.includes("fw.webex.import.parsers.js"), "TL++ deve declarar fw.webex.import.parsers.js");
    assert.ok(importWizardTlpp.includes("fw.webex.import.wizard.js"), "TL++ deve declarar fw.webex.import.wizard.js");
    assert.ok(importWizardTlpp.includes("fw.webex.import.wizard.css"), "TL++ deve declarar fw.webex.import.wizard.css");
    assert.ok(importWizardCSS.includes(".fwwebex-imp-diff-old"), "CSS deve conter estilo de diff Antes x Depois");
});

test("Fase 19.5 FileConverter: conversao tabular NxN (.dbf/.csv/.txt/.json/.xml/.xlsx/.md/.html/.pdf) e lote .ZIP", async () => {
    const parsersSrc = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.import.parsers.js"), "utf8");
    const convSrc = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.file.converter.js"), "utf8");
    const ctx = {
        window: {},
        globalThis: {},
        TextDecoder,
        TextEncoder,
        btoa: (s) => Buffer.from(s, "binary").toString("base64"),
        atob: (s) => Buffer.from(s, "base64").toString("binary")
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.runInNewContext(parsersSrc, ctx);
    vm.runInNewContext(convSrc, ctx);

    const FC = ctx.FWWebEx.FileConverter;
    assert.ok(FC, "FWWebEx.FileConverter deve existir");
    const cols = ["COD", "DESC", "VALOR"];
    const rows = [
        { COD: "A01", DESC: "ITEM ALFA", VALOR: 120.5 },
        { COD: "B02", DESC: "ITEM BETA", VALOR: 45.0 }
    ];

    const outCsv = FC.convertTabular(cols, rows, "csv", { delimiter: ";" });
    assert.equal(outCsv.ext, "csv");
    assert.ok(outCsv.previewText.includes("ITEM ALFA"));

    const outTxt = FC.convertTabular(cols, rows, "txt", { delimiter: "|" });
    assert.equal(outTxt.ext, "txt");
    assert.ok(outTxt.previewText.includes("A01|ITEM ALFA|120.5"));

    const outJson = FC.convertTabular(cols, rows, "json");
    assert.equal(JSON.parse(outJson.previewText).length, 2);

    const outXml = FC.convertTabular(cols, rows, "xml");
    assert.ok(outXml.previewText.includes("<COD>A01</COD>"));

    const outDbf = FC.convertTabular(cols, rows, "dbf");
    assert.equal(outDbf.bytes[0], 0x03);

    const outXlsx = FC.convertTabular(cols, rows, "xlsx");
    assert.equal(outXlsx.bytes[0], 0x50);
    assert.equal(outXlsx.bytes[1], 0x4B);

    const outMd = FC.convertTabular(cols, rows, "md");
    assert.ok(outMd.previewText.includes("| COD | DESC | VALOR |"));

    const outPdf = FC.convertTabular(cols, rows, "pdf");
    assert.ok(Buffer.from(outPdf.bytes).toString("latin1").startsWith("%PDF-1.4"));

    const zipBytes = FC.buildZipBytes({ "a.csv": outCsv.bytes, "b.json": outJson.bytes });
    assert.equal(zipBytes[0], 0x50);
    assert.equal(zipBytes[1], 0x4B);
});

test("Fase 19.5 FileConverter Documentos: Markdown <-> HTML <-> TXT <-> PDF vetorial offline + RPO resources", async () => {
    const parsersSrc = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.import.parsers.js"), "utf8");
    const convSrc = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.file.converter.js"), "utf8");
    const ctx = {
        window: {},
        globalThis: {},
        TextDecoder,
        TextEncoder
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.runInNewContext(parsersSrc, ctx);
    vm.runInNewContext(convSrc, ctx);

    const FC = ctx.FWWebEx.FileConverter;
    const md = "# Titulo Demo\n\nTexto com **negrito** e [link](https://example.com).\n\n- Item 1\n- Item 2\n";
    const htmlOut = FC.convertDocument(md, "md", "html", "Demo");
    assert.ok(htmlOut.previewText.includes("<h1>Titulo Demo</h1>"));
    assert.ok(htmlOut.previewText.includes("<strong>negrito</strong>"));

    const mdBack = FC.convertDocument(htmlOut.previewText, "html", "md", "Demo");
    assert.ok(mdBack.previewText.includes("# Titulo Demo"));
    assert.ok(mdBack.previewText.includes("**negrito**"));

    const pdfOut = FC.convertDocument(md, "md", "pdf", "Demo");
    assert.ok(Buffer.from(pdfOut.bytes).toString("latin1").startsWith("%PDF-1.4"));
    const extracted = await FC.extractPdfTextAsync(pdfOut.bytes);
    assert.ok(extracted.includes("Titulo Demo"));

    const tlppSrc = await readFileConverterMvcBundle();
    assert.ok(tlppSrc.includes("GetRequiredResources()"));
    assert.ok(tlppSrc.includes("fw.webex.file.converter.js"));
    const maxLine = Math.max(...tlppSrc.split(/\r?\n/).map((l) => Buffer.byteLength(l, "utf8")));
    assert.ok(maxLine <= 4096, `Linha TL++ excede 4096 bytes: ${maxLine}`);
});

test("Fase 19.6 DataStudio: Auto-Schema, Modo Real vs Homologacao, Auto-Dashboard e Gerador TL++", async () => {
    const studioSrc = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.data.studio.js"), "utf8");
    const ctx = { window: {}, globalThis: {} };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.runInNewContext(studioSrc, ctx);

    const DS = ctx.FWWebEx.DataStudio;
    assert.ok(DS, "FWWebEx.DataStudio deve existir");

    const cols = ["Chamado", "Modulo", "Horas_Brutas", "Fator", "Data"];
    const realRows = [
        { Chamado: "CHM-101", Modulo: "Bate Faturas", Horas_Brutas: 10, Fator: 1.3, Data: "2026-11-01" },
        { Chamado: "CHM-102", Modulo: "Call Center", Horas_Brutas: 8, Fator: 1.2, Data: "2026-11-02" },
        { Chamado: "CHM-103", Modulo: "Bate Faturas", Horas_Brutas: 12, Fator: 1.4, Data: "2026-11-03" },
        { Chamado: "CHM-104", Modulo: "Financeiro", Horas_Brutas: 6, Fator: 1.25, Data: "2026-11-04" },
        { Chamado: "CHM-105", Modulo: "Call Center", Horas_Brutas: 14, Fator: 1.5, Data: "2026-11-05" }
    ];

    const sch = DS.inferSchema(cols, realRows);
    const byName = Object.fromEntries(sch.map((s) => [s.name, s]));
    assert.equal(byName.Horas_Brutas.role, "metric");
    assert.equal(byName.Fator.agg, "AVG");
    assert.equal(byName.Modulo.role, "dimension");
    assert.equal(byName.Data.role, "date");

    const anon = DS.anonymizeRows(cols, realRows, sch);
    assert.equal(anon.length, 5);
    assert.notEqual(anon[0].Modulo, "Bate Faturas");
    assert.equal(anon[0].Modulo, anon[2].Modulo);

    const dashCfg = DS.buildDashboardConfig({ title: "Teste BI", columns: cols, rows: realRows, schema: sch, homolog: false });
    assert.ok(dashCfg.widgets.some((w) => w.kind === "KPI"));
    assert.ok(dashCfg.widgets.some((w) => w.kind === "CHART"));
    assert.ok(dashCfg.widgets.some((w) => w.kind === "TABLE"));

    const tlpp = DS.generateTlppSource({ title: "Teste BI", columns: cols, rows: realRows, schema: sch });
    assert.ok(tlpp.includes("WebExDashboard():New("));
    assert.ok(tlpp.includes("AddKPIWidget("));
});

test("Fase 19.6 DataStudio TL++ & RPO: GetRequiredResources, fw.webex.data.studio.js/css e limite <= 4096 bytes", async () => {
    const tlppSrc = await readDataStudioMvcBundle();
    assert.ok(tlppSrc.includes("GetRequiredResources()"));
    assert.ok(tlppSrc.includes("fw.webex.data.studio.js"));
    assert.ok(tlppSrc.includes("fw.webex.data.studio.css"));
    const maxLine = Math.max(...tlppSrc.split(/\r?\n/).map((l) => Buffer.byteLength(l, "utf8")));
    assert.ok(maxLine <= 4096, `Linha TL++ excede 4096 bytes: ${maxLine}`);
});

test("Fase 18+ PROFILE Driver: WebExStateStore cobre IsBlind (profile.prw), Base64, EraseProfDef e isolamento cEmp/cFil", async () => {
    const storeSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.state.store.tlpp"), "utf8");
    assert.ok(storeSrc.includes("FindProfDef") && storeSrc.includes("RetProfDef"), "Deve suportar leitura via profile.prw em IsBlind()");
    assert.ok(storeSrc.includes("WriteProfDef") && storeSrc.includes("WriteNewProf"), "Deve suportar gravacao via profile.prw");
    assert.ok(storeSrc.includes("EraseProfDef"), "Deve excluir registro real no PROFALIAS via EraseProfDef");
    assert.ok(storeSrc.includes("__EncodeProfilePayload") && storeSrc.includes("Encode64"), "Deve blindar payload Memo com Base64");
    assert.ok(storeSrc.includes("::cEmp") && storeSrc.includes("BuildProfileCoords(cRawKey,cScope)"), "Deve isolar coordenadas por empresa/filial/escopo");
});

test("Fase 20 WebExDBStudio JS Runtime: SQL helpers, trava Read-Only e exportadores SDU (CSV/XML/SDF)", async () => {
    const dbStudioJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.js"), "utf8");
    const ctx = { window: {}, globalThis: {} };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.runInNewContext(dbStudioJS, ctx);

    const SDU = ctx.FWWebEx.DBStudio;
    assert.ok(SDU, "FWWebEx.DBStudio deve estar registrado");
    assert.equal(SDU.validParentheses("(A = 1 AND (B = 2))"), true);
    assert.equal(SDU.validParentheses("(A = 1"), false);
    assert.equal(SDU.isReadOnlySql("SELECT * FROM SB1010"), true);
    assert.equal(SDU.isReadOnlySql("UPDATE SB1010 SET B1_DESC = 'X'"), false);
    assert.equal(SDU.isReadOnlySql("DELETE FROM SB1010"), false);
    assert.ok(SDU.formatSqlLocal("select * from sb1010 where b1_cod='A'").includes("\nWHERE "));
    assert.equal(SDU.stripHtmlLocal("<p>Ola &amp; <b>Mundo</b></p>"), "Ola & Mundo");

    const cols = [{ name: "B1_COD", size: 6 }, { name: "B1_DESC", size: 10 }];
    const rows = [{ B1_COD: "P01", B1_DESC: "PRODUTO;1" }];
    assert.ok(SDU.toDelim(cols, rows, ";").includes('"PRODUTO;1"'));
    assert.ok(SDU.toXml(cols, rows, "SB1").includes("<B1_COD>P01</B1_COD>"));
    assert.equal(SDU.toSdf(cols, rows), "P01     PRODUTO;1 ");
    assert.ok(!dbStudioJS.includes("ch.onAdvplToJs('FWWEBEX_DBSTUDIO_ACTION_RESULT'"), "onAdvplToJs deve receber apenas callback (evt, raw)");
    assert.ok(dbStudioJS.includes("browseId: cfg.id") && dbStudioJS.includes("JSON.stringify(body)"), "sendAction deve enviar browseId e JSON.stringify(body)");
    assert.ok(dbStudioJS.includes("fwwebex-dbsdu-vgrid") && dbStudioJS.includes("fwwebex-dbsdu-progress") && dbStudioJS.includes("data-sdu-row-edit") && dbStudioJS.includes("SAVE_ROW") && dbStudioJS.includes("data-sdu-pagesize"), "DBStudio JS deve ter grade vertical, barra de processamento, Edit e paginacao");
    assert.ok(dbStudioJS.includes("openTabs") && dbStudioJS.includes("data-sdu-main-tab") && dbStudioJS.includes("data-sdu-close-tbl") && dbStudioJS.includes("data-sdu-subtab") && dbStudioJS.includes("t.table || t.alias"), "DBStudio JS deve suportar multiplas abas de tabelas com chave unica por tabela");
    assert.deepEqual(Array.from(SDU.splitSqlStatements("SELECT * FROM SRD990; SELECT * FROM SRV990 WHERE RV_DESC = 'A;B';")), ["SELECT * FROM SRD990", "SELECT * FROM SRV990 WHERE RV_DESC = 'A;B'"]);
    assert.ok(dbStudioJS.includes("data-sdu-close-sql") && dbStudioJS.includes("sqlres:"), "Resultados SQL devem abrir em abas ao lado do Console SQL");
    assert.ok(dbStudioJS.includes("data-sdu-new-row") && dbStudioJS.includes("data-sdu-cell-col") && dbStudioJS.includes("data-sdu-toggle-sidebar") && dbStudioJS.includes("data-sdu-rep-where"), "Grid deve suportar edicao inline, + Novo, ocultar sidebar e modal Replace com WHERE obrigatorio");
    assert.ok(dbStudioJS.includes("data-sdu-msgcenter") && dbStudioJS.includes("data-sdu-msgcount") && dbStudioJS.includes("data-sdu-msgtype") && dbStudioJS.includes("fwwebex:msgcenter:change") && dbStudioJS.includes("MessageCenter.open"), "DBStudio JS deve integrar sino da Central de Mensagens com cor por ultima execucao sem Toast");
    assert.ok(dbStudioJS.includes("SQLITE_SYS") && dbStudioJS.includes("\"SQLITE\"") && dbStudioJS.includes("LIST_SERVER_FILES") && dbStudioJS.includes("data-sdu-sqlite-browse"), "DBStudio JS deve suportar SQLITE_SYS, SQLITE_TMP e explorador rootpath");
    assert.ok(SDU.highlightSqlLocal("SELECT B1_COD FROM SB1010 WHERE B1_TIPO = 'PA'").includes('class="fwwebex-sql-kw"'), "highlightSqlLocal deve destacar palavras-chave SQL");
});

test("Fase 20 WebExDBStudio & WebExDBEngine TL++/RPO: TOPCONN, hb.Bridge, GetRequiredResources e limite <= 4096 bytes", async () => {
    const engSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.db.engine.tlpp"), "utf8");
    const stuSrc = await readDBStudioMvcBundle();
    const dbStudioJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.js"), "utf8");
    assert.ok(engSrc.includes("TOPCONN") && engSrc.includes("HBBRIDGE"), "WebExDBEngine deve suportar conectores TOPCONN e HBBRIDGE");
    assert.ok(engSrc.includes("HBBRIDGE_TCP") && engSrc.includes("HBBRIDGE_HTTP") && engSrc.includes("TSocketClient") && engSrc.includes("HBBRIDGE/1|JSON|") && engSrc.includes("RPCRDD.Query"), "WebExDBEngine deve suportar hb.Bridge via TCP (classe e TSocketClient) e HTTP");
    assert.ok(engSrc.includes("/api/v1/rpc") && engSrc.includes("HBBridge.Client.HBBridgeHTTPClient"), "WebExDBEngine HTTP deve usar /api/v1/rpc e HBBridgeHTTPClient");
    assert.ok(engSrc.includes("SX2") && engSrc.includes("SX3") && engSrc.includes("SIX"), "WebExDBEngine deve consultar SX2/SX3/SIX");
    assert.ok(engSrc.includes("TOPCONN_ALIAS") && engSrc.includes("RecLock(cAlias, .T.)") && engSrc.includes("Clausula WHERE obrigatoria para Replace"), "WebExDBEngine deve suportar inclusao TOPCONN via RecLock e exigir WHERE no BatchReplace");
    assert.ok(stuSrc.includes("GetRequiredResources()") && stuSrc.includes("fw.webex.form.view.js"), "WebExDBStudio deve declarar GetRequiredResources() incluindo fw.webex.form.view.js");
    assert.ok(stuSrc.includes("fw.webex.db.studio.js") && stuSrc.includes("fw.webex.db.studio.css"));
    for (const [label, src] of [["WebExDBEngine", engSrc], ["WebExDBStudio", stuSrc]]) {
        const maxLine = Math.max(...src.split(/\r?\n/).map((l) => Buffer.byteLength(l, "utf8")));
        assert.ok(maxLine <= 4096, `${label} excede 4096 bytes: ${maxLine}`);
    }
});

test("Fase 20.1 FileBrowser & Modais Moveis/Expansiveis: split/list, filtros (*.*), drag/max e ocultacao FAB no DBStudio", async () => {
    const fbJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.file.browser.js"), "utf8");
    const fbCSS = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.file.browser.css"), "utf8");
    const dbStudioJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.js"), "utf8");
    const dbStudioCSS = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.db.studio.css"), "utf8");
    const engSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.db.engine.tlpp"), "utf8");
    const stuSrc = await readDBStudioMvcBundle();

    const ctx = { window: {}, globalThis: {} };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.runInNewContext(fbJS, ctx);

    assert.ok(ctx.FWWebEx && ctx.FWWebEx.FileBrowser && typeof ctx.FWWebEx.FileBrowser.open === "function", "FWWebEx.FileBrowser.open deve existir");
    assert.ok(Array.isArray(ctx.FWWebEx.FileBrowser.PRESET_FILTERS), "PRESET_FILTERS deve existir");
    assert.ok(ctx.FWWebEx.FileBrowser.PRESET_FILTERS.some((f) => f.value === "*.*"), "Filtro *.* deve estar disponivel");

    assert.ok(fbJS.includes("data-fb-drag") && fbJS.includes("data-fb-max") && fbJS.includes("fwwebex-fb-split") && fbJS.includes("data-fb-mode"), "FileBrowser deve ter drag, maximizar, modo split e alternancia de modo");
    assert.ok(fbJS.includes("data-fb-filter") && fbJS.includes("data-fb-custom-filter"), "FileBrowser deve suportar filtros predefinidos e mascara personalizada");
    assert.ok(fbCSS.includes(".fwwebex-fb-split") && fbCSS.includes(".fwwebex-fb-modal-max"), "CSS do FileBrowser deve definir split e maximizacao");

    assert.ok(fbJS.includes("previewFolder") && fbJS.includes("dblclick"), "FileBrowser deve visualizar pasta no clique simples e entrar apenas no duplo clique");
    assert.ok(dbStudioJS.includes("root.FileBrowser.open") && dbStudioJS.includes("openTable(fPath, true, activeSqliteConn, fPath)") && stuSrc.includes("lScoped") && dbStudioJS.includes("data-sdu-rep-max") && dbStudioJS.includes('data-sdu-drag-modal="replace"'), "DBStudio deve usar FWWebEx.FileBrowser, abrir arquivo SQLite em aba e tornar modal Replace movivel e expansivel");
    assert.ok(dbStudioCSS.includes("#fwwebex-msgcenter-fab") && dbStudioCSS.includes("display: none !important"), "DBStudio CSS deve ocultar FAB redundante de Mensagens");
    assert.ok(engSrc.includes("method ListServerFiles(cDir,cFilter)") && engSrc.includes('jRes["filter"]'), "WebExDBEngine.ListServerFiles deve aceitar cFilter");
    assert.ok(engSrc.includes('#include "set.ch"') && engSrc.includes('local cDelMode  := "ALL" as character') && engSrc.includes("Set(_SET_DELETED, (cDelMode == \"ACTIVE\"))") && engSrc.includes("Set(_SET_DELETED, lOldDel)"), "WebExDBEngine deve iniciar cDelMode como ALL e salvar/restaurar _SET_DELETED via set.ch");
    assert.ok(stuSrc.includes("fw.webex.file.browser.js") && stuSrc.includes("fw.webex.file.browser.css") && stuSrc.includes('jRequest:HasProperty("filter")'), "WebExDBStudio.tlpp deve carregar recursos FileBrowser e repassar filter");
});

test("Fase 20.2 WebExDBStudio DOM mount: render() e bindEvents() executam sem ReferenceError e carregam tabelas", async () => {
    const dbStudioJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.js"), "utf8");
    const sent = [];
    const docListeners = {};
    const hostEl = {
        id: "dbsdu_test",
        innerHTML: "",
        addEventListener() {},
        querySelector() { return null; },
        querySelectorAll() { return []; }
    };
    const ctx = {
        window: {},
        globalThis: {},
        document: {
            readyState: "complete",
            getElementById: (id) => (id === "dbsdu_test" ? hostEl : null),
            querySelectorAll: () => [],
            addEventListener: (ev, fn) => { docListeners[ev] = fn; },
            removeEventListener() {}
        },
        setTimeout: unrefSetTimeout,
        clearTimeout,
        setInterval: () => 0,
        clearInterval: () => {},
        Promise,
        Object,
        Array,
        String,
        Number,
        JSON,
        Date,
        Math
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    ctx.FWWebEx = {
        TWebChannel: {
            onAdvplToJs: () => () => {},
            send: (evt, raw) => {
                sent.push({ evt, data: JSON.parse(raw) });
                return Promise.resolve(true);
            }
        }
    };
    vm.runInNewContext(dbStudioJS, ctx);
    ctx.FWWebEx.DBStudio.mount({ id: "dbsdu_test", connector: "TOPCONN" });
    assert.ok(hostEl.innerHTML.includes("Console SQL"), "render() deve montar o layout completo do DBStudio");
    assert.equal(typeof docListeners.click, "function", "bindEvents() deve registrar click listener em document");
    assert.ok(sent.some((s) => s.evt === "FWWEBEX_DBSTUDIO_ACTION"), "mount() deve disparar loadStatusAndTables via TWebChannel");
});

test("Fase 20.3 WebExDBEngine DeleteWhere & RecallWhere: trava WHERE, dryRun, R_E_C_D_E_L_, _SET_DELETED e BATCH_DELETE/BATCH_RECALL", async () => {
    const engSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.db.engine.tlpp"), "utf8");
    const stuSrc = await readDBStudioMvcBundle();
    const dbStudioJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.js"), "utf8");

    assert.ok(engSrc.includes("public method DeleteWhere(jParams as json) as json"), "WebExDBEngine deve declarar DeleteWhere");
    assert.ok(engSrc.includes("public method RecallWhere(jParams as json) as json"), "WebExDBEngine deve declarar RecallWhere");
    assert.ok(engSrc.includes("private method __BatchDeleteOrRecall(jParams as json,cOperation as character) as json"), "WebExDBEngine deve centralizar logica em __BatchDeleteOrRecall");
    assert.ok(engSrc.includes("Clausula WHERE obrigatoria para operacao em lote"), "DeleteWhere/RecallWhere devem exigir WHERE por padrao");
    assert.ok(engSrc.includes("hardDelete=.T."), "Tabela sem D_E_L_E_T_ deve exigir hardDelete=.T. para DELETE fisico");
    assert.ok(engSrc.includes("R_E_C_D_E_L_ = "), "TOPCONN deve manter R_E_C_D_E_L_ sincronizado no Delete/Recall em lote");
    assert.ok(engSrc.includes('Set(_SET_DELETED, (cOp == "DELETE"))') && engSrc.includes("Set(_SET_DELETED, lOldDel)"), "BatchDeleteOrRecall deve controlar _SET_DELETED e restaurar em finally");
    assert.ok(stuSrc.includes("BATCH_DELETE") && stuSrc.includes("BATCH_RECALL") && (stuSrc.includes("oEngine:DeleteWhere(jRequest)") && stuSrc.includes("oEngine:RecallWhere(jRequest)")), "WebExDBStudio deve rotear BATCH_DELETE e BATCH_RECALL");
    assert.ok(dbStudioJS.includes("data-sdu-batch-del") && dbStudioJS.includes("data-sdu-batch-rec") && dbStudioJS.includes("data-sdu-bdel-preview") && dbStudioJS.includes("data-sdu-bdel-apply"), "DBStudio JS deve expor botoes e modal de Delete/Recall condicional");
    assert.ok(dbStudioJS.includes("data-sdu-row-view") && dbStudioJS.includes("Visualizar Registro - ") && dbStudioJS.includes("edReadOnly"), "DBStudio JS deve exibir botao View em modo Somente Leitura e abrir formulario read-only");
    assert.ok(engSrc.includes("__jDBTableCatalog") && dbStudioJS.includes("searchingTables") && dbStudioJS.includes("tableCatalogCache") && dbStudioJS.includes("renderTableListOnly"), "DBEngine deve cachear catalogo SX2 e DBStudio JS deve filtrar localmente e exibir spinner na busca");
    assert.ok(engSrc.includes("__GetTimeCounterMs") && engSrc.includes("TimeCounter()") && engSrc.includes("IsSrvUnix()"), "DBEngine deve usar TimeCounter() com normalizacao IsSrvUnix() para elapsedMs");
    assert.ok(engSrc.includes("FROM TOP_FILES") && engSrc.includes("FNAMF1") && engSrc.includes('DbUseArea(.T., "TOPCONN", "TOP_FILES"'), "ListTables deve consultar TOP_FILES via query SQL direta (TOP/ROWNUM/LIMIT) com fallback RDD");
});

test("Fase 20.4 WebExDBStudio Workspaces fixos (TOP_FILES, Files, Console SQL) com sub-abas independentes", async () => {
    const dbStudioJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.js"), "utf8");
    const dbStudioCSS = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.db.studio.css"), "utf8");
    assert.ok(dbStudioJS.includes('data-sdu-workspace="topfiles"') && dbStudioJS.includes('data-sdu-workspace="files"') && dbStudioJS.includes('data-sdu-workspace="sql"'), "DBStudio deve renderizar 3 abas fixas: TOP_FILES, Files e Console SQL");
    assert.ok(dbStudioJS.includes("fwwebex-dbsdu-subtabs-bar") && dbStudioJS.includes("isFileTab") && dbStudioJS.includes("getWorkspaceTabs"), "DBStudio deve separar tabelas TOP_FILES, arquivos Files e consultas SQL em sub-abas proprias");
    assert.ok(dbStudioCSS.includes(".fwwebex-dbsdu-ws-tabs") && dbStudioCSS.includes(".fwwebex-dbsdu-subtabs-bar") && dbStudioCSS.includes("overflow-x: auto"), "CSS deve manter workspaces fixos e sub-abas com rolagem horizontal");
    const engSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.db.engine.tlpp"), "utf8");
    assert.ok(engSrc.includes("FWX_DEL_FLAG") && engSrc.includes("R_E_C_D_E_L_ = 0 WHERE R_E_C_N_O_"), "QueryPage TOPCONN deve retornar D_E_L_E_T_ via FWX_DEL_FLAG e DeleteRow deve atualizar R_E_C_D_E_L_");
    assert.ok(dbStudioJS.includes("data-sdu-sql-view") && dbStudioJS.includes("renderGridTable(curSqlRes.columns, curSqlRes.rows, 'view-only')"), "Consulta SQL deve oferecer botao View em formulario");
});

test("Fase 20.5 FWWebEx.Modal unificado: renderHeaderControls, renderWindow e bindDrag consumidos por DBStudio e FileBrowser", async () => {
    const modalJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.modal.js"), "utf8");
    const modalCSS = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.modal.css"), "utf8");
    const dbStudioJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.js"), "utf8");
    const dbStudioTlpp = await readDBStudioMvcBundle();
    const fbJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.file.browser.js"), "utf8");

    assert.ok(modalJS.includes("renderHeaderControls") && modalJS.includes("renderWindow") && modalJS.includes("bindDrag"), "fw.webex.modal.js deve exportar renderHeaderControls, renderWindow e bindDrag");
    assert.ok(modalCSS.includes(".fwwebex-win-backdrop") && modalCSS.includes(".fwwebex-win-header") && modalCSS.includes(".fwwebex-modal-expand-btn"), "fw.webex.modal.css deve definir classes unificadas .fwwebex-win-*");
    assert.ok(dbStudioTlpp.includes('"fw.webex.modal.js"') && dbStudioTlpp.includes('"fw.webex.modal.css"'), "WebExDBStudio deve carregar fw.webex.modal.js e fw.webex.modal.css");
    assert.ok(dbStudioJS.includes("root.Modal.renderWindow") && dbStudioJS.includes("root.Modal.bindDrag"), "DBStudio JS deve delegar renderizacao e drag dos modais para FWWebEx.Modal");
    assert.ok(fbJS.includes("root.Modal.renderWindow") && fbJS.includes("root.Modal.bindDrag"), "FileBrowser JS deve delegar renderizacao e drag do modal para FWWebEx.Modal");

    // Execucao real de FWWebEx.Modal.renderWindow em VM isolada
    const ctx = {
        document: { addEventListener() {}, removeEventListener() {}, querySelectorAll: () => [] },
        setTimeout: unrefSetTimeout,
        clearTimeout,
        Number
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.runInNewContext(modalJS, ctx);
    assert.equal(typeof ctx.FWWebEx.Modal.renderWindow, "function");
    assert.equal(typeof ctx.FWWebEx.Modal.renderHeaderControls, "function");
    assert.equal(typeof ctx.FWWebEx.Modal.bindDrag, "function");

    const winHtml = ctx.FWWebEx.Modal.renderWindow({
        titleHtml: "<h6>Teste Modal</h6>",
        bodyHtml: "<p>Conteudo</p>",
        footerHtml: "<button>OK</button>",
        expandAttr: "data-test-max",
        closeAttr: "data-test-close",
        maximized: false
    });
    assert.ok(winHtml.includes("fwwebex-win-backdrop") && winHtml.includes("fwwebex-modal-expand-btn") && winHtml.includes("&#x26F6;") && winHtml.includes('class="btn-close"'), "renderWindow deve emitir shell unificado com botoes discretos padronizados");
    const winMaxHtml = ctx.FWWebEx.Modal.renderWindow({ titleHtml: "<h6>Max</h6>", bodyHtml: "", maximized: true });
    assert.ok(winMaxHtml.includes("fwwebex-win-max") && winMaxHtml.includes("&#x2750;"), "renderWindow maximizado deve aplicar .fwwebex-win-max e icone Restaurar");
});

test("Fase 20.5 Sincronizacao de versoes: include/fw.webex.th, scripts do TestSuite e docs coincidem", async () => {
    const thSrc     = await readFile(resolve(repoRoot, "include/fw.webex.th"), "utf8");
    const psSrc     = await readFile(resolve(repoRoot, "src/fw.webex/tests/fw.webex.testsuite/scripts/run-testsuite.ps1"), "utf8");
    const pySrc     = await readFile(resolve(repoRoot, "src/fw.webex/tests/fw.webex.testsuite/scripts/validate_html.py"), "utf8");
    const readmeSrc = await readFile(resolve(repoRoot, "README.md"), "utf8");
    const roadSrc   = await readFile(resolve(repoRoot, "ROADMAP.md"), "utf8");
    const logSrc    = await readFile(resolve(repoRoot, "ChangeLog.txt"), "utf8");

    const thVer = (thSrc.match(/#define\s+FWWEBEX_VERSION\s+"([^"]+)"/) || [])[1];
    const thTs  = (thSrc.match(/#define\s+FWWEBEX_TESTSUITE_VERSION\s+"([^"]+)"/) || [])[1];
    const thGit = (thSrc.match(/#define\s+FWWEBEX_GIT_VERSION\s+"([^"]+)"/) || [])[1];
    const psVer = (psSrc.match(/\$FWWebExVersion\s*=\s*"([^"]+)"/) || [])[1];
    const psTs  = (psSrc.match(/\$TestSuiteVersion\s*=\s*"([^"]+)"/) || [])[1];
    const pyVer = (pySrc.match(/FWWEBEX_VERSION\s*=\s*"([^"]+)"/) || [])[1];
    const pyTs  = (pySrc.match(/TESTSUITE_VERSION\s*=\s*"([^"]+)"/) || [])[1];

    assert.ok(thVer, "include/fw.webex.th deve declarar FWWEBEX_VERSION");
    assert.ok(thTs, "include/fw.webex.th deve declarar FWWEBEX_TESTSUITE_VERSION");
    assert.ok(thGit, "include/fw.webex.th deve declarar FWWEBEX_GIT_VERSION");

    // Consistencia interna do proprio include/fw.webex.th: fw.webex-v<data>-<fase>.<testsuite>
    const mVer = thVer.match(/^(\d{4}\.\d{2}\.\d{2})-fase(.+)$/);
    assert.ok(mVer, `FWWEBEX_VERSION deve seguir o padrao YYYY.MM.DD-faseX.Y (encontrado: ${thVer})`);
    const expectedGit = `fw.webex-v${mVer[1]}-${mVer[2]}.${thTs}`;
    assert.equal(thGit, expectedGit, `FWWEBEX_GIT_VERSION (${thGit}) deve coincidir com ${expectedGit}`);

    // Fonte unica da verdade: include/fw.webex.th
    assert.equal(psVer, thVer, "run-testsuite.ps1 $FWWebExVersion deve coincidir com include/fw.webex.th");
    assert.equal(psTs, thTs, "run-testsuite.ps1 $TestSuiteVersion deve coincidir com include/fw.webex.th");
    assert.equal(pyVer, thVer, "validate_html.py FWWEBEX_VERSION deve coincidir com include/fw.webex.th");
    assert.equal(pyTs, thTs, "validate_html.py TESTSUITE_VERSION deve coincidir com include/fw.webex.th");

    // README.md: bloco de qualidade automatizada
    const readmeLine = (readmeSrc.match(/\*\*Qualidade automatizada[^\n]+/) || [])[0] || "";
    assert.ok(readmeLine.includes(thVer), `README.md deve citar FWWEBEX_VERSION (${thVer})`);
    assert.ok(readmeLine.includes(`v${thTs}`), `README.md deve citar TestSuite v${thTs}`);
    assert.ok(readmeLine.includes(thGit), `README.md deve citar FWWEBEX_GIT_VERSION (${thGit})`);

    // ROADMAP.md: cabecalho de ultima conciliacao
    const roadLine = (roadSrc.match(/>\s*\*\*[^\n]*concilia[^\n]+/i) || [])[0] || "";
    assert.ok(roadLine.includes(`FWWEBEX_VERSION = ${thVer}`), `ROADMAP.md deve citar FWWEBEX_VERSION = ${thVer}`);
    assert.ok(roadLine.includes(`FWWEBEX_TESTSUITE_VERSION = ${thTs}`), `ROADMAP.md deve citar FWWEBEX_TESTSUITE_VERSION = ${thTs}`);
    assert.ok(roadLine.includes(`FWWEBEX_GIT_VERSION = ${thGit}`), `ROADMAP.md deve citar FWWEBEX_GIT_VERSION = ${thGit}`);

    // ChangeLog.txt: primeira entrada de release no topo do arquivo
    const logHead = logSrc.split(/\r?\n/).slice(0, 30).join("\n");
    const firstRel = (logHead.match(/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}\s+UTC\s+[^\n]*Release\s+([^)\s]+)/m) || [])[1] || "";
    assert.equal(firstRel, thGit, `ChangeLog.txt topo deve referenciar Release ${thGit} (encontrado: ${firstRel})`);
    assert.ok(logHead.includes(thVer), `ChangeLog.txt topo deve referenciar FWWEBEX_VERSION ${thVer}`);
});

test("Fase 20.6 Navegacao celula a celula por teclado (setas, Home/End, scroll) em WebExBrowse e WebExDBStudio", async () => {
    const browseJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.browse.js"), "utf8");
    const browseCSS = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.browse.css"), "utf8");
    const studioJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.js"), "utf8");
    const studioCSS = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.db.studio.css"), "utf8");

    assert.ok(browseJS.includes("fwwebex-cell-selected") && browseJS.includes("ArrowRight") && browseJS.includes("ArrowLeft") && browseJS.includes("ArrowDown") && browseJS.includes("ArrowUp") && browseJS.includes("scrollIntoView"), "fw.webex.browse.js deve suportar navegacao celula a celula com setas e scrollIntoView");
    assert.ok(browseCSS.includes(".fwwebex-cell-selected"), "fw.webex.browse.css deve estilizar .fwwebex-cell-selected");
    assert.ok(studioJS.includes("fwwebex-dbsdu-cell-selected") && studioJS.includes("ArrowRight") && studioJS.includes("ArrowLeft") && studioJS.includes("scrollIntoView"), "fw.webex.db.studio.js deve suportar navegacao celula a celula na grade");
    assert.ok(studioCSS.includes(".fwwebex-dbsdu-cell-selected") && studioCSS.includes(".fwwebex-dbsdu-row-selected"), "fw.webex.db.studio.css deve estilizar linha e celula selecionadas");

    // Teste funcional em VM isolada do WebExBrowse: clique + ArrowRight + ArrowDown + Home + End
    function makeEl(tag, text) {
        const cls = new Set();
        const attrs = {};
        const el = {
            tagName: tag.toUpperCase(),
            textContent: text || "",
            children: [],
            parentElement: null,
            focused: 0,
            scrolled: 0,
            classList: {
                add: (c) => cls.add(c),
                remove: (c) => cls.delete(c),
                contains: (c) => cls.has(c)
            },
            setAttribute: (k, v) => { attrs[k] = String(v); },
            getAttribute: (k) => attrs[k] ?? null,
            removeAttribute: (k) => { delete attrs[k]; },
            focus: () => { el.focused += 1; },
            scrollIntoView: () => { el.scrolled += 1; },
            closest: (sel) => {
                let cur = el;
                while (cur) {
                    if (sel === "td" && cur.tagName === "TD") return cur;
                    if (sel === "tr" && cur.tagName === "TR") return cur;
                    cur = cur.parentElement;
                }
                return null;
            },
            querySelector: () => null,
            querySelectorAll: () => []
        };
        return el;
    }

    const r0 = makeEl("tr"); const r1 = makeEl("tr");
    const c00 = makeEl("td", "A0"); const c01 = makeEl("td", "B0"); const c02 = makeEl("td", "C0");
    const c10 = makeEl("td", "A1"); const c11 = makeEl("td", "B1"); const c12 = makeEl("td", "C1");
    [c00, c01, c02].forEach((c) => { c.parentElement = r0; r0.children.push(c); });
    [c10, c11, c12].forEach((c) => { c.parentElement = r1; r1.children.push(c); });

    const listeners = {};
    const tbody = {
        addEventListener: (ev, fn) => { listeners[ev] = fn; },
        querySelector: (sel) => {
            if (sel === "td.fwwebex-cell-selected") {
                return [c00, c01, c02, c10, c11, c12].find((c) => c.classList.contains("fwwebex-cell-selected")) || null;
            }
            return null;
        },
        querySelectorAll: (sel) => {
            if (sel === "tr") return [r0, r1];
            if (sel.includes("td.fwwebex-cell-selected")) return [c00, c01, c02, c10, c11, c12].filter((c) => c.classList.contains("fwwebex-cell-selected"));
            if (sel.includes("tr.fwwebex-row-selected")) return [r0, r1].filter((r) => r.classList.contains("fwwebex-row-selected"));
            return [];
        }
    };
    const tableEl = { querySelector: (s) => (s === "tbody" ? tbody : null) };
    const tableApi = {
        row: (tr) => ({ data: () => ({ __key: tr === r0 ? 1 : 2 }) }),
        on: () => {}
    };
    const ctx = {
        document: { querySelector: () => null, querySelectorAll: () => [], addEventListener() {} },
        FWWebEx: { TWebChannel: { send: () => Promise.resolve(true), onAdvplToJs: () => () => {} } },
        setTimeout: unrefSetTimeout, clearTimeout, Promise, Array, Object, String, Number, Math, JSON, Map, Set
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.runInNewContext(browseJS, ctx);

    const st = ctx.FWWebEx.Browse.bindEvents("brw_nav", tableApi, tableEl, { textContent: "" });
    // Clique em c00 -> seleciona linha 0 e celula 0
    listeners.click({ target: c00, stopPropagation() {} });
    assert.ok(c00.classList.contains("fwwebex-cell-selected"), "Clique deve marcar celula c00");
    assert.equal(st.selectedColIndex, 0);

    // ArrowRight -> move para c01
    listeners.keydown({ key: "ArrowRight", target: c00, preventDefault() {} });
    assert.ok(c01.classList.contains("fwwebex-cell-selected") && !c00.classList.contains("fwwebex-cell-selected"), "ArrowRight deve mover foco para c01");
    assert.equal(st.selectedColIndex, 1);
    assert.ok(c01.scrolled >= 1, "ArrowRight deve acionar scrollIntoView");

    // ArrowDown -> move para c11 mantendo coluna 1 e atualizando linha selecionada
    listeners.keydown({ key: "ArrowDown", target: c01, preventDefault() {} });
    assert.ok(c11.classList.contains("fwwebex-cell-selected") && r1.classList.contains("fwwebex-row-selected"), "ArrowDown deve mover para c11 e selecionar linha 1");
    assert.equal(st.selectedKey, 2);
    assert.equal(st.selectedColIndex, 1);

    // End -> move para ultima coluna (c12); Home -> primeira coluna (c10)
    listeners.keydown({ key: "End", target: c11, preventDefault() {} });
    assert.ok(c12.classList.contains("fwwebex-cell-selected"), "End deve mover para ultima coluna c12");
    listeners.keydown({ key: "Home", target: c12, preventDefault() {} });
    assert.ok(c10.classList.contains("fwwebex-cell-selected"), "Home deve mover para primeira coluna c10");

    // Input readonly (modo Visualizar) dentro de c01: clicar e usar ArrowRight deve navegar para c02
    const roInp = makeEl("input");
    roInp.readOnly = true;
    roInp.value = "UN";
    roInp.parentElement = c01;
    roInp.setAttribute("data-fwwebex-grid-edit", "true");
    roInp.closest = (sel) => {
        if (sel.includes("data-fwwebex-grid-edit")) return roInp;
        if (sel === "td") return c01;
        if (sel === "tr") return r0;
        return null;
    };
    listeners.click({ target: roInp, stopPropagation() {} });
    assert.ok(c01.classList.contains("fwwebex-cell-selected"), "Clique em input readonly deve selecionar a celula c01");
    listeners.keydown({ key: "ArrowRight", target: roInp, preventDefault() {} });
    assert.ok(c02.classList.contains("fwwebex-cell-selected"), "ArrowRight em input readonly deve mover para c02");

    // Input editavel (modo Alterar) dentro de c01: na borda direita (selectionStart === length) ArrowRight navega para c02
    const edInp = makeEl("input");
    edInp.readOnly = false;
    edInp.disabled = false;
    edInp.value = "UN";
    edInp.selectionStart = 2;
    edInp.selectionEnd = 2;
    edInp.parentElement = c01;
    edInp.setAttribute("data-fwwebex-grid-edit", "true");
    edInp.closest = (sel) => {
        if (sel.includes("data-fwwebex-grid-edit")) return edInp;
        if (sel === "td") return c01;
        if (sel === "tr") return r0;
        return null;
    };
    listeners.click({ target: edInp, stopPropagation() {} });
    assert.ok(c01.classList.contains("fwwebex-cell-selected"), "Clique em input editavel deve destacar a celula c01");
    listeners.keydown({ key: "ArrowRight", target: edInp, preventDefault() {} });
    assert.ok(c02.classList.contains("fwwebex-cell-selected"), "ArrowRight na borda final do input editavel deve mover para c02");

    // Input type="date" editavel: preserva ArrowUp/ArrowRight nativos (nao rouba foco para outra celula) e Esc volta para <td>
    const dtInp = makeEl("input");
    dtInp.type = "date";
    dtInp.readOnly = false;
    dtInp.disabled = false;
    dtInp.value = "2024-01-03";
    dtInp.parentElement = c01;
    dtInp.setAttribute("data-fwwebex-grid-edit", "true");
    dtInp.closest = (sel) => {
        if (sel.includes("data-fwwebex-grid-edit")) return dtInp;
        if (sel === "td") return c01;
        if (sel === "tr") return r0;
        return null;
    };
    listeners.click({ target: dtInp, stopPropagation() {} });
    assert.ok(c01.classList.contains("fwwebex-cell-selected"), "Clique em input date deve destacar c01");
    let dtPrevented = false;
    listeners.keydown({ key: "ArrowUp", target: dtInp, preventDefault() { dtPrevented = true; } });
    listeners.keydown({ key: "ArrowRight", target: dtInp, preventDefault() { dtPrevented = true; } });
    assert.equal(dtPrevented, false, "Setas dentro de input type=date editavel nao devem ser interceptadas");
    assert.ok(c01.classList.contains("fwwebex-cell-selected"), "Foco deve permanecer em c01 durante digitacao de data");
    // Esc sai do input date e devolve foco a celula c01
    listeners.keydown({ key: "Escape", target: dtInp, preventDefault() {} });
    assert.ok(c01.focused >= 1, "Escape deve devolver foco para a celula c01");
});

test("Fase 20.7 Temas Light/SUNSET, edicao segura de data no WebExBrowse e filtro PROTHEUS_FWWEBEX* no Example 000", async () => {
    const pageSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/component/fw.webex.page.tlpp"), "utf8");
    const browseCSS = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.browse.css"), "utf8");
    const formCSS = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.form.view.css"), "utf8");
    const sunsetCSS = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.page.sunset.css"), "utf8");
    const browseJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.browse.js"), "utf8");
    const ex000 = await readFile(resolve(repoRoot, "src/fw.webex/tests/fw.webex.examples/000/fw.webex.example.000.tlpp"), "utf8");

    // 1. WebExPage emite data-bs-theme="light" no else e data-fwwebex-theme="sunset" no SUNSET
    assert.ok(pageSrc.includes('SetAttr("data-bs-theme","light")'), "WebExPage deve definir data-bs-theme=light quando nao for tema dark");
    assert.ok(pageSrc.includes('SetAttr("data-fwwebex-theme","sunset")'), "WebExPage deve definir data-fwwebex-theme=sunset no tema SUNSET");

    // 2. CSS base em Light com override em [data-bs-theme="dark"] e SUNSET sem padding forcado em .card
    assert.ok(browseCSS.includes("--fwwebex-browse-th-bg:") && browseCSS.includes('[data-bs-theme="dark"]') && browseCSS.includes('.fwwebex-grid-input[type="date"]'), "fw.webex.browse.css deve usar variaveis de tema Light/Dark e largura minima para input date");
    assert.ok(formCSS.includes("--fwwebex-fv-group-hdr-bg:") && formCSS.includes('[data-bs-theme="dark"]'), "fw.webex.form.view.css deve usar variaveis de tema Light/Dark");
    assert.ok(sunsetCSS.includes("--fwwebex-browse-th-bg: #fceaea") && !sunsetCSS.includes("padding: 15px;"), "fw.webex.page.sunset.css deve definir tokens do SUNSET e nao forcar padding: 15px em .card");

    // 3. Example 000 aceita ambientes PROTHEUS_FWWEBEX*
    assert.ok(ex000.includes('lContinue:=("PROTHEUS_FWWEBEX"$cEnvServer)'), "Example 000 deve usar operador $ para aceitar PROTHEUS_FWWEBEX*");
    assert.ok(ex000.includes('Utilize os Ambientes: PROTHEUS_FWWEBEX*'), "Example 000 deve exibir mensagem Utilize os Ambientes: PROTHEUS_FWWEBEX*");

    // 4. WebExBrowse: normalizacao YYYYMMDD/DD/MM/YYYY, bloqueio de ano parcial (0002-04-30) e preservacao de scroll/foco
    const sent = [];
    let reloadCount = 0;
    const advplHandlers = [];
    const ctx = {
        document: {
            activeElement: null,
            getElementById: () => null,
            querySelector: () => null,
            querySelectorAll: () => [],
            addEventListener() {}
        },
        FWWebEx: {
            TWebChannel: {
                send: (ev, payload) => {
                    const obj = typeof payload === "string" ? JSON.parse(payload) : payload;
                    sent.push({ ev, payload: obj });
                    const reply = JSON.stringify({ id: obj.id, ok: true, refresh: true });
                    advplHandlers.slice().forEach((h) => h("FWWEBEX_BROWSE_ACTION_RESULT", reply));
                    return Promise.resolve(true);
                },
                onAdvplToJs: (fn) => {
                    advplHandlers.push(fn);
                    return () => {
                        const i = advplHandlers.indexOf(fn);
                        if (i >= 0) advplHandlers.splice(i, 1);
                    };
                }
            }
        },
        setTimeout: unrefSetTimeout, clearTimeout, Promise, Array, Object, String, Number, Math, JSON, Map, Set
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.runInNewContext(browseJS, ctx);

    const htmlYmd = ctx.FWWebEx.Browse.renderEditableCell("brw_d", "01", "C6_ENTREG", "D", "", "", "20260615", 0);
    assert.ok(htmlYmd.includes('value="15/06/2026"') && htmlYmd.includes('data-orig-value="2026-06-15"') && htmlYmd.includes('data-fwwebex-date-btn="true"'), "renderEditableCell deve exibir DD/MM/YYYY com data-orig-value ISO e botao de calendario");
    const htmlDmy = ctx.FWWebEx.Browse.renderEditableCell("brw_d", "01", "C6_ENTREG", "D", "", "", "30/04/2025", 0);
    assert.ok(htmlDmy.includes('value="30/04/2025"') && htmlDmy.includes('data-orig-value="2025-04-30"'), "renderEditableCell deve manter DD/MM/YYYY visivel e data-orig-value ISO");

    const listeners = {};
    const tbody = {
        addEventListener: (ev, fn) => { listeners[ev] = fn; },
        querySelector: () => null,
        querySelectorAll: () => []
    };
    const scrollHost = { scrollLeft: 320, scrollTop: 40 };
    const tableEl = {
        querySelector: (sel) => (sel === "tbody" ? tbody : null),
        closest: (sel) => (sel === ".table-responsive" ? scrollHost : null)
    };
    let drawHandler = null;
    const tableApi = {
        row: () => ({ data: () => ({ __key: "01" }) }),
        on: (ev, fn) => { if (ev === "draw") drawHandler = fn; },
        ajax: {
            reload: () => {
                reloadCount += 1;
                scrollHost.scrollLeft = 0;
                scrollHost.scrollTop = 0;
                if (drawHandler) drawHandler();
            }
        }
    };
    ctx.FWWebEx.Browse.bindEvents("brw_d", tableApi, tableEl, { textContent: "" });

    const attrs = { "data-key": "01", "data-field": "C6_ENTREG", "data-type": "D", "data-picture": "", "data-orig-value": "2025-04-30" };
    const cls = new Set();
    const dateInp = {
        type: "text",
        value: "31022026",
        classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c) },
        getAttribute: (k) => attrs[k] ?? null,
        setAttribute: (k, v) => { attrs[k] = String(v); },
        hasAttribute: (k) => Object.prototype.hasOwnProperty.call(attrs, k),
        closest: (sel) => (sel === '[data-fwwebex-grid-edit="true"]' ? dateInp : (sel === "tbody" ? tbody : null))
    };

    // Mascara automatica 31022026 -> 31/02/2026 (data inexistente) NAO deve disparar commit e marca is-invalid
    listeners.input({ target: dateInp });
    assert.equal(dateInp.value, "31/02/2026", "Mascara deve formatar 8 digitos em DD/MM/AAAA");
    listeners.focusout({ target: dateInp });
    assert.equal(sent.length, 0, "Data invalida 31/02/2026 nao deve ser enviada ao servidor");
    assert.ok(cls.has("is-invalid"), "Data invalida deve marcar classe is-invalid");

    // Digitacao fluida 11122026 -> 11/12/2026 -> envia 2026-12-11 (ISO) ao backend
    dateInp.value = "11122026";
    listeners.input({ target: dateInp });
    assert.equal(dateInp.value, "11/12/2026");
    listeners.focusout({ target: dateInp });
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(sent.length, 1, "Data valida deve disparar commit unico");
    assert.equal(sent[0].payload.value, "2026-12-11");
    assert.equal(attrs["data-orig-value"], "2026-12-11");
    assert.equal(reloadCount, 1);
    assert.equal(scrollHost.scrollLeft, 320, "draw apos reload deve restaurar scrollLeft sem ReferenceError");
    assert.equal(scrollHost.scrollTop, 40, "draw apos reload deve restaurar scrollTop sem ReferenceError");

    // Focusout repetido sem mudanca de valor NAO deve reenviar RPC
    listeners.focusout({ target: dateInp });
    assert.equal(sent.length, 1, "Valor inalterado nao deve reenviar __CELL_EDIT__");
});

test("Fase 20.8 WebExDBStudio UX: sem auto-open, selecao 1 clique vs duplo clique/drag-drop e paginacao incremental (ArrowDown, PageDown, End/Ctrl+End/Ctrl+PageDown)", async () => {
    const engSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.db.engine.tlpp"), "utf8");
    const stuSrc = await readDBStudioMvcBundle();
    const dbStudioJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.js"), "utf8");
    const dbStudioCSS = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.db.studio.css"), "utf8");

    assert.ok(engSrc.includes("method ListTables(cSearch,nLimit,nOffset,lLoadAll)") && engSrc.includes('jRes["hasMore"]'), "WebExDBEngine.ListTables deve suportar nOffset, lLoadAll e retornar hasMore");
    assert.ok(stuSrc.includes('jRequest:HasProperty("offset")') && stuSrc.includes('jRequest:HasProperty("loadAll")'), "WebExDBStudio deve repassar offset e loadAll no LIST_TABLES");
    assert.ok(dbStudioJS.includes('draggable="true"') && dbStudioJS.includes('data-sdu-dropzone="topfiles"') && dbStudioJS.includes("loadMoreTables"), "DBStudio JS deve suportar drag-and-drop para TOP_FILES e loadMoreTables");
    assert.ok(dbStudioCSS.includes(".fwwebex-dbsdu-tbl-btn.selected") && dbStudioCSS.includes(".fwwebex-dbsdu-drop-active"), "DBStudio CSS deve estilizar selecao na sidebar e dropzone ativa");

    const allTables = Array.from({ length: 12 }, (_, i) => ({
        alias: "T" + String(i).padStart(2, "0"),
        table: "TBL" + String(i).padStart(3, "0"),
        desc: "TOP_FILES | TBL" + String(i).padStart(3, "0"),
        source: "TOP_FILES"
    }));
    const actionsSent = [];
    const advplHandlers = new Set();

    function makeNode(tag, attrs = {}) {
        const cls = new Set();
        const listeners = {};
        const node = {
            tagName: tag.toUpperCase(),
            attrs: { ...attrs },
            textContent: "",
            scrollTop: 0,
            clientHeight: 200,
            scrollHeight: 200,
            classList: {
                add: (c) => cls.add(c),
                remove: (c) => cls.delete(c),
                toggle: (c, f) => (f ? cls.add(c) : cls.delete(c)),
                contains: (c) => cls.has(c)
            },
            getAttribute: (k) => (k in node.attrs ? String(node.attrs[k]) : null),
            setAttribute: (k, v) => { node.attrs[k] = String(v); },
            addEventListener: (ev, fn) => { listeners[ev] = listeners[ev] || []; listeners[ev].push(fn); },
            dispatch: (ev, payload = {}) => {
                (listeners[ev] || []).forEach((fn) => fn(payload));
            },
            focus: () => {},
            scrollIntoView: () => {},
            contains: () => false,
            querySelector: () => null,
            querySelectorAll: () => []
        };
        return node;
    }

    const listEl = makeNode("div", { "data-sdu-tbl-list": "" });
    const countEl = makeNode("div", { "data-sdu-tbl-count": "" });
    const dropEl = makeNode("div", { "data-sdu-dropzone": "topfiles" });
    let btnEls = [];

    function rebuildButtonsFromHtml(html) {
        btnEls = [];
        const re = /data-sdu-open-tbl="([^"]+)"\s+data-sdu-tbl-idx="(\d+)"/g;
        let m;
        while ((m = re.exec(html)) !== null) {
            btnEls.push(makeNode("button", { "data-sdu-open-tbl": m[1], "data-sdu-tbl-idx": m[2] }));
        }
    }

    Object.defineProperty(listEl, "innerHTML", {
        get() { return this._html || ""; },
        set(v) { this._html = String(v || ""); rebuildButtonsFromHtml(this._html); }
    });
    listEl.querySelectorAll = (sel) => (sel === "[data-sdu-open-tbl]" ? btnEls : []);

    const hostEl = makeNode("div", { id: "dbsdu_208" });
    Object.defineProperty(hostEl, "innerHTML", {
        get() { return this._html || ""; },
        set(v) { this._html = String(v || ""); rebuildButtonsFromHtml(this._html); }
    });
    hostEl.querySelector = (sel) => {
        if (sel === "[data-sdu-tbl-list]") return listEl;
        if (sel === "[data-sdu-tbl-count]") return countEl;
        if (sel === '[data-sdu-dropzone="topfiles"]') return dropEl;
        return null;
    };
    hostEl.querySelectorAll = (sel) => {
        if (sel === "[data-sdu-open-tbl]") return btnEls;
        return [];
    };

    const ctx = {
        window: {},
        globalThis: {},
        document: {
            readyState: "complete",
            getElementById: (id) => (id === "dbsdu_208" ? hostEl : null),
            querySelectorAll: () => [],
            addEventListener: () => {},
            removeEventListener: () => {}
        },
        setTimeout: unrefSetTimeout,
        clearTimeout,
        setInterval: () => 0,
        clearInterval: () => {},
        Promise, Object, Array, String, Number, JSON, Date, Math
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    ctx.FWWebEx = {
        TWebChannel: {
            onAdvplToJs: (fn) => {
                advplHandlers.add(fn);
                return () => { advplHandlers.delete(fn); };
            },
            send: (evt, raw) => {
                const body = JSON.parse(raw);
                actionsSent.push(body);
                let resp = { ok: true };
                if (body.action === "STATUS") {
                    resp = { ok: true, connector: "TOPCONN", dbType: "MSSQL", allowWrite: false, topconnReady: true };
                } else if (body.action === "LOAD_HISTORY") {
                    resp = { ok: true, state: { items: [] } };
                } else if (body.action === "LIST_TABLES") {
                    const offset = Number(body.offset) || 0;
                    const loadAll = !!body.loadAll;
                    const slice = loadAll ? allTables.slice(offset) : allTables.slice(offset, offset + 3);
                    resp = {
                        ok: true,
                        tables: slice,
                        total: allTables.length,
                        offset,
                        returned: slice.length,
                        hasMore: (offset + slice.length) < allTables.length
                    };
                } else if (body.action === "TABLE_META") {
                    resp = { ok: true, fields: [{ name: "ID", type: "C", size: 6, dec: 0, title: "ID", picture: "", source: "SX3" }], indexes: [] };
                } else if (body.action === "QUERY_PAGE") {
                    resp = { ok: true, columns: [{ name: "ID", size: 6 }], rows: [], totalRows: 0 };
                }
                setTimeout(() => {
                    for (const fn of Array.from(advplHandlers)) {
                        fn("FWWEBEX_DBSTUDIO_ACTION_RESULT", JSON.stringify({ id: body.id, requestId: body.requestId, payload: resp }));
                    }
                }, 0);
                return Promise.resolve(true);
            }
        }
    };

    vm.runInNewContext(dbStudioJS, ctx);
    ctx.FWWebEx.DBStudio.mount({ id: "dbsdu_208", connector: "TOPCONN" });
    await new Promise((r) => setTimeout(r, 30));

    // 1) Startup NAO deve abrir nenhuma tabela automaticamente
    assert.equal(actionsSent.filter((a) => a.action === "TABLE_META" || a.action === "QUERY_PAGE").length, 0, "Startup nao deve abrir a primeira tabela automaticamente");
    assert.equal(btnEls.length, 3, "Primeira pagina deve renderizar 3 tabelas");

    // 2) 1 clique apenas seleciona (nao abre)
    btnEls[1].dispatch("click");
    assert.ok(btnEls[1].classList.contains("selected"), "1 clique deve marcar o item como selecionado");
    assert.equal(actionsSent.filter((a) => a.action === "TABLE_META").length, 0, "1 clique nao deve abrir tabela");

    // 3) Duplo clique abre a tabela
    btnEls[1].dispatch("dblclick");
    await new Promise((r) => setTimeout(r, 30));
    assert.ok(actionsSent.some((a) => a.action === "TABLE_META" && a.table === "TBL001"), "Duplo clique deve abrir TBL001");

    // 4) Drag-and-drop para TOP_FILES abre a tabela
    dropEl.dispatch("drop", {
        preventDefault: () => {},
        dataTransfer: { getData: (t) => (t === "text/plain" ? "TBL002" : "") }
    });
    await new Promise((r) => setTimeout(r, 30));
    assert.ok(actionsSent.some((a) => a.action === "TABLE_META" && a.table === "TBL002"), "Drop em TOP_FILES deve abrir TBL002");

    // 5) ArrowDown no ultimo item carregado busca o proximo lote (loadAll: false)
    btnEls[2].dispatch("click");
    listEl.dispatch("keydown", { key: "ArrowDown", preventDefault: () => {} });
    await new Promise((r) => setTimeout(r, 30));
    const incReq = actionsSent.find((a) => a.action === "LIST_TABLES" && a.offset === 3 && a.loadAll === false);
    assert.ok(incReq, "ArrowDown ao fim da lista deve carregar proximo lote (offset 3, loadAll false)");
    assert.equal(btnEls.length, 6, "Cache deve conter 6 tabelas apos lote incremental");

    // 6) PageDown carrega a proxima pagina (loadAll: false)
    listEl.dispatch("keydown", { key: "PageDown", ctrlKey: false, preventDefault: () => {} });
    await new Promise((r) => setTimeout(r, 30));
    const pgReq = actionsSent.find((a) => a.action === "LIST_TABLES" && a.offset === 6 && a.loadAll === false);
    assert.ok(pgReq, "PageDown deve carregar a proxima pagina (offset 6, loadAll false)");
    assert.equal(btnEls.length, 9, "Cache deve conter 9 tabelas apos PageDown");

    // 7) End / Ctrl+End / Ctrl+PageDown vai para o final e carrega todo o restante (loadAll: true)
    listEl.dispatch("keydown", { key: "End", ctrlKey: true, preventDefault: () => {} });
    await new Promise((r) => setTimeout(r, 30));
    const allReq = actionsSent.find((a) => a.action === "LIST_TABLES" && a.offset === 9 && a.loadAll === true);
    assert.ok(allReq, "Ctrl+End deve carregar todo o restante (offset 9, loadAll true)");
    assert.equal(btnEls.length, 12, "Cache deve conter todas as 12 tabelas apos Ctrl+End");
    assert.ok(btnEls[11].classList.contains("selected"), "Ctrl+End deve posicionar selecao no ultimo item");

    // 8) Contratos da correcao: botao fechar banner (x), sync com Limpar da Central de Mensagens, details tecnico e Aplicar Recall liberado com WHERE
    assert.ok(dbStudioJS.includes("data-sdu-notice-close") && dbStudioJS.includes("data-sdu-notice-banner"), "Banner de alerta deve oferecer botao (x) para fechar");
    assert.ok(dbStudioJS.includes("cnt === 0 && state.notice"), "Limpar Central de Mensagens deve limpar tambem o banner de alerta");
    assert.ok(dbStudioJS.includes("function buildErrorDetails(") && engSrc.includes("method __BuildErrorDetails(") && engSrc.includes("method __ResolveSqliteSqlTable("), "DBStudio e DBEngine devem enviar detalhamento tecnico completo (Log) para a Central de Mensagens e resolver tabela SQLite");
    assert.ok(engSrc.includes('Upper(StrTran(cWhere, " ", "")) == "1=1"'), "BatchDeleteOrRecall SQLite deve suportar WHERE 1=1 direto via RDD");
    assert.ok(engSrc.includes("method __SqlWhereToAdvpl(") && engSrc.includes("method __CompileAliasWhere("), "WebExDBEngine deve avaliar filtros WHERE SQL via RDD em arquivos SQLite (.SDB/.DTC/.DBF)");
    assert.ok(dbStudioJS.includes("if (aBtn) aBtn.disabled = !ok;") && !dbStudioJS.includes("|| bm.previewCount == null"), "Botao Aplicar Recall/Delete deve liberar assim que WHERE for informado");
});

test("Fase 21.1 (NX-031) WebExDBStudio BI Instantaneo: Auto-Dashboard, GroupGrid, Pivot, Kanban/Timeline e resources RPO", async () => {
    const dbStudioJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.js"), "utf8");
    const dbStudioTlpp = await readDBStudioMvcBundle();
    const dbStudioCss = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.db.studio.css"), "utf8");
    const dataStudioJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.data.studio.js"), "utf8");

    // 1) Resources RPO declarados em GetRequiredResources() e RenderHTML()
    for (const resName of [
        "fw.webex.dashboard.js", "fw.webex.dashboard.css",
        "fw.webex.data.studio.js", "fw.webex.data.studio.css",
        "fw.webex.group.grid.js", "fw.webex.group.grid.css",
        "fw.webex.pivot.js"
    ]) {
        assert.ok(dbStudioTlpp.includes(resName), "WebExDBStudio deve declarar e injetar " + resName);
    }
    assert.ok(dbStudioCss.includes(".fwwebex-pivot-table") && dbStudioCss.includes(".fwwebex-dbsdu-bi-kanban") && dbStudioCss.includes(".fwwebex-dbsdu-bi-timeline"), "CSS do DBStudio deve estilizar Pivot, Kanban e Timeline do BI Instantaneo");
    assert.ok(dbStudioJS.includes('data-sdu-bi-open="dashboard"') && dbStudioJS.includes("Analisar (BI)"), "Toolbar deve exibir botao Analisar (BI)");

    // 2) Helpers BI puros sobre dataset Protheus (datas YYYYMMDD, metricas, dimensoes, colunas tecnicas)
    const ctx = { window: {}, console, Date, Math, Set, Map, Array, Object, Number, String, Boolean, RegExp, JSON, isNaN, isFinite };
    ctx.window = ctx;
    vm.runInNewContext(dataStudioJS, ctx);
    vm.runInNewContext(dbStudioJS, ctx);

    const api = ctx.FWWebEx.DBStudio;
    assert.equal(api.parseProtheusDate("20261211"), "2026-12-11", "Deve converter data Protheus YYYYMMDD");
    assert.equal(api.parseProtheusDate("11/12/2026"), "2026-12-11", "Deve converter data PT-BR DD/MM/AAAA");

    const cols = [
        { name: "RA_FILIAL", type: "C" },
        { name: "RA_SITFOLH", type: "C" },
        { name: "RA_ADMISSA", type: "D" },
        { name: "RA_NOME", type: "C" },
        { name: "RA_SALARIO", type: "N" },
        { name: "R_E_C_N_O_", type: "N" },
        { name: "D_E_L_E_T_", type: "C" }
    ];
    const rows = [
        { RA_FILIAL: "01", RA_SITFOLH: "ATIVO", RA_ADMISSA: "20250115", RA_NOME: "ANA SILVA", RA_SALARIO: 5500, R_E_C_N_O_: 1, D_E_L_E_T_: " " },
        { RA_FILIAL: "01", RA_SITFOLH: "FERIAS", RA_ADMISSA: "20250120", RA_NOME: "BRUNO COSTA", RA_SALARIO: 4200, R_E_C_N_O_: 2, D_E_L_E_T_: " " },
        { RA_FILIAL: "02", RA_SITFOLH: "ATIVO", RA_ADMISSA: "20250210", RA_NOME: "CARLA LIMA", RA_SALARIO: 6800, R_E_C_N_O_: 3, D_E_L_E_T_: " " },
        { RA_FILIAL: "02", RA_SITFOLH: "DEMITIDO", RA_ADMISSA: "20250218", RA_NOME: "DIEGO SOUZA", RA_SALARIO: 3900, R_E_C_N_O_: 4, D_E_L_E_T_: " " }
    ];

    const sch = api.inferBiSchema(cols, rows);
    const byName = Object.fromEntries(sch.map((s) => [s.name, s]));
    assert.equal(byName.RA_ADMISSA.role, "date", "RA_ADMISSA deve ser classificada como date");
    assert.equal(byName.RA_SALARIO.role, "metric", "RA_SALARIO deve ser classificada como metric");
    assert.equal(byName.RA_SALARIO.agg, "SUM", "RA_SALARIO deve agregar com SUM");
    assert.equal(byName.R_E_C_N_O_.enabled, false, "R_E_C_N_O_ deve iniciar desabilitada no Auto-Schema");
    assert.equal(byName.D_E_L_E_T_.enabled, false, "D_E_L_E_T_ deve iniciar desabilitada no Auto-Schema");

    // 3) Configuracao GroupGrid, Pivot e Visoes Contextuais (Kanban + Timeline)
    const ggCfg = api.buildGroupGridConfig("bi_gg_1", "SRA990", "4 registros", cols, rows, sch);
    assert.ok(ggCfg.groupLevels.length >= 1, "GroupGrid deve selecionar nivel inicial de agrupamento");
    const salCol = ggCfg.columns.find((c) => c.field === "RA_SALARIO");
    assert.equal(salCol.mask, "R$", "Coluna salario deve receber mascara monetaria R$");
    assert.equal(salCol.agg, "SUM", "Coluna salario deve somar no GroupGrid");

    const pvDef = api.buildPivotDefaults(cols, rows, sch);
    assert.equal(pvDef.valueField, "RA_SALARIO", "Pivot deve eleger RA_SALARIO como medida principal");
    assert.equal(pvDef.agg, "SUM", "Pivot deve usar SUM para medida numerica");
    assert.equal(pvDef.measureMask, "BRL", "Pivot deve usar mascara BRL para salario");

    const ctxView = api.detectContextualViews(sch, rows);
    assert.equal(ctxView.hasKanban, true, "Deve detectar visao contextual Kanban");
    assert.equal(ctxView.kanbanField, "RA_SITFOLH", "Kanban deve priorizar coluna de situacao/status");
    assert.equal(ctxView.hasTimeline, true, "Deve detectar visao contextual Timeline");
    assert.equal(ctxView.dateField, "RA_ADMISSA", "Timeline deve usar coluna de data RA_ADMISSA");

    // 4) Limite <= 4096 bytes/linha e 7-bit ASCII no TL++
    const longLines = dbStudioTlpp.split(/\r?\n/).filter((l) => Buffer.byteLength(l, "utf8") > 4096);
    assert.equal(longLines.length, 0, "fw.webex.db.studio.tlpp deve respeitar <= 4096 bytes/linha");
});

test('Fase 21.1+ Replace Multi-Campo no WebExDBEngine e WebExDBStudio: assignments atomicos, validacao de duplicidade e previa SQL', async () => {
    const dbStudioCode = await readFile(resolve(repoRoot, 'src/resource/js/fw.webex.db.studio.js'), 'utf8');
    const engineCode   = await readFile(resolve(repoRoot, 'src/fw.webex/core/tools/fw.webex.db.engine.tlpp'), 'utf8');

    // 1. Contrato TL++ no WebExDBEngine:BatchReplace
    assert.ok(engineCode.includes('jParams:HasProperty("assignments")'), 'BatchReplace deve aceitar array assignments');
    assert.ok(engineCode.includes('Campo duplicado na lista de Replace'), 'BatchReplace deve bloquear campos duplicados');
    assert.ok(engineCode.includes('Campo de sistema nao permitido no Replace'), 'BatchReplace deve proteger R_E_C_N_O_/R_E_C_D_E_L_/D_E_L_E_T_');
    assert.ok(engineCode.includes('ArrTokStr(aSetParts, ", ")'), 'BatchReplace deve gerar unico UPDATE SET multi-campo');
    const maxLine = Math.max(...engineCode.split(/\r?\n/).map((l) => Buffer.byteLength(l, 'utf8')));
    assert.ok(maxLine <= 4096, `Linha TL++ excede 4096 bytes: ${maxLine}`);

    // 2. Runtime JS no WebExDBStudio
    const sandbox = { window: {}, document: { readyState: 'complete', querySelectorAll: () => [], addEventListener: () => {} }, console };
    sandbox.window = sandbox;
    vm.runInNewContext(dbStudioCode, sandbox);
    const api = sandbox.FWWebEx && sandbox.FWWebEx.DBStudio;
    assert.ok(api && typeof api.buildMultiReplaceSql === 'function', 'buildMultiReplaceSql deve estar exposto');
    assert.ok(typeof api.validateReplaceAssignments === 'function', 'validateReplaceAssignments deve estar exposto');

    const okVal = api.validateReplaceAssignments([
        { field: 'B1_TIPO', value: 'PA', isExpr: false },
        { field: 'B1_PRV1', value: 'B1_PRV1 * 1.10', isExpr: true }
    ]);
    assert.equal(okVal.ok, true);
    assert.equal(okVal.assignments.length, 2);

    const dupVal = api.validateReplaceAssignments([
        { field: 'B1_TIPO', value: 'PA', isExpr: false },
        { field: 'b1_tipo', value: 'MP', isExpr: false }
    ]);
    assert.equal(dupVal.ok, false);

    const sysVal = api.validateReplaceAssignments([
        { field: 'D_E_L_E_T_', value: '*', isExpr: false }
    ]);
    assert.equal(sysVal.ok, false);

    const sql = api.buildMultiReplaceSql('SB1990', okVal.assignments, "B1_FILIAL = '01'");
    assert.equal(sql, "UPDATE SB1990 SET B1_TIPO = 'PA', B1_PRV1 = B1_PRV1 * 1.10 WHERE B1_FILIAL = '01'");
});

test('Fase 21.1+ BI Wizard 3 passos, heuristica Protheus (SRA990), biConfig completo e presets por tabela', async () => {
    const dataStudioCode = await readFile(resolve(repoRoot, 'src/resource/js/fw.webex.data.studio.js'), 'utf8');
    const dbStudioCode   = await readFile(resolve(repoRoot, 'src/resource/js/fw.webex.db.studio.js'), 'utf8');

    const store = new Map();
    const sandbox = {
        window: {},
        document: { readyState: 'complete', querySelectorAll: () => [], addEventListener: () => {} },
        localStorage: {
            getItem: (k) => (store.has(k) ? store.get(k) : null),
            setItem: (k, v) => { store.set(k, String(v)); },
            removeItem: (k) => { store.delete(k); }
        },
        console
    };
    sandbox.window = sandbox;
    vm.runInNewContext(dataStudioCode, sandbox);
    vm.runInNewContext(dbStudioCode, sandbox);

    const dsApi = sandbox.FWWebEx && sandbox.FWWebEx.DataStudio;
    const dbApi = sandbox.FWWebEx && sandbox.FWWebEx.DBStudio;
    assert.ok(dsApi && typeof dsApi.buildDashboardConfig === 'function', 'DataStudio.buildDashboardConfig deve existir');
    assert.ok(dbApi && typeof dbApi.buildDefaultBiConfig === 'function', 'DBStudio.buildDefaultBiConfig deve existir');

    // Simula tabela larga SRA990 onde RA_PERFGTS/RA_HRSMES/RA_HRSEMAN aparecem antes de RA_SALARIO
    // e campos esparsos/flags RA_ALTNASC/RA_BRNASEX/RA_EMAIL2 competem com RA_FILIAL/RA_SITFOLH/RA_SEXO/RA_CC
    const cols = [
        { name: 'RA_FILIAL', type: 'C', title: 'Filial' },
        { name: 'RA_MAT', type: 'C', title: 'Matricula' },
        { name: 'RA_NOME', type: 'C', title: 'Nome' },
        { name: 'RA_ALTNASC', type: 'C', title: 'Alt.Dt. Nasc' },
        { name: 'RA_BRNASEX', type: 'C', title: 'Br.Nasc.Ext' },
        { name: 'RA_EMAIL2', type: 'C', title: 'Email Alternativo' },
        { name: 'RA_SEXO', type: 'C', title: 'Sexo' },
        { name: 'RA_SITFOLH', type: 'C', title: 'Sit. Folha' },
        { name: 'RA_CC', type: 'C', title: 'Centro Custo' },
        { name: 'RA_PERFGTS', type: 'N', title: 'Perc. FGTS' },
        { name: 'RA_HRSMES', type: 'N', title: 'Horas Mes' },
        { name: 'RA_HRSEMAN', type: 'N', title: 'Horas Semana' },
        { name: 'RA_SALARIO', type: 'N', title: 'Salario' },
        { name: 'RA_ADMISSA', type: 'D', title: 'Data Admissao' }
    ];
    const rows = [
        { RA_FILIAL: '01', RA_MAT: '000001', RA_NOME: 'ANA',   RA_ALTNASC: 'N', RA_BRNASEX: '2', RA_EMAIL2: '', RA_SEXO: 'F', RA_SITFOLH: ' ', RA_CC: '100', RA_PERFGTS: 8, RA_HRSMES: 220, RA_HRSEMAN: 44, RA_SALARIO: 4500.00, RA_ADMISSA: '20220110' },
        { RA_FILIAL: '01', RA_MAT: '000002', RA_NOME: 'BRUNO', RA_ALTNASC: 'N', RA_BRNASEX: '2', RA_EMAIL2: '', RA_SEXO: 'M', RA_SITFOLH: 'D', RA_CC: '100', RA_PERFGTS: 8, RA_HRSMES: 220, RA_HRSEMAN: 44, RA_SALARIO: 6200.50, RA_ADMISSA: '20210515' },
        { RA_FILIAL: '02', RA_MAT: '000003', RA_NOME: 'CARLA', RA_ALTNASC: 'N', RA_BRNASEX: '2', RA_EMAIL2: '', RA_SEXO: 'F', RA_SITFOLH: 'A', RA_CC: '200', RA_PERFGTS: 8, RA_HRSMES: 220, RA_HRSEMAN: 44, RA_SALARIO: 7800.00, RA_ADMISSA: '20230320' },
        { RA_FILIAL: '02', RA_MAT: '000004', RA_NOME: 'DIEGO', RA_ALTNASC: 'N', RA_BRNASEX: '2', RA_EMAIL2: 'a@b.c', RA_SEXO: 'M', RA_SITFOLH: 'F', RA_CC: '300', RA_PERFGTS: 8, RA_HRSMES: 220, RA_HRSEMAN: 44, RA_SALARIO: 5100.00, RA_ADMISSA: '20201101' }
    ];

    const sch = dbApi.inferBiSchema(cols, rows, cols);
    const salMeta = sch.find((s) => s.name === 'RA_SALARIO');
    assert.equal(salMeta.title, 'Salario', 'inferBiSchema deve preservar titulo SX3');
    assert.equal(salMeta.nonEmptyPct, 100, 'inferBiSchema deve calcular % preenchido');

    const defCfg = dbApi.buildDefaultBiConfig(sch, rows);
    assert.equal(defCfg.metrics[0].field, 'RA_SALARIO', 'RA_SALARIO deve vencer RA_PERFGTS/RA_HRSMES/RA_HRSEMAN como metrica #1');
    assert.equal(defCfg.metrics[0].mask, 'R$', 'RA_SALARIO deve receber mascara R$');
    assert.ok(!defCfg.dimensions.includes('RA_ALTNASC'), 'Flag 1-valor RA_ALTNASC nao deve ser dimensao padrao');
    assert.ok(!defCfg.dimensions.includes('RA_EMAIL2'), 'Campo esparso RA_EMAIL2 nao deve ser dimensao padrao');
    assert.ok(defCfg.dimensions.some((d) => ['RA_FILIAL', 'RA_SITFOLH', 'RA_SEXO', 'RA_CC'].includes(d)), 'Dimensoes Protheus relevantes devem ser priorizadas');

    // Preset round-trip em localStorage
    const customCfg = {
        includeCountKpi: true,
        metrics: [
            { field: 'RA_SALARIO', agg: 'SUM', mask: 'R$' },
            { field: 'RA_SALARIO', agg: 'AVG', mask: 'R$' }
        ],
        dimensions: ['RA_FILIAL', 'RA_CC', 'RA_SEXO'],
        filters: ['RA_FILIAL', 'RA_SITFOLH'],
        detailCols: ['RA_FILIAL', 'RA_MAT', 'RA_NOME', 'RA_SEXO', 'RA_SITFOLH', 'RA_CC', 'RA_SALARIO', 'RA_HRSMES', 'RA_HRSEMAN', 'RA_PERFGTS', 'RA_ADMISSA']
    };
    assert.equal(dbApi.saveBiPreset('SRA990', customCfg), true, 'saveBiPreset deve salvar em localStorage');
    const loaded = dbApi.loadBiPreset('SRA990', sch);
    assert.ok(loaded && loaded.detailCols.length === 11, 'loadBiPreset deve recuperar todas as 11 colunas configuradas');

    // buildDashboardConfig respeita biConfig sem truncar em 8 colunas
    const dashCfg = dsApi.buildDashboardConfig({
        id: 'dash_sra',
        title: 'SRA990',
        columns: cols.map((c) => c.name),
        rows: rows,
        schema: sch,
        biConfig: loaded
    });
    const tb = dashCfg.widgets.find((w) => w.id === 'tb_detail');
    assert.equal(tb.columns.length, 11, 'Detalhamento deve exibir todas as 11 colunas escolhidas no Wizard (sem corte em 8)');
    const kpiSal = dashCfg.widgets.find((w) => w.kind === 'KPI' && w.field === 'RA_SALARIO');
    assert.ok(kpiSal && kpiSal.mask.includes('R$'), 'KPI de RA_SALARIO deve usar mascara R$ configurada');
    assert.deepEqual(Array.from(dashCfg.globalFilters, (f) => f.field), ['RA_FILIAL', 'RA_SITFOLH'], 'Filtros do cabecalho devem seguir exatamente biConfig.filters');

    assert.equal(dbApi.clearBiPreset('SRA990'), true, 'clearBiPreset deve remover preset salvo');
    assert.equal(dbApi.loadBiPreset('SRA990', sch), null, 'Preset removido nao deve mais ser carregado');
});
test('Fase 21.1+ FWWebEx.Loading global, SVG lockup e integracao no carregamento de tabelas do DBStudio', async () => {
    const dbJs = await readFile(resolve(repoRoot, 'src/resource/js/fw.webex.db.studio.js'), 'utf8');
    const dbTlpp = await readDBStudioMvcBundle();
    const svgPath = resolve(repoRoot, 'src/resource/img/fwwebex_loading_lockup.svg');
    const svg = await readFile(svgPath, 'utf8');

    assert.ok(svg.includes('<svg') && svg.includes('WebEx'), 'fwwebex_loading_lockup.svg deve existir e conter marca WebEx');
    assert.ok(dbTlpp.includes('fwwebex_loading_lockup.svg'), 'WebExDBStudio TL++ deve declarar e carregar fwwebex_loading_lockup.svg');
    assert.ok(dbJs.includes('FWWebEx.Loading') || dbJs.includes('Loading.show'), 'DBStudio JS deve integrar FWWebEx.Loading');
    assert.ok(dbJs.includes('update:') || dbJs.includes('Loading.update'), 'FWWebEx.Loading deve expor update() para mensagens dinamicas');
    assert.ok(dbJs.includes('getAsset:') || dbJs.includes('getAsset('), 'FWWebEx.Loading deve expor getAsset() para identidade visual');
});

test('Fase 21.1+ Timeout personalizavel do hb.Bridge (GetHbTimeoutMs/SetHbTimeoutMs, SET_HB_TIMEOUT e seletor UI)', async () => {
    const engTlpp = await readFile(resolve(repoRoot, 'src/fw.webex/core/tools/fw.webex.db.engine.tlpp'), 'utf8');
    const dbTlpp = await readDBStudioMvcBundle();
    const dbJs = await readFile(resolve(repoRoot, 'src/resource/js/fw.webex.db.studio.js'), 'utf8');

    assert.ok(engTlpp.includes('GetHbTimeoutMs') && engTlpp.includes('SetHbTimeoutMs'), 'WebExDBEngine deve expor GetHbTimeoutMs e SetHbTimeoutMs');
    assert.ok(engTlpp.includes('TimeoutMs'), 'WebExDBEngine deve ler TimeoutMs do appserver.ini ([hbBridge])');
    assert.ok(dbTlpp.includes('SET_HB_TIMEOUT'), 'WebExDBStudio TL++ deve tratar acao SET_HB_TIMEOUT');
    assert.ok(dbJs.includes('SET_HB_TIMEOUT'), 'WebExDBStudio JS deve despachar acao SET_HB_TIMEOUT');
    assert.ok(dbJs.includes('fwwebex_dbsdu_hb_timeout'), 'WebExDBStudio JS deve persistir timeout hb.Bridge em localStorage');
});

test('Fase 21.1+ Tempo de execucao de consultas (__elapsedMs) no rodape e na Central de Mensagens', async () => {
    const dbJs = await readFile(resolve(repoRoot, 'src/resource/js/fw.webex.db.studio.js'), 'utf8');

    assert.ok(dbJs.includes('__elapsedMs'), 'sendAction do DBStudio deve medir __elapsedMs');
    assert.ok(dbJs.includes('Tempo:') || dbJs.includes('Tempo :'), 'DBStudio deve exibir tempo de execucao no rodape e no log da Central de Mensagens');
});

test('Fase 21.1+ App de producao WebExDBStudio (fw.webex.dbstudio.app.tlpp), wrapper Example 082 e 100% 7-bit ASCII em src/resource', async () => {
    const appPath = resolve(repoRoot, 'src/fw.webex/apps/fw.webex.dbstudio.app.tlpp');
    const ex082Path = resolve(repoRoot, 'src/fw.webex/tests/fw.webex.examples/082/fw.webex.example.082.tlpp');
    const appSrc = await readFile(appPath, 'utf8');
    const ex082Src = await readFile(ex082Path, 'utf8');

    assert.ok(appSrc.includes('namespace FWWebEx'), 'fw.webex.dbstudio.app.tlpp deve declarar namespace FWWebEx');
    assert.ok(appSrc.includes('U_FWWebExDBStudio'), 'fw.webex.dbstudio.app.tlpp deve expor entry point U_FWWebExDBStudio');
    assert.ok(appSrc.includes('WebExDBStudioApp') && appSrc.includes('WebExAppRunner'), 'App de producao deve usar WebExDBStudioApp e WebExAppRunner');
    assert.ok(ex082Src.includes('U_FWWebExDBStudio'), 'Example 082 deve atuar como wrapper fino delegando para U_FWWebExDBStudio');

    // Garante 100% 7-bit ASCII em todos os arquivos proprios de src/resource/js e src/resource/css
    for (const sub of ['js', 'css']) {
        const dir = resolve(repoRoot, 'src/resource', sub);
        const entries = await readdir(dir);
        for (const name of entries) {
            if (!name.startsWith('fw.webex.') || name.includes('.min.')) continue;
            const buf = await readFile(resolve(dir, name));
            for (let i = 0; i < buf.length; i++) {
                assert.ok(buf[i] <= 127, `src/resource/${sub}/${name} contem byte nao-ASCII (${buf[i]}) na posicao ${i}`);
            }
        }
    }
});
test('Fase 21.1+ Conectores (RDD) por workspace: TOP_FILES e Console SQL sem SQLite, Files exclusivo para SQLite/arquivos', async () => {
    const dbJs = await readFile(resolve(repoRoot, 'src/resource/js/fw.webex.db.studio.js'), 'utf8');
    const dbCss = await readFile(resolve(repoRoot, 'src/resource/css/fw.webex.db.studio.css'), 'utf8');

    assert.ok(dbJs.includes('data-sdu-ws-connector="files"'), 'Aba Files deve renderizar seletor proprio data-sdu-ws-connector="files"');
    assert.ok(dbJs.includes('data-sdu-ws-connector="\' + esc(ws)'), 'Abas TOP_FILES e Console SQL devem renderizar seletor proprio por workspace');
    assert.ok(dbJs.includes("getWorkspaceConnector('sql')"), 'EXEC_SQL deve usar o conector dedicado do Console SQL (sem SQLite)');
    assert.ok(dbJs.includes('fwwebex_dbsdu_top_connector') && dbJs.includes('fwwebex_dbsdu_sql_connector') && dbJs.includes('fwwebex_dbsdu_file_connector'), 'Conectores por workspace devem persistir separadamente em localStorage');
    assert.ok(dbCss.includes('.fwwebex-dbsdu-ws-conn-group') && dbCss.includes('.fwwebex-dbsdu-subtabs-sep'), 'CSS deve estilizar o grupo de conector na barra de sub-abas');

    // Header global nao deve mais conter o combo de conector
    const hdrStart = dbJs.indexOf('fwwebex-dbsdu-brand');
    const hdrEnd = dbJs.indexOf('data-sdu-toggle-sidebar', hdrStart);
    assert.ok(hdrStart > 0 && hdrEnd > hdrStart, 'Cabecalho global deve existir');
    const hdrChunk = dbJs.slice(hdrStart, hdrEnd);
    assert.ok(!hdrChunk.includes('data-sdu-connector'), 'Cabecalho global nao deve mais renderizar data-sdu-connector');
    assert.ok(!hdrChunk.includes('data-sdu-sqlite-browse'), 'Cabecalho global nao deve mais renderizar Abrir Arquivo...');
});
test('Fase 21.1+ Modo Somente Leitura / Manutencao isolado por tabela (e Console SQL), herdando padrao global', async () => {
    const dbJs = await readFile(resolve(repoRoot, 'src/resource/js/fw.webex.db.studio.js'), 'utf8');

    assert.ok(dbJs.includes('defaultAllowWrite: initDefaultWrite') && dbJs.includes('cfg.allowWrite'), 'Deve preservar defaultAllowWrite como padrao global respeitando politica de permissoes');
    assert.ok(dbJs.includes('state.defaultAllowWrite && canWriteWorkspace('), 'Nova aba de tabela deve herdar state.defaultAllowWrite filtrado pela politica');
    assert.ok(dbJs.includes('function isActiveWriteAllowed(') && dbJs.includes('function syncAllowWriteFromActiveContext('), 'Deve sincronizar allowWrite por aba/workspace');
    assert.ok(dbJs.includes('data-sdu-write-scope="table"') && !dbJs.includes('data-sdu-write-scope="sql"'), 'Botao Somente Leitura deve existir somente por tabela (nao no Console SQL)');

    // Header global nao deve mais conter o botao Somente Leitura global
    const hdrStart = dbJs.indexOf('fwwebex-dbsdu-brand');
    const hdrEnd = dbJs.indexOf('fwwebex-dbsdu-layout', hdrStart);
    assert.ok(hdrStart > 0 && hdrEnd > hdrStart, 'Cabecalho global deve existir');
    const hdrChunk = dbJs.slice(hdrStart, hdrEnd);
    assert.ok(!hdrChunk.includes('data-sdu-toggle-write'), 'Cabecalho global nao deve mais renderizar data-sdu-toggle-write');
});

test('Fase 21.1+ Motor global WebExPermissions (TL++ core + WebExControl + FWWebEx.Permissions JS + WebExDBStudio dual-layer)', async () => {
    const permTlpp = await readFile(resolve(repoRoot, 'src/fw.webex/core/tools/fw.webex.permissions.tlpp'), 'utf8');
    const ctrlTlpp = await readFile(resolve(repoRoot, 'src/fw.webex/core/control/fw.webex.control.tlpp'), 'utf8');
    const studioTlpp = await readDBStudioMvcBundle();
    const appTlpp = await readFile(resolve(repoRoot, 'src/fw.webex/apps/fw.webex.dbstudio.app.tlpp'), 'utf8');
    const pageJs = await readFile(resolve(repoRoot, 'src/resource/js/fw.webex.page.js'), 'utf8');
    const dbJs = await readFile(resolve(repoRoot, 'src/resource/js/fw.webex.db.studio.js'), 'utf8');

    // 1. Core global WebExPermissions TL++
    assert.ok(permTlpp.includes('class WebExPermissions'), 'Deve existir classe global WebExPermissions no core');
    assert.ok(permTlpp.includes('static method SetGlobal(') && permTlpp.includes('static method GetGlobal(') && permTlpp.includes('static method ResetGlobal('), 'WebExPermissions deve gerenciar politica global de sessao');
    assert.ok(permTlpp.includes('static method Preset(') && permTlpp.includes('"READONLY"') && permTlpp.includes('"ANALYST"') && permTlpp.includes('"OPERATOR"') && permTlpp.includes('"DBA"'), 'WebExPermissions deve oferecer presets READONLY, ANALYST, OPERATOR e DBA');
    assert.ok(permTlpp.includes('static method FromProtheusUser(') && permTlpp.includes('PswRet()[1][10]'), 'WebExPermissions deve integrar com grupos Protheus via PswRet');
    assert.ok(permTlpp.includes('static method IsResourceAllowed(') && permTlpp.includes('static method DenyResponse('), 'WebExPermissions deve suportar filtro por recurso e resposta padronizada de negacao');

    // 2. Heranca global em WebExControl
    assert.ok(ctrlTlpp.includes('method SetPermissions(xPolicy) class WebExControl'), 'WebExControl deve expor SetPermissions');
    assert.ok(ctrlTlpp.includes('method GetPermissions() class WebExControl') && ctrlTlpp.includes('method Can(cPermission,lDefault) class WebExControl'), 'WebExControl deve expor GetPermissions e Can');
    assert.ok(ctrlTlpp.includes('method SetRequiredPermission(cPermission,cMode) class WebExControl') && ctrlTlpp.includes('data-webex-perm'), 'WebExControl deve suportar permissao declarativa com hide/disable no RenderHTML');

    // 3. WebExDBStudio herda WebExControl e permite overrides proprios + enforcement server-side
    assert.ok(studioTlpp.includes('method SetPermissions(xPolicy) class WebExDBStudio') && studioTlpp.includes('method GetDBStudioPermissions() class WebExDBStudio'), 'WebExDBStudio deve herdar e especializar SetPermissions/GetDBStudioPermissions');
    assert.ok(studioTlpp.includes('method IsTableAllowed(cTable) class WebExDBStudio') && studioTlpp.includes('method IsConnectorAllowed(cConnector) class WebExDBStudio') && studioTlpp.includes('method IsDmlSql(cSql) class WebExDBStudio'), 'WebExDBStudio deve validar tabelas, conectores e DML server-side');
    assert.ok(studioTlpp.includes('jCfg["permissions"]') && studioTlpp.includes('jCfg["globalPermissions"]'), 'WebExDBStudio:RenderHTML deve enviar permissions e globalPermissions ao frontend');
    assert.ok(appTlpp.includes('xPermissions as variant') && appTlpp.includes('oStudio:SetPermissions(xPermissions)'), 'U_FWWebExDBStudio e WebExDBStudioApp:Run devem aceitar 4o parametro xPermissions');

    // 4. Runtime JS global FWWebEx.Permissions em fw.webex.page.js
    const listeners = {};
    const ctx = {
        window: {},
        document: {
            readyState: 'loading',
            addEventListener: (ev, fn) => { listeners[ev] = fn; },
            dispatchEvent: () => {},
            querySelectorAll: () => []
        },
        CustomEvent: class CustomEvent { constructor(t, d) { this.type = t; this.detail = d?.detail; } },
        setTimeout: unrefSetTimeout, clearTimeout, Promise, Array, Object, String, Number, Math, JSON, Map, Set, RegExp
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.runInNewContext(pageJs, ctx);

    assert.ok(ctx.FWWebEx && ctx.FWWebEx.Permissions, 'fw.webex.page.js deve expor FWWebEx.Permissions globalmente');
    const P = ctx.FWWebEx.Permissions;
    P.setPolicy({
        browse: { view: true, delete: false },
        dbStudio: {
            topFiles: { enabled: true, allowWrite: false, pack: false },
            sqlConsole: { enabled: true, select: true, allowDml: false }
        }
    });
    assert.equal(P.can('browse.view'), true);
    assert.equal(P.can('browse.delete'), false);
    assert.equal(P.can('dbStudio.topFiles.pack'), false);
    assert.equal(P.can('dbStudio.sqlConsole.select'), true);
    assert.equal(P.can('dbStudio.sqlConsole.allowDml'), false);
    assert.equal(P.canAny(['dbStudio.topFiles.pack', 'dbStudio.sqlConsole.select']), true);
    assert.equal(P.canAll(['dbStudio.topFiles.enabled', 'dbStudio.sqlConsole.allowDml']), false);
    assert.equal(P.isResourceAllowed('SA1990', ['SA1*', 'SB1*'], ['SX*']), true);
    assert.equal(P.isResourceAllowed('SX2990', ['*'], ['SX*']), false, 'blockedTables deve ter precedencia sobre allowedTables');
    assert.equal(P.isResourceAllowed('SC5990', ['SA1*', 'SB1*'], []), false);

    // 5. UI gating em fw.webex.db.studio.js
    assert.ok(dbJs.includes('function canPerm(') && dbJs.includes('function isTablePermitted(') && dbJs.includes('function isConnectorPermitted(') && dbJs.includes('function canWriteWorkspace('), 'fw.webex.db.studio.js deve aplicar helpers de permissao na UI');
    assert.ok(dbJs.includes('Somente Leitura (Bloqueado)'), 'Botao Somente Leitura deve indicar estado bloqueado quando politica negar escrita');
});

// ---------------------------------------------------------------------------
// Test 57: Suite de Apps de Producao (DataStudio, FileConverter, LabelStudio,
// Import, PictureLab) + Wrappers (081, 079, 068, 031, 032) + BI Wizard 3 passos
// ---------------------------------------------------------------------------
test("57. Production Apps Suite (DataStudio, FileConverter, LabelStudio, Import, PictureLab) + Wrappers + DataStudio BI Wizard", async () => {
    const dsApp  = await readFile(resolve(repoRoot, "src/fw.webex/apps/fw.webex.datastudio.app.tlpp"), "utf8");
    const fcApp  = await readFile(resolve(repoRoot, "src/fw.webex/apps/fw.webex.fileconverter.app.tlpp"), "utf8");
    const lsApp  = await readFile(resolve(repoRoot, "src/fw.webex/apps/fw.webex.labelstudio.app.tlpp"), "utf8");
    const imApp  = await readFile(resolve(repoRoot, "src/fw.webex/apps/fw.webex.import.app.tlpp"), "utf8");
    const plApp  = await readFile(resolve(repoRoot, "src/fw.webex/apps/fw.webex.picturelab.app.tlpp"), "utf8");

    const ex081  = await readFile(resolve(repoRoot, "src/fw.webex/tests/fw.webex.examples/081/fw.webex.example.081.tlpp"), "utf8");
    const ex079  = await readFile(resolve(repoRoot, "src/fw.webex/tests/fw.webex.examples/079/fw.webex.example.079.tlpp"), "utf8");
    const ex068  = await readFile(resolve(repoRoot, "src/fw.webex/tests/fw.webex.examples/068/fw.webex.example.068.tlpp"), "utf8");
    const ex031  = await readFile(resolve(repoRoot, "src/fw.webex/tests/fw.webex.examples/031/fw.webex.example.031.tlpp"), "utf8");
    const ex032  = await readFile(resolve(repoRoot, "src/fw.webex/tests/fw.webex.examples/032/fw.webex.example.032.tlpp"), "utf8");

    const dsTlpp = await readDataStudioMvcBundle();
    const dsJs   = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.data.studio.js"), "utf8");
    const pTlpp  = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.permissions.tlpp"), "utf8");

    const lsView = await readFile(resolve(repoRoot, "src/fw.webex/mvc/labelstudio/view/fw.webex.label.studio.view.tlpp"), "utf8");
    const plView = await readFile(resolve(repoRoot, "src/fw.webex/mvc/picturelab/view/fw.webex.picture.lab.view.tlpp"), "utf8");

    // 1. Entry points e classes de producao em src/fw.webex/apps/
    assert.ok(dsApp.includes("procedure U_FWWebExDataStudio(") && dsApp.includes("class WebExDataStudioApp from ClassBase") && (dsApp.includes("WebExAppRunner():Run(") || dsApp.includes("WebExAppRunner():Execute(")), "fw.webex.datastudio.app.tlpp deve expor U_FWWebExDataStudio e WebExDataStudioApp");
    assert.ok(fcApp.includes("procedure U_FWWebExFileConverter(") && fcApp.includes("class WebExFileConverterApp from ClassBase") && (fcApp.includes("WebExAppRunner():Run(") || fcApp.includes("WebExAppRunner():Execute(")), "fw.webex.fileconverter.app.tlpp deve expor U_FWWebExFileConverter e WebExFileConverterApp");
    assert.ok(lsApp.includes("procedure U_FWWebExLabelStudio(") && lsApp.includes("class WebExLabelStudioApp from ClassBase") && (lsApp + "\n" + lsView).includes("WebExTabs():New("), "fw.webex.labelstudio.app.tlpp deve unificar Designer e Generator em WebExTabs");
    assert.ok(imApp.includes("procedure U_FWWebExImport(") && imApp.includes("class WebExImportApp from ClassBase") && imApp.includes("FWSX3Util():GetAllFields("), "fw.webex.import.app.tlpp deve expor importador universal SX3");
    assert.ok(plApp.includes("procedure U_FWWebExPictureLab(") && plApp.includes("class WebExPictureLabApp from ClassBase") && (plApp + "\n" + plView).includes('WebExFormViewStruct():New("PIC")'), "fw.webex.picturelab.app.tlpp deve expor o Laboratorio de Pictures SX3");

    // 2. Nenhum paramtype ... as variant nos novos apps
    for (const [name, content] of [["datastudio", dsApp], ["fileconverter", fcApp], ["labelstudio", lsApp], ["import", imApp], ["picturelab", plApp]]) {
        assert.ok(!/paramtype\s+\d+\s+var\s+\w+\s+as\s+variant/i.test(content), `${name}.app.tlpp nao pode usar paramtype ... as variant`);
    }

    // 3. Exemplos convertidos em wrappers delegando para os apps de producao
    assert.ok(ex081.includes("FWWebEx.U_FWWebExDataStudio("), "Example 081 deve delegar para FWWebEx.U_FWWebExDataStudio");
    assert.ok(ex079.includes("FWWebEx.U_FWWebExFileConverter("), "Example 079 deve delegar para FWWebEx.U_FWWebExFileConverter");
    assert.ok(ex068.includes("FWWebEx.U_FWWebExPictureLab("), "Example 068 deve delegar para FWWebEx.U_FWWebExPictureLab");
    assert.ok(ex031.includes('FWWebEx.U_FWWebExLabelStudio("DESIGNER"') && ex031.includes("GetLayoutJSON()"), "Example 031 deve delegar para U_FWWebExLabelStudio(DESIGNER) mantendo dados demo");
    assert.ok(ex032.includes('FWWebEx.U_FWWebExLabelStudio("GENERATOR"') && ex032.includes("GetLayoutJSON()"), "Example 032 deve delegar para U_FWWebExLabelStudio(GENERATOR) mantendo dados demo");

    // 4. WebExDataStudio: Wizard BI 3 passos, GroupGrid, Pivot, Loading e Permissoes
    assert.ok(dsTlpp.includes("method SetMode(") && dsTlpp.includes("method SetPermissions(") && dsTlpp.includes("fw.webex.group.grid.js") && dsTlpp.includes("fw.webex.pivot.js"), "fw.webex.data.studio.tlpp deve suportar SetMode, SetPermissions, GroupGrid e Pivot");
    assert.ok(dsJs.includes("fwwebex_datastudio_bi_cfg_") && dsJs.includes("1. Metricas") && dsJs.includes("2. Dimensoes") && dsJs.includes("3. Colunas") && dsJs.includes("Agrupar (GroupGrid)") && dsJs.includes("Pivot (Dinamica)") && dsJs.includes("root.Loading.show("), "fw.webex.data.studio.js deve incluir Wizard BI 3 passos com localStorage, GroupGrid, Pivot e FWWebEx.Loading");

    // 5. WebExPermissions: secoes dataStudio, fileConverter, labelStudio e import
    assert.ok(pTlpp.includes('jPolicy["dataStudio"]') && pTlpp.includes('jPolicy["fileConverter"]') && pTlpp.includes('jPolicy["labelStudio"]') && pTlpp.includes('jPolicy["import"]'), "fw.webex.permissions.tlpp deve declarar secoes default para todos os novos apps");

    // 6. WebExTabs: ativar uma aba posterior deve desativar as anteriores + SetActiveTab + fallback offline
    const tabsTlpp = await readFile(resolve(repoRoot, "src/fw.webex/core/component/fw.webex.tabs.tlpp"), "utf8");
    assert.ok(
        tabsTlpp.includes('oPrevBtn:DelClass("active")') &&
        tabsTlpp.includes('oPrevPane:DelClass("show")') &&
        tabsTlpp.includes('method SetActiveTab(') &&
        tabsTlpp.includes('fwwebex_core_tabs_script'),
        "fw.webex.tabs.tlpp deve desativar abas anteriores ao ativar nova aba e expor SetActiveTab + script fallback"
    );

    // 7. WebExBrowse / WebExMarkBrowse: colunas de legenda e check devem permanecer compactas
    const brwTlpp = await readFile(resolve(repoRoot, "src/fw.webex/contrib/fw.webex.totvs.features/fw.webex.totvs.feature.browse.tlpp"), "utf8");
    const brwCss  = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.browse.css"), "utf8");
    assert.ok(
        brwTlpp.includes("fwwebex-legend-col") &&
        brwCss.includes("th.fwwebex-mark-col") &&
        brwCss.includes("th.fwwebex-legend-col") &&
        brwCss.includes("max-width: 44px"),
        "WebExBrowse/WebExMarkBrowse devem travar largura compacta das colunas de check e legenda"
    );
});

test("58. Hardening Apps & Release Patch (NX-029 / NX-016): apps desacoplados de FWExampleTools e makepatch.lst sincronizado", async () => {
    const appFiles = [
        "src/fw.webex/apps/fw.webex.dbstudio.app.tlpp",
        "src/fw.webex/apps/fw.webex.datastudio.app.tlpp",
        "src/fw.webex/apps/fw.webex.fileconverter.app.tlpp",
        "src/fw.webex/apps/fw.webex.labelstudio.app.tlpp",
        "src/fw.webex/apps/fw.webex.import.app.tlpp",
        "src/fw.webex/apps/fw.webex.picturelab.app.tlpp"
    ];
    for (const rel of appFiles) {
        const src = await readFile(resolve(repoRoot, rel), "utf8");
        assert.ok(!src.includes("FWExampleTools"), `${rel} nao deve referenciar FWExampleTools (usar WebExAppRunner)`);
        assert.ok((src.includes("WebExAppRunner():Run(") || (src.includes("WebExAppRunner():Execute(") && src.includes("WebExAppRunner():ShowHtml("))), `${rel} deve usar WebExAppRunner():Execute e WebExAppRunner():ShowHtml`);
    }

    const extTxt = await readFile(resolve(repoRoot, "bin/patches/ext.txt"), "utf8");
    assert.ok(extTxt.includes("*.CSS") && extTxt.includes("*.SVG") && extTxt.includes("*.JS") && !extTxt.includes("**.JPEG"), "bin/patches/ext.txt deve incluir *.CSS, *.SVG, *.JS e sem typo **.JPEG");

    const lst = await readFile(resolve(repoRoot, "bin/patches/makepatch.lst"), "utf8");
    for (const required of [
        "fw.webex.dbstudio.app.tlpp;",
        "fw.webex.datastudio.app.tlpp;",
        "fw.webex.fileconverter.app.tlpp;",
        "fw.webex.labelstudio.app.tlpp;",
        "fw.webex.import.app.tlpp;",
        "fw.webex.picturelab.app.tlpp;",
        "fw.webex.permissions.tlpp;",
        "fw.webex.tabs.js;",
        "fw.webex.browse.css;",
        "fwwebex_loading_lockup.svg;"
    ]) {
        assert.ok(lst.includes(required), `bin/patches/makepatch.lst deve conter ${required}`);
    }

    // Logo hexagonal FWWebEx padronizado em todos os apps de producao
    for (const branded of [
        "src/resource/js/fw.webex.db.studio.js",
        "src/resource/js/fw.webex.data.studio.js",
        "src/resource/js/fw.webex.file.converter.js",
        "src/resource/js/fw.webex.import.wizard.js",
        "src/fw.webex/mvc/labelstudio/view/fw.webex.label.studio.view.tlpp",
        "src/fw.webex/mvc/picturelab/view/fw.webex.picture.lab.view.tlpp"
    ]) {
        const bSrc = await readFile(resolve(repoRoot, branded), "utf8");
        assert.ok(bSrc.includes('aria-label="FWWebEx"') && bSrc.includes(">FW</text>"), `${branded} deve exibir o logo hexagonal padrao FWWebEx`);
    }

    // Sincronismo entre WebExDataStudio:GetRequiredResources() e TestDataStudioResources
    const dsTlpp = await readDataStudioMvcBundle();
    const entSuite = await readFile(resolve(repoRoot, "src/fw.webex/tests/fw.webex.testsuite/suites/fw.webex.suite.enterprise.tlpp"), "utf8");
    const dsResCount = (dsTlpp.match(/aAdd\(aRes,/g) || []).length;
    assert.ok(
        entSuite.includes(`Len(aReq) == ${dsResCount}`),
        `fw.webex.suite.enterprise.tlpp deve validar exatamente ${dsResCount} resources em TestDataStudioResources`
    );
});

test("59. FWWebEx Games Arcade MVC (Game 15, SapuReCa, Sudoku & Hub): runtimes JS, TWebChannel, estrutura MVC TL++ e resources portados", async () => {
    const mvcFiles = [
        "src/fw.webex/extras/games/fw.webex.games.hub.tlpp",
        "src/fw.webex/extras/games/game15/fw.webex.game15.app.tlpp",
        "src/fw.webex/extras/games/game15/mvc/fw.webex.game15.model.tlpp",
        "src/fw.webex/extras/games/game15/mvc/fw.webex.game15.controller.tlpp",
        "src/fw.webex/extras/games/game15/mvc/fw.webex.game15.view.tlpp",
        "src/fw.webex/extras/games/sapureca/fw.webex.sapureca.app.tlpp",
        "src/fw.webex/extras/games/sapureca/mvc/fw.webex.sapureca.model.tlpp",
        "src/fw.webex/extras/games/sapureca/mvc/fw.webex.sapureca.controller.tlpp",
        "src/fw.webex/extras/games/sapureca/mvc/fw.webex.sapureca.view.tlpp",
        "src/fw.webex/extras/games/sudoku/fw.webex.sudoku.app.tlpp",
        "src/fw.webex/extras/games/sudoku/mvc/fw.webex.sudoku.model.tlpp",
        "src/fw.webex/extras/games/sudoku/mvc/fw.webex.sudoku.controller.tlpp",
        "src/fw.webex/extras/games/sudoku/mvc/fw.webex.sudoku.view.tlpp"
    ];

    for (const rel of mvcFiles) {
        const content = await readFile(resolve(repoRoot, rel), "utf8");
        assert.ok(content.length > 200, `${rel} deve existir e conter implementacao TL++`);
        assert.ok(!content.includes("FWExampleTools"), `${rel} nao deve depender de FWExampleTools`);
        const maxLine = Math.max(...content.split(/\r?\n/).map((l) => Buffer.byteLength(l, "utf8")));
        assert.ok(maxLine <= 4096, `${rel} respeita limite de 4096 bytes/linha`);
    }

    // Example 000 registra Games\FWWebEx ao lado de Games\TLPPGames
    const ex000 = await readFile(resolve(repoRoot, "src/fw.webex/tests/fw.webex.examples/000/fw.webex.example.000.tlpp"), "utf8");
    assert.ok(ex000.includes("FWWebExGames(@jFWWebExExamples[\"Games\"])") && ex000.includes("FWWebEx.U_FWWebExGames"));

    // Hub usa WebExTabs, WebExAppRunner e logo hexagonal FWWebEx
    const hubSrc = await readFile(resolve(repoRoot, "src/fw.webex/extras/games/fw.webex.games.hub.tlpp"), "utf8");
    assert.ok(hubSrc.includes("WebExTabs():New") && hubSrc.includes("WebExAppRunner():ShowHtml") && hubSrc.includes('aria-label="FWWebEx"'));

    // Controllers registram rotas no WebExCustomDispatcher
    for (const [ctrlRel, evt] of [
        ["src/fw.webex/extras/games/game15/mvc/fw.webex.game15.controller.tlpp", "FWWEBEX_GAME15_ACTION"],
        ["src/fw.webex/extras/games/sapureca/mvc/fw.webex.sapureca.controller.tlpp", "FWWEBEX_SAPURECA_ACTION"],
        ["src/fw.webex/extras/games/sudoku/mvc/fw.webex.sudoku.controller.tlpp", "FWWEBEX_SUDOKU_ACTION"]
    ]) {
        const cSrc = await readFile(resolve(repoRoot, ctrlRel), "utf8");
        assert.ok(cSrc.includes("WebExCustomDispatcher():RegisterRoute") && cSrc.includes(evt), `${ctrlRel} deve registrar ${evt}`);
    }

    // Resources portados existem
    for (const assetRel of [
        "src/resource/css/fw.webex.games.css",
        "src/resource/js/fw.webex.game15.js",
        "src/resource/js/fw.webex.sapureca.js",
        "src/resource/js/fw.webex.sudoku.js",
        "src/resource/games/game15/game15_b01_dark.png",
        "src/resource/games/sapureca/pantano.jpg",
        "src/resource/games/sapureca/sapu_j1.gif",
        "src/resource/games/sapureca/sapo.wav"
    ]) {
        const buf = await readFile(resolve(repoRoot, assetRel));
        assert.ok(buf.length > 0, `Resource portado ${assetRel} deve existir`);
    }

    // Executa os 3 runtimes JS em sandbox VM com stub de DOM + TWebChannel
    const sentEvents = [];
    const makeEl = (id) => ({
        id,
        isConnected: true,
        innerHTML: "",
        querySelector: () => null,
        querySelectorAll: () => []
    });
    const hostMap = {
        g15_host: makeEl("g15_host"),
        sapu_host: makeEl("sapu_host"),
        sud_host: makeEl("sud_host")
    };
    const sandbox = {
        console,
        setTimeout: unrefSetTimeout,
        clearTimeout,
        setInterval: () => 1,
        clearInterval: () => {},
        Date,
        Math,
        JSON,
        Promise,
        Array,
        Object,
        String,
        Number,
        parseInt,
        document: {
            getElementById: (id) => hostMap[id] || null,
            addEventListener: () => {},
            removeEventListener: () => {}
        },
        FWWebEx: {
            TWebChannel: {
                send: (evt, payload) => { sentEvents.push({ evt, payload: JSON.parse(payload) }); },
                onAdvplToJs: () => () => {}
            }
        }
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    const ctx = vm.createContext(sandbox);

    for (const jsRel of [
        "src/resource/js/fw.webex.game15.js",
        "src/resource/js/fw.webex.sapureca.js",
        "src/resource/js/fw.webex.sudoku.js"
    ]) {
        const code = await readFile(resolve(repoRoot, jsRel), "utf8");
        assert.ok(code.includes('aria-label="FWWebEx"') && code.includes(">FW</text>"), `${jsRel} deve conter logo hexagonal FWWebEx`);
        vm.runInContext(code, ctx, { filename: jsRel });
    }

    // 1) Game 15: movimento valido vence tabuleiro quase resolvido e dispara TWebChannel
    const g15 = sandbox.FWWebEx.Game15.mount("g15_host", {
        targetId: "g15_host",
        board: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 0, 15]
    });
    assert.equal(g15.getState().solved, false);
    g15.moveTile(15);
    assert.equal(g15.getState().solved, true, "Game 15 deve detectar vitoria ao mover peca 15");
    assert.equal(g15.getState().moves, 1);
    assert.ok(sentEvents.some((e) => e.evt === "FWWEBEX_GAME15_ACTION" && e.payload.op === "MOVE"));
    g15.destroy();

    // 2) SapuReCa: sequencia classica de 15 saltos resolve o tabuleiro completamente
    const sapu = sandbox.FWWebEx.SapuReca.mount("sapu_host", { targetId: "sapu_host" });
    const winSeq = [2, 4, 5, 3, 1, 0, 2, 4, 6, 5, 3, 1, 2, 4, 3];
    for (const idx of winSeq) {
        assert.equal(sapu.moveFrog(idx), true, `Salto valido na pedra ${idx + 1}`);
    }
    assert.equal(sapu.getState().solved, true, "SapuReCa deve vencer em 15 saltos");
    assert.equal(sapu.getState().moves, 15);
    assert.ok(sentEvents.some((e) => e.evt === "FWWEBEX_SAPURECA_ACTION" && e.payload.op === "MOVE"));
    sapu.destroy();

    // 3) Sudoku: gera tabuleiro valido, aplica dica e resolve via solveBoard()
    const sud = sandbox.FWWebEx.Sudoku.mount("sud_host", { targetId: "sud_host", level: 2 });
    assert.equal(sud.getState().solved, false);
    sud.requestHint();
    sud.solveBoard();
    await new Promise((r) => setTimeout(r, 10));
    assert.ok(sentEvents.some((e) => e.evt === "FWWEBEX_SUDOKU_ACTION" && e.payload.op === "SOLVE"));
    sud.destroy();
});

test("60. FWWebEx Pac-Man MVC (naldodj-html5-pacman): TL++ MVC, DBFCDX Top 10, Web Audio, Hub, Example 000 e contraste claro", async () => {
    const pacModel = await readFile(resolve(repoRoot, "src/fw.webex/extras/games/pacman/mvc/fw.webex.pacman.model.tlpp"), "utf8");
    const pacCtrl  = await readFile(resolve(repoRoot, "src/fw.webex/extras/games/pacman/mvc/fw.webex.pacman.controller.tlpp"), "utf8");
    const pacView  = await readFile(resolve(repoRoot, "src/fw.webex/extras/games/pacman/mvc/fw.webex.pacman.view.tlpp"), "utf8");
    const pacApp   = await readFile(resolve(repoRoot, "src/fw.webex/extras/games/pacman/fw.webex.pacman.app.tlpp"), "utf8");
    const pacJS    = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.pacman.js"), "utf8");
    const gamesCSS = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.games.css"), "utf8");
    const hubSrc   = await readFile(resolve(repoRoot, "src/fw.webex/extras/games/fw.webex.games.hub.tlpp"), "utf8");
    const ex0Src   = await readFile(resolve(repoRoot, "src/fw.webex/tests/fw.webex.examples/000/fw.webex.example.000.tlpp"), "utf8");

    assert.match(pacModel, /class WebExPacManModel from ClassBase/);
    assert.match(pacModel, /DBFCDX/);
    assert.match(pacModel, /FreeObj\(@oErr\)/);
    assert.match(pacCtrl, /FWWEBEX_PACMAN_ACTION/);
    assert.match(pacCtrl, /FWWEBEX_PACMAN_RESULT/);
    assert.match(pacView, /fw\.webex\.pacman\.js/);
    assert.match(pacApp, /procedure U_FWWebExPacMan/);
    assert.match(hubSrc, /WebExPacManController/);
    assert.match(hubSrc, /tab_pacman/);
    assert.match(ex0Src, /FWWebEx\.U_FWWebExPacMan/);
    assert.match(gamesCSS, /is-pacman-arcade/);
    assert.match(gamesCSS, /html:not\(\[data-bs-theme="dark"\]\)[\s\S]*fwwebex-game-pill/);

    const host = {
        id: "pac_test_host",
        innerHTML: "",
        isConnected: true,
        listeners: {},
        addEventListener(ev, fn) { this.listeners[ev] = fn; },
        querySelector() { return null; }
    };
    const sent = [];
    const ctx = {
        window: {},
        globalThis: {},
        document: {
            hidden: false,
            getElementById(id) { return id === "pac_test_host" ? host : null; },
            addEventListener() {},
            removeEventListener() {}
        },
        FWWebEx: {
            TWebChannel: {
                sendToAdvPL(action, payload) { sent.push({ action, payload }); },
                onAdvPLToJS() {}
            }
        },
        setInterval() { return 1; },
        clearInterval() {}
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.runInNewContext(pacJS, ctx);
    assert.equal(typeof ctx.FWWebEx.PacMan.mount, "function");
    const inst = ctx.FWWebEx.PacMan.mount("pac_test_host", { player: "NALDO", highScore: 1200, top10: [] });
    assert.ok(inst && typeof inst.startNewGame === "function");
    assert.ok(host.innerHTML.includes("fwwebex-pacman-canvas"));
    assert.ok(sent.some(s => s.action === "FWWEBEX_PACMAN_ACTION"));
    inst.destroy();
});
test("61. Hardening Core Escaping & Sanitizacao (NX-019): WebExEscape TL++, FWWebEx.Safe JS e delegacao nos runtimes", async () => {
    const escTlpp = await readFile(resolve(repoRoot, "src/fw.webex/core/control/fw.webex.escape.tlpp"), "utf8");
    const pageJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.page.js"), "utf8");

    assert.match(escTlpp, /class WebExEscape/);
    assert.match(escTlpp, /static method Html\(/);
    assert.match(escTlpp, /static method Attr\(/);
    assert.match(escTlpp, /static method JsString\(/);
    assert.match(escTlpp, /static method Url\(/);
    assert.match(escTlpp, /static method StripTags\(/);
    assert.match(escTlpp, /javascript:/i);
    assert.match(escTlpp, /data:image\//i);

    const safeStart = pageJS.indexOf("FWWebEx.Safe = (() => {");
    const safeEnd = pageJS.indexOf("FWWebEx.Lifecycle = (() => {");
    assert.ok(safeStart > 0 && safeEnd > safeStart, "fw.webex.page.js deve definir FWWebEx.Safe antes de FWWebEx.Lifecycle");
    const safeSlice = pageJS.slice(safeStart, safeEnd);

    const ctx = { window: {}, FWWebEx: {} };
    ctx.window = ctx;
    vm.runInNewContext(safeSlice, ctx);

    const Safe = ctx.FWWebEx.Safe;
    assert.equal(Safe.escHtml('<script>"a" & \'b\'</script>'), '&lt;script&gt;&quot;a&quot; &amp; &#39;b&#39;&lt;/script&gt;');
    assert.equal(Safe.escAttr("a`b\rc\nd\te"), "a&#96;b&#13;c&#10;d&#9;e");
    assert.equal(Safe.escJs("a'b\"c</script>\n"), "a\\'b\\\"c<\\/script>\\n");
    assert.equal(Safe.safeUrl("javascript:alert(1)"), "");
    assert.equal(Safe.safeUrl("  JaVa\tScRiPt:alert(1) "), "");
    assert.equal(Safe.safeUrl("data:text/html,<script>1</script>"), "");
    assert.equal(Safe.safeUrl("https://totvs.com/protheus"), "https://totvs.com/protheus");
    assert.equal(Safe.safeUrl("data:image/png;base64,AAAA"), "data:image/png;base64,AAAA");

    const dirty = '<div onclick="evil()"><script>alert(1)</script><iframe src="x"></iframe><a href="javascript:alert(2)">x</a><p>ok</p></div>';
    const clean = Safe.sanitizeHtml(dirty);
    assert.ok(!clean.includes("<script"), "sanitizeHtml deve remover <script>");
    assert.ok(!clean.includes("<iframe"), "sanitizeHtml deve remover <iframe>");
    assert.ok(!/onclick=/i.test(clean), "sanitizeHtml deve remover event handlers inline");
    assert.ok(!/javascript:/i.test(clean), "sanitizeHtml deve neutralizar href javascript:");
    assert.ok(clean.includes("<p>ok</p>"), "sanitizeHtml deve preservar markup seguro");

    // Todos os principais runtimes delegam para FWWebEx.Safe
    for (const rel of [
        "src/resource/js/fw.webex.browse.js",
        "src/resource/js/fw.webex.form.view.js",
        "src/resource/js/fw.webex.group.grid.js",
        "src/resource/js/fw.webex.dashboard.js",
        "src/resource/js/fw.webex.db.studio.js",
        "src/resource/js/fw.webex.report.js",
        "src/resource/js/fw.webex.import.wizard.js",
        "src/resource/js/fw.webex.file.converter.js",
        "src/resource/js/fw.webex.pacman.js"
    ]) {
        const s = await readFile(resolve(repoRoot, rel), "utf8");
        assert.ok(s.includes("FWWebEx.Safe"), `${rel} deve delegar escape HTML para FWWebEx.Safe`);
    }
});

test("62. Core Tab Lifecycle & Focus Mode (NX-035): FWWebEx.Lifecycle, FWWebEx.FocusMode, evento fwwebex:tab-change e CSS utilitario", async () => {
    const pageJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.page.js"), "utf8");
    const tabsJS = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.tabs.js"), "utf8");
    const themeCSS = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.page.theme.css"), "utf8");

    assert.ok(tabsJS.includes("fwwebex:tab-change"), "fw.webex.tabs.js deve emitir evento fwwebex:tab-change");
    assert.ok(themeCSS.includes(".fwwebex-focus-layout") && themeCSS.includes(".fwwebex-focus-side"), "fw.webex.page.theme.css deve incluir classes utilitarias do Focus Mode");

    for (const rel of [
        "src/resource/js/fw.webex.game15.js",
        "src/resource/js/fw.webex.sapureca.js",
        "src/resource/js/fw.webex.sudoku.js",
        "src/resource/js/fw.webex.pacman.js"
    ]) {
        const g = await readFile(resolve(repoRoot, rel), "utf8");
        assert.ok(g.includes("FWWebEx.Lifecycle.isHostVisible"), `${rel} deve delegar visibilidade de aba para FWWebEx.Lifecycle`);
    }

    const lifeStart = pageJS.indexOf("FWWebEx.Lifecycle = (() => {");
    const lifeEnd = pageJS.indexOf("/***********************************************************************\n* FWWebEx.Events");
    assert.ok(lifeStart > 0 && lifeEnd > lifeStart, "fw.webex.page.js deve expor FWWebEx.Lifecycle e FWWebEx.FocusMode");
    const slice = pageJS.slice(lifeStart, lifeEnd);

    const listeners = {};
    const store = {};
    const makeClassList = (initial = []) => {
        const set = new Set(initial);
        return {
            contains: (c) => set.has(c),
            add: (c) => set.add(c),
            remove: (c) => set.delete(c),
            toggle: (c, force) => {
                if (typeof force === "boolean") { if (force) set.add(c); else set.delete(c); return force; }
                if (set.has(c)) { set.delete(c); return false; }
                set.add(c); return true;
            }
        };
    };

    const tabPane = { nodeType: 1, hidden: false, classList: makeClassList(["tab-pane", "active"]), style: {}, parentElement: null };
    const host = { nodeType: 1, isConnected: true, hidden: false, classList: makeClassList(["fwwebex-focus-layout"]), style: {}, parentElement: tabPane };
    const btn = { textContent: "", attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(e, fn) { this._click = fn; }, removeEventListener() { this._click = null; } };

    const ctx = {
        window: {},
        FWWebEx: {},
        localStorage: {
            getItem: (k) => (k in store ? store[k] : null),
            setItem: (k, v) => { store[k] = String(v); }
        },
        document: {
            hidden: false,
            addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
            removeEventListener(ev, fn) { listeners[ev] = (listeners[ev] || []).filter((f) => f !== fn); }
        }
    };
    ctx.window = ctx;
    vm.runInNewContext(slice, ctx);

    // Lifecycle visibility transitions
    assert.equal(ctx.FWWebEx.Lifecycle.isHostVisible(host), true);
    let visEvents = [];
    const unsub = ctx.FWWebEx.Lifecycle.onVisibilityChange(host, (v) => visEvents.push(v));
    tabPane.classList.remove("active");
    (listeners["fwwebex:tab-change"] || []).forEach((fn) => fn());
    assert.equal(ctx.FWWebEx.Lifecycle.isHostVisible(host), false);
    assert.deepEqual(visEvents, [false]);
    tabPane.classList.add("active");
    (listeners["fwwebex:tab-change"] || []).forEach((fn) => fn());
    assert.equal(ctx.FWWebEx.Lifecycle.isHostVisible(host), true);
    assert.deepEqual(visEvents, [false, true]);
    unsub();

    // FocusMode toggle, persistence, shortcut P, input guard & hidden-tab isolation
    let focusChanges = [];
    const fm = ctx.FWWebEx.FocusMode.attach({
        host,
        button: btn,
        storageKey: "fwwebex_test_focus",
        shortcutKey: "p",
        onChange: (a) => focusChanges.push(a)
    });
    assert.equal(fm.isActive(), false);
    assert.equal(btn.textContent, "Ocultar Painel");
    assert.equal(btn.attrs["aria-pressed"], "false");

    // Shortcut 'p' toggles active when host is visible
    (listeners["keydown"] || []).forEach((fn) => fn({ key: "p", target: { tagName: "DIV" }, preventDefault() {} }));
    assert.equal(fm.isActive(), true);
    assert.equal(host.classList.contains("is-focus-mode"), true);
    assert.equal(btn.textContent, "Mostrar Painel");
    assert.equal(store["fwwebex_test_focus"], "1");

    // Shortcut ignored inside INPUT
    (listeners["keydown"] || []).forEach((fn) => fn({ key: "p", target: { tagName: "INPUT" }, preventDefault() {} }));
    assert.equal(fm.isActive(), true);

    // Shortcut ignored when tab is hidden
    tabPane.classList.remove("active");
    (listeners["keydown"] || []).forEach((fn) => fn({ key: "p", target: { tagName: "DIV" }, preventDefault() {} }));
    assert.equal(fm.isActive(), true);
    assert.deepEqual(focusChanges, [true]);
    fm.destroy();
});
// ---------------------------------------------------------------------------
// 63) Fase 21.3 (NX-032): WebExDBStudio ETL, Diff Multi-Conector & Lote .ZIP
// ---------------------------------------------------------------------------
test("63. Fase 21.3 (NX-032): WebExDBStudio ETL (Auto-Match, Diff, Sync SQL, Batch .ZIP) e BatchImport TL++", async () => {
    const engineSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.db.engine.tlpp"), "utf8");
    const studioSrc = await readDBStudioMvcBundle();
    const studioJs = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.js"), "utf8");
    const etlJs = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.etl.js"), "utf8");
    const etlCss = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.db.studio.etl.css"), "utf8");

    // Backend TL++ contracts
    assert.match(engineSrc, /public method BatchImport\s*\(\s*jParams as json\s*\)\s*as json/i);
    assert.match(engineSrc, /::__LogAudit\s*\(\s*"BATCH_IMPORT"/);
    assert.match(studioSrc, /"fw\.webex\.import\.parsers\.js"/);
    assert.match(studioSrc, /"fw\.webex\.db\.studio\.etl\.js"/);
    assert.match(studioSrc, /"fw\.webex\.db\.studio\.etl\.css"/);
    assert.match(studioSrc, /case\s*\(\s*cAction\s*==\s*(?:"BATCH_IMPORT"|FWWEBEX_DBSTUDIO_ACT_BATCH_IMPORT)\s*\)/);
    assert.match(studioJs, /data-sdu-etl-import/);
    assert.match(studioJs, /data-sdu-etl-diff/);
    assert.match(studioJs, /data-sdu-etl-zip/);
    assert.match(etlCss, /\.fwwebex-etl-backdrop/);

    // Runtime execution of FWWebEx.DBStudioETL
    const ctx = { window: null, FWWebEx: {} };
    ctx.window = ctx;
    vm.createContext(ctx);
    vm.runInContext(etlJs, ctx);

    const etl = ctx.FWWebEx.DBStudioETL;
    assert.ok(etl, "FWWebEx.DBStudioETL deve estar registrado");

    // 1. autoMatchColumns + coerceValue
    const meta = [
        { name: "B1_COD", type: "C", size: 15, title: "Codigo" },
        { name: "B1_DESC", type: "C", size: 30, title: "Descricao" },
        { name: "B1_PRV1", type: "N", size: 12, dec: 2, title: "Preco" }
    ];
    const matched = etl.autoMatchColumns(["b1_cod", "Descricao", "B1_PRV1", "IGNORAR"], meta);
    assert.equal(matched["b1_cod"], "B1_COD");
    assert.equal(matched["Descricao"], "B1_DESC");
    assert.equal(matched["B1_PRV1"], "B1_PRV1");
    assert.equal(matched["IGNORAR"], "");
    assert.equal(etl.coerceValue("1.234,56", meta[2]).value, 1234.56);

    // 2. reconcileImport (NEW / UPDATE / UNCHANGED / ERROR)
    const srcRows = [
        { b1_cod: "P001", Descricao: "TECLADO MEC", B1_PRV1: "250,00" },
        { b1_cod: "P002", Descricao: "MOUSE OPT", B1_PRV1: "80.00" },
        { b1_cod: "P003", Descricao: "MONITOR 27", B1_PRV1: "999.90" },
        { b1_cod: "P004", Descricao: "INVALIDO", B1_PRV1: "ABC" }
    ];
    const tgtRows = [
        { _recno: 10, B1_COD: "P001", B1_DESC: "TECLADO", B1_PRV1: 200 },
        { _recno: 11, B1_COD: "P002", B1_DESC: "MOUSE OPT", B1_PRV1: 80 }
    ];
    const rec = etl.reconcileImport(srcRows, tgtRows, matched, "B1_COD", meta);
    assert.equal(rec.summary.newCount, 1);
    assert.equal(rec.summary.updateCount, 1);
    assert.equal(rec.summary.unchangedCount, 1);
    assert.equal(rec.summary.errorCount, 1);

    // 3. compareSchemas + compareDatasets + generateSyncSql
    const schemaDiff = etl.compareSchemas(
        [{ name: "B1_COD", type: "C", len: 15, dec: 0 }, { name: "B1_DESC", type: "C", len: 30, dec: 0 }, { name: "B1_EXTRA", type: "N", len: 8, dec: 0 }],
        [{ name: "B1_COD", type: "C", len: 15, dec: 0 }, { name: "B1_DESC", type: "C", len: 40, dec: 0 }, { name: "B1_ONLY_R", type: "C", len: 10, dec: 0 }]
    );
    assert.equal(schemaDiff.stats.match, 1);
    assert.equal(schemaDiff.stats.diffType, 1);
    assert.equal(schemaDiff.stats.onlyLeft, 1);
    assert.equal(schemaDiff.stats.onlyRight, 1);

    const dataDiff = etl.compareDatasets(
        [{ B1_COD: "P001", B1_DESC: "A1" }, { B1_COD: "P002", B1_DESC: "B1" }, { B1_COD: "P003", B1_DESC: "C1" }],
        [{ B1_COD: "P001", B1_DESC: "A1" }, { B1_COD: "P002", B1_DESC: "B2" }, { B1_COD: "P004", B1_DESC: "D1" }],
        ["B1_COD"],
        ["B1_COD", "B1_DESC"]
    );
    assert.equal(dataDiff.stats.equal, 1);
    assert.equal(dataDiff.stats.changed, 1);
    assert.equal(dataDiff.stats.onlyLeft, 1);
    assert.equal(dataDiff.stats.onlyRight, 1);

    const sql = etl.generateSyncSql("SB1010", dataDiff, { keyFields: ["B1_COD"], dialect: "ANSI" });
    assert.match(sql, /INSERT INTO SB1010/);
    assert.match(sql, /UPDATE SB1010 SET/);
    assert.match(sql, /'P003'/);
    assert.match(sql, /'P002'/);

    // 4. buildMultiTableZip (valid PK\x03\x04 ZIP header + MANIFEST.txt + CSV/JSON/XML/SDF)
    const zipEntries = [
        { name: "SB1010", fields: meta, rows: [{ B1_COD: "P001", B1_DESC: "TECLADO", B1_PRV1: 200 }] },
        { name: "SA1010", fields: [{ name: "A1_COD", type: "C", size: 6 }], rows: [{ A1_COD: "000001" }] }
    ];
    for (const fmt of ["CSV", "JSON", "XML", "SDF"]) {
        const z = etl.buildMultiTableZip(zipEntries, fmt);
        assert.equal(z.count, 2);
        assert.equal(z.bytes[0], 0x50); // 'P'
        assert.equal(z.bytes[1], 0x4B); // 'K'
        assert.equal(z.bytes[2], 0x03);
        assert.equal(z.bytes[3], 0x04);
        const asLatin1 = Buffer.from(z.bytes).toString("latin1");
        assert.ok(asLatin1.includes("MANIFEST.txt"), "ZIP deve conter MANIFEST.txt");
        const expectedExt = fmt === "SDF" ? "txt" : fmt.toLowerCase();
        assert.ok(asLatin1.includes("SB1010." + expectedExt), "ZIP deve conter SB1010." + expectedExt);
    }

    // 5. Destino opcional Local / Servidor (RootPath) / Ambos (SAVE_SERVER_FILE & READ_SERVER_FILE)
    assert.match(engineSrc, /public method SaveServerFile\s*\(\s*jParams as json\s*\)\s*as json/i);
    assert.match(engineSrc, /public method ReadServerFile\s*\(\s*jParams as json\s*\)\s*as json/i);
    assert.match(engineSrc, /::__LogAudit\s*\(\s*"SAVE_SERVER_FILE"/);
    assert.match(engineSrc, /::__LogAudit\s*\(\s*"READ_SERVER_FILE"/);
    assert.match(studioSrc, /case\s*\(\s*cAction\s*==\s*(?:"SAVE_SERVER_FILE"|FWWEBEX_DBSTUDIO_ACT_SAVE_SRV_FILE)\s*\)/);
    assert.match(studioSrc, /case\s*\(\s*cAction\s*==\s*(?:"READ_SERVER_FILE"|FWWEBEX_DBSTUDIO_ACT_READ_SRV_FILE)\s*\)/);
    assert.match(studioJs, /data-sdu-export-target/);
    assert.match(etlJs, /data-zip-target/);
    assert.match(etlJs, /data-etl-srv-load/);
    const b64 = etl.bytesToBase64(new Uint8Array([0x50, 0x4B, 0x03, 0x04, 0x41, 0x42]));
    assert.equal(b64, "UEsDBEFC");
    assert.deepEqual(Array.from(etl.base64ToBytes(b64)), [0x50, 0x4B, 0x03, 0x04, 0x41, 0x42]);

    // 6. FWWebEx.FileBrowser: ordenacao (Nome/Tamanho/Data + Pastas), pesquisa instantanea e dialogo Salvar Como (Servidor/Local/Ambos)
    const fbJs = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.file.browser.js"), "utf8");
    const fbSandbox = { window: {}, globalThis: {}, console };
    fbSandbox.window = fbSandbox;
    fbSandbox.globalThis = fbSandbox;
    vm.runInNewContext(fbJs, fbSandbox);
    const fb = fbSandbox.FWWebEx && fbSandbox.FWWebEx.FileBrowser;
    assert.ok(fb && typeof fb.openSaveDialog === "function", "FWWebEx.FileBrowser.openSaveDialog deve existir");
    assert.equal(fb.parseDateKey("14/12/2026"), 20261214);
    assert.equal(fb.parseDateKey("09/10/2023"), 20231009);
    const sampleDirs = [{ name: "SYSTEM" }, { name: "COMEX" }, { name: "FWWEBEX" }];
    assert.deepEqual(fb.sortDirs(sampleDirs, "asc").map((d) => d.name), ["COMEX", "FWWEBEX", "SYSTEM"]);
    assert.deepEqual(fb.sortDirs(sampleDirs, "desc").map((d) => d.name), ["SYSTEM", "FWWEBEX", "COMEX"]);
    const sampleFiles = [
        { name: "ERROR.LOG", size: 91955, date: "14/12/2026" },
        { name: "API_MONITOR.JSON", size: 1843, date: "09/12/2025" },
        { name: "MARCAC.CSV", size: 1572864, date: "16/10/2025" }
    ];
    assert.deepEqual(fb.sortFiles(sampleFiles, "size", "desc").map((f) => f.name), ["MARCAC.CSV", "ERROR.LOG", "API_MONITOR.JSON"]);
    assert.deepEqual(fb.sortFiles(sampleFiles, "date", "asc").map((f) => f.name), ["MARCAC.CSV", "API_MONITOR.JSON", "ERROR.LOG"]);
    assert.deepEqual(fb.filterEntries(sampleFiles, "api").map((f) => f.name), ["API_MONITOR.JSON"]);
    assert.match(fbJs, /data-fb-search/);
    assert.match(fbJs, /data-fb-sort=/);
    assert.match(fbJs, /data-fb-save-name/);
    assert.match(fbJs, /data-fb-save-target/);
    assert.match(studioJs, /openSaveDialog/);
    assert.match(etlJs, /data-etl-srv-browse/);
    assert.match(etlJs, /data-zip-browse/);
    assert.match(etlJs, /data-zip-name/);

    // 7. Exportacao SQLite via DBTblCopy (WebExDBEngine/WebExDBStudio + WebExFileConverter) e Barra Contextual por Workspace
    const convTlpp = await readFileConverterMvcBundle();
    assert.match(engineSrc, /public method ExportToSqlite\s*\(\s*jParams as json\s*\)\s*as json/i);
    assert.match(engineSrc, /DBTblCopy\s*\(\s*cAliasOri\s*,\s*cAliasDst\s*\)/);
    assert.match(engineSrc, /TCSetField\s*\(/);
    assert.match(engineSrc, /::__LogAudit\s*\(\s*"EXPORT_SQLITE"/);
    assert.match(studioSrc, /case\s*\(\s*cAction\s*==\s*(?:"EXPORT_SQLITE"|FWWEBEX_DBSTUDIO_ACT_EXPORT_SQLITE)\s*\)/);
    assert.match(studioJs, /function renderContextActionBar/);
    assert.match(studioJs, /function exportToSqliteActive/);
    assert.match(studioJs, /data-sdu-menu-act="export-sqlite"/);
    assert.match(studioJs, /fwwebex-dbsdu-ctxbar/);
    assert.match(convTlpp, /saveTarget/);
    assert.match(convTlpp, /cDriver\s*:=\s*"SQLITE"/);

    // 8. Exportacao para TOPCONN (DBCreate + INSERT_SELECT/DBTblCopy + protecao SX2/prefixos reservados + auto-refresh)
    assert.match(engineSrc, /public method IsProtectedSystemTable\s*\(\s*cTableName as character\s*\)\s*as logical/i);
    assert.match(engineSrc, /public method ExportToTopconn\s*\(\s*jParams as json\s*\)\s*as json/i);
    assert.match(engineSrc, /DBCreate\s*\(\s*cDestTbl\s*,\s*aStruct\s*,\s*"TOPCONN"\s*\)/);
    assert.match(engineSrc, /::__LogAudit\s*\(\s*"EXPORT_TOPCONN"/);
    assert.match(studioSrc, /case\s*\(\s*cAction\s*==\s*(?:"EXPORT_TOPCONN"|FWWEBEX_DBSTUDIO_ACT_EXPORT_TOP)\s*\)/);
    assert.match(studioJs, /function exportToTopconnActive/);
    assert.match(studioJs, /data-sdu-menu-act="export-topconn"/);
    assert.match(studioJs, /data-sdu-menu-act="export-xlsx"/);

    // 9. Hardening de seguranca I/O servidor & exportacoes (allowlist extensoes, arquivos protegidos, permissoes READ_SERVER_FILE/allowedTables)
    assert.match(engineSrc, /public method IsAllowedServerExt\s*\(/i);
    assert.match(engineSrc, /public method IsProtectedSystemFile\s*\(/i);
    assert.match(engineSrc, /BLOCKED_EXT/);
    assert.match(engineSrc, /BLOCKED_SYSTEM_FILE/);
    assert.match(engineSrc, /BLOCKED_SELF_EXPORT/);
    assert.match(studioSrc, /dbStudio\.files\.browseServer/);
});

test("64. [ARCHITECTURE][MVC] WebExDBStudio MVC estrito (Model/Controller/View/Facade) e WebExDBStudioApp declarativo", async () => {
    const facadeSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/component/fw.webex.db.studio.tlpp"), "utf8");
    const modelSrc  = await readFile(resolve(repoRoot, "src/fw.webex/mvc/dbstudio/model/fw.webex.db.studio.model.tlpp"), "utf8");
    const ctrlSrc   = await readFile(resolve(repoRoot, "src/fw.webex/mvc/dbstudio/controller/fw.webex.db.studio.controller.tlpp"), "utf8");
    const viewSrc   = await readFile(resolve(repoRoot, "src/fw.webex/mvc/dbstudio/view/fw.webex.db.studio.view.tlpp"), "utf8");
    const appSrc    = await readFile(resolve(repoRoot, "src/fw.webex/apps/fw.webex.dbstudio.app.tlpp"), "utf8");

    assert.ok(facadeSrc.includes("class WebExDBStudio from WebExControl") && facadeSrc.includes("WebExDBStudioController():New"), "Fachada WebExDBStudio deve delegar ao WebExDBStudioController");
    assert.ok(modelSrc.includes("class WebExDBStudioModel") && modelSrc.includes("WebExDBEngine():New"), "Model deve encapsular WebExDBEngine e politicas");
    assert.ok(ctrlSrc.includes("class WebExDBStudioController") && ctrlSrc.includes("HandleRequest("), "Controller deve orquestrar HandleRequest");
    assert.ok(viewSrc.includes("class WebExDBStudioView from WebExControl") && viewSrc.includes("RenderStudioHTML("), "View deve herdar WebExControl e expor RenderStudioHTML");
    assert.ok(appSrc.includes("WebExAppRunner():Run(") && appSrc.includes("static method BuildPage("), "WebExDBStudioApp deve usar bootstrap declarativo WebExAppRunner():Run");

    // Fronteira arquitetural MVC: View NAO pode acessar tabelas ou engine diretamente (ignora comentarios)
    const viewCode = viewSrc.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*/g, "");
    assert.equal(/\bdbSeek\s*\(/i.test(viewCode), false, "WebExDBStudioView nao deve chamar dbSeek()");
    assert.equal(/\bdbSelectArea\s*\(/i.test(viewCode), false, "WebExDBStudioView nao deve chamar dbSelectArea()");
    assert.equal(/\bTCSQLToArr\s*\(/i.test(viewCode), false, "WebExDBStudioView nao deve chamar TCSQLToArr()");
    assert.equal(/\bWebExDBEngine\b/.test(viewCode), false, "WebExDBStudioView nao deve referenciar WebExDBEngine diretamente");
});

test("65. [CONTRACT] Constantes de acoes DBStudio sincronizadas entre include/fw.webex.db.studio.th, Controller e JS", async () => {
    const thSrc   = await readFile(resolve(repoRoot, "include/fw.webex.db.studio.th"), "utf8");
    const ctrlSrc = await readFile(resolve(repoRoot, "src/fw.webex/mvc/dbstudio/controller/fw.webex.db.studio.controller.tlpp"), "utf8");
    const jsSrc   = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.js"), "utf8");
    const etlJs   = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.etl.js"), "utf8");
    const devJs   = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.dev.js"), "utf8");
    const govJs   = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.gov.js"), "utf8");
    const aclJs   = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.access.admin.js"), "utf8");
    const allJs   = jsSrc + "\n" + etlJs + "\n" + devJs + "\n" + govJs + "\n" + aclJs;

    const defs = [...thSrc.matchAll(/#define\s+(FWWEBEX_DBSTUDIO_ACT_\w+)\s+"([A-Z0-9_]+)"/g)];
    assert.ok(defs.length >= 25, "fw.webex.db.studio.th deve declarar todas as acoes do protocolo DBStudio");
    for (const [, macroName, actionVal] of defs) {
        assert.ok(ctrlSrc.includes(macroName), `Controller deve rotear a constante ${macroName}`);
        if (!["FORMAT_SQL", "STRIP_HTML"].includes(actionVal)) {
            assert.ok(allJs.includes(`"${actionVal}"`) || allJs.includes(`'${actionVal}'`), `JS/ETL deve referenciar a acao ${actionVal}`);
        }
    }
});

test("66. [FASE 22.1][FORMVIEW/REPORT] SetSubmitTimeout configuravel no WebExFormView e CSS autossuficiente no Carrossel WebExReport", async () => {
    const fvTlpp = await readFile(resolve(repoRoot, "src/fw.webex/contrib/fw.webex.totvs.features/fw.webex.totvs.feature.form.view.tlpp"), "utf8");
    const fvJs = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.form.view.js"), "utf8");
    const rptCss = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.report.css"), "utf8");

    assert.ok(fvTlpp.includes("SetSubmitTimeout") && fvTlpp.includes("data-fwwebex-submit-timeout"), "WebExFormView deve expor SetSubmitTimeout e emitir data-fwwebex-submit-timeout");
    assert.ok(fvJs.includes("data-fwwebex-submit-timeout"), "fw.webex.form.view.js deve respeitar data-fwwebex-submit-timeout");
    assert.ok(rptCss.includes(".fwwebex-rpt-carousel-overlay .fwwebex-dash-carousel-kpis"), "fw.webex.report.css deve incluir grid de KPIs do carrossel");
    assert.ok(rptCss.includes(".fwwebex-rpt-carousel-overlay .fwwebex-dash-tbl"), "fw.webex.report.css deve incluir estilo de tabela autossuficiente para o carrossel");
    assert.ok(rptCss.includes("max-height: calc(100vh - 150px)"), "Slide do carrossel deve limitar altura com rolagem interna na tabela");
});

test("67. [FASE 22.1][EXAMPLES] ExternalTaxStudioTlpp registrado sob FindFunction(U_WebExTaxStudio) no Example 000", async () => {
    const ex000 = await readFile(resolve(repoRoot, "src/fw.webex/tests/fw.webex.examples/000/fw.webex.example.000.tlpp"), "utf8");
    assert.ok(ex000.includes("ExternalTaxStudioTlpp(@jFWWebExExamples)"), "FWWebExExample_000 deve invocar ExternalTaxStudioTlpp");
    assert.ok(ex000.includes('if (FindFunction("U_WebExTaxStudio"))'), "ExternalTaxStudioTlpp deve ser protegido por FindFunction(U_WebExTaxStudio)");
    assert.ok(ex000.includes('&("{||U_WebExTaxStudio()}")'), "Chamada deve usar macro codeblock para zero acoplamento no RPO");
});

test("68. [FASE 22.1][REPORT] exportPdf gera Blob %PDF-1.4 vetorial offline sem jsPDF/html2canvas e sem acionar window.print()", async () => {
    const rptJs = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.report.js"), "utf8");
    let printCalled = false;
    let downloadedName = "";
    const hostEl = { id: "rpt_off_host", innerHTML: "", style: {} };
    const fbEl = { id: "rpt_off_feedback", innerHTML: "" };
    const ctx = {
        window: {},
        document: {
            getElementById: (id) => (id === "rpt_off_host" ? hostEl : (id === "rpt_off_feedback" ? fbEl : null)),
            createElement: (tag) => ({ tagName: tag.toUpperCase(), style: {}, click: function () { downloadedName = this.download || ""; }, setAttribute: () => {} }),
            body: { appendChild: () => {}, removeChild: () => {} },
            head: { appendChild: () => {} }
        },
        URL: { createObjectURL: () => "blob:mock-pdf", revokeObjectURL: () => {} },
        Blob, Uint8Array, Array, Object, String, Number, Math, JSON, Date, RegExp, Promise,
        setTimeout: unrefSetTimeout, clearTimeout,
        requestAnimationFrame: (fn) => setTimeout(fn, 0),
        print: () => { printCalled = true; }
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.runInNewContext(rptJs, ctx);

    const R = ctx.FWWebEx.Report;
    R.mount({
        id: "rpt_off",
        company: "WebExTaxStudio (Filial 01)",
        title: "Relatorio Tributario Consolidado",
        subtitle: "Dry-Run Read-Only",
        orientation: "LANDSCAPE",
        reportFileName: "TaxStudio_Offline",
        summary: [
            { label: "Mercadoria", value: "R$ 4.000,00" },
            { label: "Legado (TES)", value: "R$ 285,00" }
        ],
        sections: [{
            title: "Tributos Calculados",
            columns: ["Origem", "Item", "Tributo", "Valor (R$)"],
            rows: [
                ["Legado (TES)", "01", "PIS", "R$ 16,50"],
                ["Configurador (F2B)", "01", "CBS FEDERAL CALCULADO ANO 2026 - SIGAPFS - DOC ENTRADA", "R$ 5,40"]
            ]
        }]
    });

    const blob = await R.exportPdf("rpt_off");
    assert.equal(printCalled, false, "Exportar PDF offline NAO deve acionar window.print()");
    assert.ok(blob instanceof Blob && blob.type === "application/pdf", "exportPdf deve retornar Blob application/pdf");
    assert.equal(downloadedName, "TaxStudio_Offline.pdf", "Deve disparar download com nome .pdf");
    const pdfBytes = await blob.arrayBuffer();
    const pdfTxt = Buffer.from(pdfBytes).toString("latin1");
    assert.ok(pdfTxt.startsWith("%PDF-1.4") && pdfTxt.includes("%%EOF"), "Blob gerado deve ser um PDF 1.4 valido");
    assert.ok(pdfTxt.includes("Relatorio Tributario Consolidado") && pdfTxt.includes("Configurador") && pdfTxt.includes("SIGAPFS") && pdfTxt.includes("ENTRADA"), "PDF offline deve conter titulo, dados e preservar descricao longa em MAIUSCULAS via word-wrap");
});

test("69. [FASE 22.1][BROWSE] WebExBrowse preserva Exportar offline com EnableReportPrint(.F.) e evita clipping do dropdown em grids curtos", async () => {
    const browseTlpp = await readFile(resolve(repoRoot, "src/fw.webex/contrib/fw.webex.totvs.features/fw.webex.totvs.feature.browse.tlpp"), "utf8");
    const browseCss = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.browse.css"), "utf8");

    assert.ok(browseCss.includes(".table-responsive:has(div.dt-button-collection)"), "fw.webex.browse.css deve liberar overflow de .table-responsive quando div.dt-button-collection estiver aberto");
    assert.ok(browseTlpp.includes("FWWebEx.Browse.triggerReport"), "fw.webex.totvs.feature.browse.tlpp deve manter acao offline FWWebEx.Browse.triggerReport no menu Exportar");
    assert.ok(browseTlpp.includes('if (Lower(AllTrim(cValToChar(::GetAttr("data-fwwebex-browse-report")))) != "false")'), "fw.webex.totvs.feature.browse.tlpp deve condicionar apenas o item Imprimir a data-fwwebex-browse-report");
});

test("70. [FASE 21.4][NX-033] DBStudio Dev AdvPL/TL++: Gerador de Codigo, JOINs SX9, Queries Favoritas (:PARAM) e Command Palette Ctrl+K", async () => {
    const thSrc  = await readFile(resolve(repoRoot, "include/fw.webex.db.studio.th"), "utf8");
    const mdlSrc = await readFile(resolve(repoRoot, "src/fw.webex/mvc/dbstudio/model/fw.webex.db.studio.model.tlpp"), "utf8");
    const ctlSrc = await readFile(resolve(repoRoot, "src/fw.webex/mvc/dbstudio/controller/fw.webex.db.studio.controller.tlpp"), "utf8");
    const vwSrc  = await readFile(resolve(repoRoot, "src/fw.webex/mvc/dbstudio/view/fw.webex.db.studio.view.tlpp"), "utf8");
    const engSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.db.engine.tlpp"), "utf8");
    const devJs  = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.dev.js"), "utf8");
    const devCss = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.db.studio.dev.css"), "utf8");
    const sduJs  = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.js"), "utf8");

    assert.ok(thSrc.includes('FWWEBEX_DBSTUDIO_ACT_TABLE_REL') && thSrc.includes('FWWEBEX_DBSTUDIO_ACT_SAVE_FAV') && thSrc.includes('FWWEBEX_DBSTUDIO_ACT_LOAD_FAV'), "fw.webex.db.studio.th deve declarar acoes TABLE_RELATIONS, SAVE_FAVORITES e LOAD_FAVORITES");
    assert.ok(mdlSrc.includes("method SaveFavorites(jState) class WebExDBStudioModel") && mdlSrc.includes("method LoadFavorites() class WebExDBStudioModel"), "Model MVC deve persistir favoritos via WebExStateStore");
    assert.ok(ctlSrc.includes("FWWEBEX_DBSTUDIO_ACT_TABLE_REL") && ctlSrc.includes("oEngine:GetTableRelations(") && ctlSrc.includes('jRequest["search"]') && ctlSrc.includes('jRequest["offset"]'), "Controller MVC deve rotear TABLE_RELATIONS com search/direction/limit/offset para WebExDBEngine:GetTableRelations");
    assert.ok(vwSrc.includes('"fw.webex.db.studio.dev.js"') && vwSrc.includes('"fw.webex.db.studio.dev.css"'), "View MVC deve registrar e injetar fw.webex.db.studio.dev.js/css");
    assert.ok(engSrc.includes("method GetTableRelations(cTable, cSearch, cDirection, nLimit, nOffset) class WebExDBEngine") && engSrc.includes("SX9->X9_DOM") && engSrc.includes("SX9->X9_CDOM") && engSrc.includes('jRes["hasMore"]'), "WebExDBEngine deve consultar SX9 bidirecionalmente com filtro server-side e paginacao em GetTableRelations");
    assert.ok(devCss.includes(".fwwebex-dev-modal") && devCss.includes(".fwwebex-dev-cmd-box") && devCss.includes(".fwwebex-dev-code-wrap") && devCss.includes(".fwwebex-advpl-macro"), "CSS Dev deve estilizar modais, Command Palette e syntax highlighting unificado");
    assert.ok(sduJs.includes('data-sdu-menu="dev"') && sduJs.includes("data-sdu-dev-sx9") && sduJs.includes("openDevCommandPalette()"), "DBStudio JS deve integrar menu Dev, SX9 JOINs e Ctrl+K");

    // Execucao em VM isolada das funcoes puras de FWWebEx.DBStudioDev
    const sandbox = { window: {}, globalThis: {} };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    const hlJs = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.code.highlight.js"), "utf8");
    const hlCss = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.code.highlight.css"), "utf8");
    assert.ok(hlCss.includes(".fwwebex-codehl-wrap") && hlCss.includes(".fwwebex-advpl-macro"), "CSS core CodeHighlight deve estilizar overlay e tokens");
    assert.ok(devJs.includes("root.CodeHighlight.highlight(") && devJs.includes("root.OptionPicker.mount("), "DBStudioDev deve reutilizar os modulos core FWWebEx.CodeHighlight e FWWebEx.OptionPicker");
    assert.ok(vwSrc.includes('"fw.webex.code.highlight.js"') && vwSrc.includes('"fw.webex.option.picker.js"'), "View MVC deve injetar fw.webex.code.highlight.js e fw.webex.option.picker.js");
    vm.runInContext(hlJs, sandbox);
    vm.runInContext(devJs, sandbox);
    const dev = sandbox.FWWebEx.DBStudioDev;
    assert.ok(dev && typeof dev.highlightCode === "function", "FWWebEx.DBStudioDev deve estar exposto com highlightCode");
    const hlSql = dev.highlightCode("SELECT RA_MAT FROM SRA990 WHERE RA_FILIAL = :FILIAL", "sql");
    const hlAdv = dev.highlightCode('#include "fw.webex.th"\nlocal o := WebExBrowse():New()\nSELECT * FROM %table:SRA% WHERE %notDel%', "advpl");
    assert.ok(hlSql.includes("fwwebex-sql-kw") && hlSql.includes("fwwebex-sql-param"), "highlightCode SQL deve colorir palavras-chave e :PARAM");
    assert.ok(hlAdv.includes("fwwebex-advpl-pre") && hlAdv.includes("fwwebex-advpl-type") && hlAdv.includes("fwwebex-advpl-macro"), "highlightCode AdvPL/TL++ deve colorir diretivas, classes e macros BeginSql");

    const ctx = {
        table: "SC5990",
        alias: "SC5",
        metaFields: [
            { name: "C5_FILIAL", type: "C", size: 2, decimals: 0, title: "Filial" },
            { name: "C5_NUM", type: "C", size: 6, decimals: 0, title: "Pedido" },
            { name: "C5_EMISSAO", type: "D", size: 8, decimals: 0, title: "Emissao" },
            { name: "C5_FRETE", type: "N", size: 12, decimals: 2, title: "Frete" }
        ],
        rows: [{ C5_FILIAL: "01", C5_NUM: "000123", C5_EMISSAO: "20261219", C5_FRETE: 45.5, R_E_C_N_O_: 77 }]
    };

    const bSql = dev.generateBeginSql(ctx);
    assert.ok(bSql.includes("BeginSql Alias cAlias") && bSql.includes("%table:SC5%") && bSql.includes('TCSetField(cAlias, "C5_EMISSAO", "D", 8, 0)') && bSql.includes('TCSetField(cAlias, "C5_FRETE", "N", 12, 2)'), "BeginSql deve gerar %table/%xFilial e TCSetField tipado");

    const prep = dev.generatePreparedStatement(ctx);
    assert.ok(prep.includes("FWPreparedStatement():New()") && prep.includes('RetSqlName("SC5")') && prep.includes("oStmt:SetString(1"), "FWPreparedStatement deve gerar query parametrizada");

    const brw = dev.generateWebExBrowseSkeleton(ctx);
    assert.ok(brw.includes("WebExBrowse") && brw.includes("SetDataTable()") && brw.includes('"C5_NUM"'), "Esqueleto WebExBrowse deve listar colunas da tabela");

    const frm = dev.generateWebExFormViewSkeleton(ctx);
    assert.ok(frm.includes("WebExFormView") && frm.includes("SC5->(dbGoTop())") && frm.includes(".:SetValues(jValues)"), "Esqueleto WebExFormView deve carregar o primeiro registro da tabela");

    const rpt = dev.generateWebExReportSkeleton(ctx);
    assert.ok(rpt.includes("WebExReport") && rpt.includes("SC5->(dbGoTop())") && rpt.includes("while (SC5->(!Eof()) .and. nCount < 25)") && rpt.includes("aAdd(aRows, { ;"), "Esqueleto WebExReport deve popular aRows com arrays posicionais reais da tabela");

    const ins = dev.generateRowsDml(ctx, "INSERT");
    const upd = dev.generateRowsDml(ctx, "UPDATE");
    assert.ok(ins.includes("INSERT INTO SC5990") && ins.includes("'000123'") && upd.includes("UPDATE SC5990 SET") && upd.includes("WHERE R_E_C_N_O_ = 77"), "DML INSERT/UPDATE deve gerar scripts corretos com R_E_C_N_O_");

    // SX9 JOIN Builder (chave composta + bidirecional + expressao AdvPL)
    const joinRes = dev.buildSx9JoinSql(
        { table: "SC5990", alias: "SC5", filialField: "C5_FILIAL" },
        [
            { direction: "CHILD", dom: "SC5", cdom: "SC6", targetAlias: "SC6", domTable: "SC5990", cdomTable: "SC6990", domFilialField: "C5_FILIAL", cdomFilialField: "C6_FILIAL", expDom: "C5_FILIAL+C5_NUM", expCdom: "C6_FILIAL+C6_NUM", joinType: "INNER" },
            { direction: "PARENT", dom: "SA1", cdom: "SC5", targetAlias: "SA1", domTable: "SA1990", cdomTable: "SC5990", domFilialField: "A1_FILIAL", cdomFilialField: "C5_FILIAL", expDom: "A1_COD+A1_LOJA", expCdom: "C5_CLIENTE+C5_LOJACLI", joinType: "LEFT" }
        ],
        { mode: "SQL", includeFilial: true, includeNotDel: true }
    );
    assert.ok(joinRes.sql.includes("INNER JOIN SC6990 SC6") && joinRes.sql.includes("SC6.C6_NUM = SC5.C5_NUM") && joinRes.sql.includes("LEFT JOIN SA1990 SA1") && joinRes.sql.includes("SA1.A1_COD = SC5.C5_CLIENTE") && joinRes.sql.includes("SA1.A1_LOJA = SC5.C5_LOJACLI"), "SX9 JOIN Builder deve gerar INNER/LEFT JOIN com chaves compostas");

    const joinBegin = dev.buildSx9JoinSql(
        { table: "SC5990", alias: "SC5", filialField: "C5_FILIAL" },
        [{ direction: "CHILD", dom: "SC5", cdom: "SC6", targetAlias: "SC6", expDom: "C5_NUM", expCdom: "C6_NUM", joinType: "INNER" }],
        { mode: "BEGINSQL", includeFilial: true, includeNotDel: true }
    );
    assert.ok(joinBegin.sql.includes("%table:SC6% SC6") && joinBegin.sql.includes("%xFilial:SC6%") && joinBegin.sql.includes("SC6.%NotDel%"), "SX9 JOIN Builder em modo BEGINSQL deve usar macros %table/%xFilial/%NotDel%");

    // SX9 JOIN Builder encadeado multi-nivel (ex: SRA -> SRB + SRA -> SRD -> SRV, mesmo fora de ordem)
    const chainedSql = dev.buildSx9JoinSql(
        { table: "SRAT10", alias: "SRA", filialField: "RA_FILIAL" },
        [
            { direction: "CHILD", sourceAlias: "SRA", dom: "SRA", cdom: "SRB", targetAlias: "SRB", domTable: "SRAT10", cdomTable: "SRBT10", domFilialField: "RA_FILIAL", cdomFilialField: "RB_FILIAL", expDom: "RA_MAT", expCdom: "RB_MAT", joinType: "INNER" },
            { direction: "PARENT", sourceAlias: "SRD", dom: "SRV", cdom: "SRD", targetAlias: "SRV", domTable: "SRVT10", cdomTable: "SRDT10", domFilialField: "RV_FILIAL", cdomFilialField: "RD_FILIAL", expDom: "RV_COD", expCdom: "RD_PD", joinType: "INNER" },
            { direction: "CHILD", sourceAlias: "SRA", dom: "SRA", cdom: "SRD", targetAlias: "SRD", domTable: "SRAT10", cdomTable: "SRDT10", domFilialField: "RA_FILIAL", cdomFilialField: "RD_FILIAL", expDom: "RA_MAT", expCdom: "RD_MAT", joinType: "INNER" }
        ],
        { mode: "SQL", includeFilial: true, includeNotDel: true }
    );
    assert.ok(
        chainedSql.sql.includes("INNER JOIN SRVT10 SRV") &&
        chainedSql.sql.includes("SRV.RV_FILIAL = SRD.RD_FILIAL") &&
        chainedSql.sql.includes("SRV.RV_COD = SRD.RD_PD") &&
        chainedSql.sql.indexOf("INNER JOIN SRDT10 SRD") < chainedSql.sql.indexOf("INNER JOIN SRVT10 SRV"),
        "SX9 JOIN Builder encadeado deve ligar SRV em SRD e ordenar SRD antes de SRV"
    );

    const chainedBegin = dev.buildSx9JoinSql(
        { table: "SRAT10", alias: "SRA", filialField: "RA_FILIAL" },
        [
            { direction: "CHILD", sourceAlias: "SRA", dom: "SRA", cdom: "SRD", targetAlias: "SRD", expDom: "RA_MAT", expCdom: "RD_MAT", joinType: "INNER" },
            { direction: "PARENT", sourceAlias: "SRD", dom: "SRV", cdom: "SRD", targetAlias: "SRV", expDom: "RV_COD", expCdom: "RD_PD", joinType: "LEFT" }
        ],
        { mode: "BEGINSQL", includeFilial: true, includeNotDel: true }
    );
    assert.ok(
        chainedBegin.sql.includes("LEFT JOIN %table:SRV% SRV") &&
        chainedBegin.sql.includes("SRV.RV_FILIAL = %xFilial:SRV%") &&
        chainedBegin.sql.includes("SRV.RV_COD = SRD.RD_PD"),
        "SX9 JOIN Builder encadeado em BEGINSQL deve usar %xFilial:SRV% e chave SRD.RD_PD"
    );

    const pruned = dev.pruneOrphanSx9Relations("SRA", [
        { direction: "CHILD", sourceAlias: "SRA", dom: "SRA", cdom: "SRB", targetAlias: "SRB" },
        { direction: "PARENT", sourceAlias: "SRD", dom: "SRV", cdom: "SRD", targetAlias: "SRV" }
    ]);
    assert.equal(pruned.kept.length, 1, "pruneOrphanSx9Relations deve manter apenas SRA -> SRB quando SRD for removida");
    assert.equal(pruned.removed.length, 1, "pruneOrphanSx9Relations deve remover SRD -> SRV em cascata");

    // SX9 Query Builder: selecao de colunas (SELECT) + filtro complementar (WHERE)
    const qbSql = dev.buildSx9JoinSql(
        { table: "SRAT10", alias: "SRA", filialField: "RA_FILIAL" },
        [
            { direction: "CHILD", sourceAlias: "SRA", dom: "SRA", cdom: "SRD", targetAlias: "SRD", domTable: "SRAT10", cdomTable: "SRDT10", expDom: "RA_MAT", expCdom: "RD_MAT", joinType: "INNER" },
            { direction: "PARENT", sourceAlias: "SRD", dom: "SRV", cdom: "SRD", targetAlias: "SRV", domTable: "SRVT10", cdomTable: "SRDT10", expDom: "RV_COD", expCdom: "RD_PD", joinType: "INNER" }
        ],
        {
            mode: "SQL",
            includeFilial: true,
            includeNotDel: true,
            selectedColumns: ["SRA.RA_MAT", "SRA.RA_NOME", "SRD.RD_DATARQ", "SRV.RV_DESC", "SRB.RB_NOME"],
            extraWhere: "SRA.RA_SITFOLH <> 'D' AND SRD.RD_DATARQ >= '202601'"
        }
    );
    assert.ok(
        qbSql.sql.includes("SRA.RA_MAT,") &&
        qbSql.sql.includes("SRV.RV_DESC") &&
        !qbSql.sql.includes("SRA.*") &&
        !qbSql.sql.includes("SRB.RB_NOME") &&
        qbSql.sql.includes("AND (SRA.RA_SITFOLH <> 'D' AND SRD.RD_DATARQ >= '202601')"),
        "SX9 Query Builder deve aplicar selectedColumns (filtrando aliases inativos) e extraWhere complementar"
    );

    // SX9 Query Builder: propagacao de indice/ordem pre-selecionada da tabela base (ORDER BY qualificado)
    const orderedSql = dev.buildSx9JoinSql(
        { table: "SRA990", alias: "SRA", filialField: "RA_FILIAL" },
        [
            { direction: "CHILD", sourceAlias: "SRA", dom: "SRA", cdom: "SRB", targetAlias: "SRB", domTable: "SRA990", cdomTable: "SRB990", expDom: "RA_MAT", expCdom: "RB_MAT", joinType: "INNER" }
        ],
        {
            mode: "SQL",
            includeFilial: true,
            includeNotDel: true,
            orderBy: "RA_FILIAL+RA_MAT+RA_NOME"
        }
    );
    assert.ok(
        orderedSql.sql.endsWith("ORDER BY SRA.RA_FILIAL, SRA.RA_MAT, SRA.RA_NOME"),
        "SX9 Query Builder deve qualificar chave SIX pre-selecionada com alias base no ORDER BY"
    );

    const orderedDtosSql = dev.buildSx9JoinSql(
        { table: "SE1990", alias: "SE1", filialField: "E1_FILIAL" },
        [],
        {
            mode: "SQL",
            includeFilial: true,
            includeNotDel: true,
            orderBy: "E1_FILIAL+DTOS(E1_VENCTO)+E1_NUM DESC"
        }
    );
    assert.ok(
        orderedDtosSql.sql.endsWith("ORDER BY SE1.E1_FILIAL, SE1.E1_VENCTO, SE1.E1_NUM DESC"),
        "SX9 Query Builder deve desembrulhar DTOS() em chaves SIX preservando direcao DESC"
    );

    // Parametros :PARAM (ignora strings e casts ::int)
    const rawParamSql = "SELECT * FROM SC5990 WHERE C5_EMISSAO >= :DT_INI AND C5_FRETE > :VAL_MIN AND C5_OBS <> ':IGNORAR' AND C5_TIPO::text IN (:TIPOS)";
    const pList = dev.extractSqlParams(rawParamSql);
    assert.deepEqual(Array.from(pList), ["DT_INI", "VAL_MIN", "TIPOS"], "extractSqlParams deve detectar :PARAM ignorando literais e ::cast");
    const interp = dev.interpolateSqlParams(rawParamSql, { DT_INI: "19/12/2026", VAL_MIN: "100,50", TIPOS: "N, B" }, { DT_INI: "DATE", VAL_MIN: "NUMBER", TIPOS: "RAW_IN" });
    assert.ok(interp.includes("'20261219'") && interp.includes("> 100.5 ") && interp.includes("':IGNORAR'") && interp.includes("IN ('N', 'B')"), "interpolateSqlParams deve formatar DATE, NUMBER e RAW_IN preservando literais");
});

test("71. [FASE 21.4+][RBAC-ADMIN] Controle de Acesso persistido (000000 / Grupo Admin) reutilizavel no Core e integrado ao DBStudio", async () => {
    const permSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.permissions.tlpp"), "utf8");
    const thSrc   = await readFile(resolve(repoRoot, "include/fw.webex.db.studio.th"), "utf8");
    const mdlSrc  = await readFile(resolve(repoRoot, "src/fw.webex/mvc/dbstudio/model/fw.webex.db.studio.model.tlpp"), "utf8");
    const ctlSrc  = await readFile(resolve(repoRoot, "src/fw.webex/mvc/dbstudio/controller/fw.webex.db.studio.controller.tlpp"), "utf8");
    const vwSrc   = await readFile(resolve(repoRoot, "src/fw.webex/mvc/dbstudio/view/fw.webex.db.studio.view.tlpp"), "utf8");
    const aclJs   = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.access.admin.js"), "utf8");
    const aclCss  = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.access.admin.css"), "utf8");
    const stuJs   = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.js"), "utf8");

    // 1. Core TL++ WebExPermissions RBAC Admin
    for (const sym of [
        "GetCurrentUserId",
        "GetCurrentUserGroups",
        "IsSuperAdmin",
        "GetAccessPolicyPath",
        "GetAccessAuditPath",
        "DefaultAccessConfig",
        "LoadAccessConfig",
        "SaveAccessConfig",
        "ListProtheusDirectory",
        "ResolveUserAccess"
    ]) {
        assert.ok(permSrc.includes(sym), "WebExPermissions deve expor metodo " + sym);
    }
    assert.ok(permSrc.includes('cUid == "000000"'), "IsSuperAdmin deve garantir anti-lockout para ID 000000");
    assert.ok(permSrc.includes('cGrp == "000000"'), "IsSuperAdmin deve garantir anti-lockout para Grupo Administrador 000000");
    assert.ok(permSrc.includes('jCfg["defaultMode"]   := "DENY"'), "Politica padrao deve ser DENY");
    assert.ok(permSrc.includes("access_policy_"), "Persistencia deve gravar em \\fwwebex\\security\\access_policy_<EMP>.json");
    assert.ok(permSrc.includes("audit_access_"), "Persistencia deve manter trilha de auditoria JSONL");

    // 2. DBStudio MVC wiring
    for (const act of ["ACL_GET", "ACL_SAVE", "ACL_DIRECTORY", "ACL_SIMULATE"]) {
        assert.ok(thSrc.includes(act), "fw.webex.db.studio.th deve declarar " + act);
        assert.ok(ctlSrc.includes(act), "WebExDBStudioController deve rotear " + act);
        assert.ok(aclJs.includes(act), "fw.webex.access.admin.js deve usar acao " + act);
    }
    assert.ok(mdlSrc.includes("ResolvePersistedAccess"), "Model deve resolver acesso persistido");
    assert.ok(mdlSrc.includes("isSuperAdmin"), "Model BuildViewConfig deve expor isSuperAdmin");
    assert.ok(ctlSrc.includes("WebExPermissions():IsSuperAdmin()"), "Controller deve restringir ACL_* ao Super Admin");
    assert.ok(vwSrc.includes("fw.webex.access.admin.js"), "View deve injetar fw.webex.access.admin.js");
    assert.ok(vwSrc.includes("fw.webex.access.admin.css"), "View deve injetar fw.webex.access.admin.css");
    assert.ok(stuJs.includes("renderAccessDenied"), "DBStudio JS deve exibir tela de Acesso Restrito quando accessAllowed=false");
    assert.ok(stuJs.includes("openAccessAdminModal"), "DBStudio JS deve expor modal Controle de Acesso para Super Admin");
    assert.ok(aclCss.includes(".fwwebex-acl-modal") && aclCss.includes(".fwwebex-acl-denied-card"), "CSS RBAC deve definir estilos do modal e tela de bloqueio");

    // 3. Execucao em VM das funcoes puras de FWWebEx.AccessAdmin
    const sandbox = { window: {}, globalThis: {} };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    vm.runInNewContext(aclJs, sandbox, { filename: "fw.webex.access.admin.js" });
    const acl = sandbox.FWWebEx && sandbox.FWWebEx.AccessAdmin;
    assert.ok(acl, "FWWebEx.AccessAdmin deve ser registrado");

    const defCfg = acl.createDefaultConfig();
    assert.equal(defCfg.defaultMode, "DENY");
    assert.equal(defCfg.defaultPreset, "READONLY");
    assert.deepEqual(Array.from(acl.parseWildcardList("sa1*, sb1*; sa1*\nSF2*")), ["SA1*", "SB1*", "SF2*"]);

    // Anti-lockout 000000 e Grupo 000000
    const rSuper = acl.simulateUserAccessLocal(defCfg, { userId: "000000", groups: [] }, "dbStudio");
    assert.equal(rSuper.allowed, true);
    assert.equal(rSuper.isSuperAdmin, true);
    assert.equal(rSuper.source, "SUPER_ADMIN");

    const rGrpAdmin = acl.simulateUserAccessLocal(defCfg, { userId: "000042", groups: ["000000"] }, "dbStudio");
    assert.equal(rGrpAdmin.allowed, true);
    assert.equal(rGrpAdmin.isSuperAdmin, true);
    assert.equal(rGrpAdmin.source, "SUPER_ADMIN");

    // Usuario nao listado com defaultMode = DENY -> bloqueado
    const rDeny = acl.simulateUserAccessLocal(defCfg, { userId: "000099", groups: ["000005"] }, "dbStudio");
    assert.equal(rDeny.allowed, false);
    assert.equal(rDeny.source, "DEFAULT_DENY");

    // Precedencia: Grupo libera ANALYST, mas regra explicita de usuario bloqueia
    defCfg.groups["000002"] = {
        name: "Fiscal",
        enabled: true,
        preset: "ANALYST",
        overrides: acl.buildRuleOverrides({ sqlEnabled: true, sqlDml: false, allowedTables: "SF2*, SFT*", blockedTables: "SRA*" }, "dbStudio")
    };
    const rGrp = acl.simulateUserAccessLocal(defCfg, { userId: "000015", groups: ["000002"] }, "dbStudio");
    assert.equal(rGrp.allowed, true);
    assert.equal(rGrp.source, "GROUP");
    assert.equal(rGrp.preset, "ANALYST");
    assert.deepEqual(Array.from(rGrp.policy.dbStudio.allowedTables), ["SF2*", "SFT*"]);
    assert.deepEqual(Array.from(rGrp.policy.dbStudio.blockedTables), ["SRA*"]);

    defCfg.users["000015"] = { name: "Restrito", enabled: false, preset: "READONLY", overrides: {} };
    const rUsrDeny = acl.simulateUserAccessLocal(defCfg, { userId: "000015", groups: ["000002"] }, "dbStudio");
    assert.equal(rUsrDeny.allowed, false);
    assert.equal(rUsrDeny.source, "USER_DENY");
});

test("72. [CORE][TABLE-TOOLS] WebExTableTools reutilizavel (DBI_FULLPATH, SX*, FWBulk, DML chunked, SQL helpers) integrado ao DBEngine", async () => {
    const tblSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.table.tools.tlpp"), "utf8");
    const engSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.db.engine.tlpp"), "utf8");

    for (const sym of [
        "class WebExTableTools",
        "GetTableName",
        "GetDictionaryTableName",
        "IsTemporaryTable",
        "SQLRecCount",
        "GetMinMaxRecNo",
        "GetNextRecNo",
        "GoToNextRecNo",
        "CanBulk",
        "BulkInsertRows",
        "BulkFromAlias",
        "SQLDeleteChunked",
        "SQLSetDeletedChunked",
        "SQLRecallChunked",
        "SQLUpdateFromTable",
        "PrefixQryAlias",
        "GetNextFieldNum",
        "AdvPLToSQLFilter",
        "ValidParentheses",
        "FixParentheses",
        "BuildSearchFilter",
        "BuildPagedQuery",
        "LookupPage",
        "RecToJson"
    ]) {
        assert.ok(tblSrc.includes(sym), "WebExTableTools deve declarar/implementar " + sym);
    }
    assert.ok(tblSrc.includes("DBI_FULLPATH"), "GetTableName deve usar DBI_FULLPATH");
    assert.ok(tblSrc.includes("GETTEMPNAME="), "GetTableName deve resolver temporarias via TCConfig GETTEMPNAME=");
    assert.ok(tblSrc.includes("FWBulk():CanBulk()"), "CanBulk deve encapsular FWBulk():CanBulk()");
    assert.ok(tblSrc.includes("R_E_C_N_O_ BETWEEN"), "DML chunked deve fatiar por R_E_C_N_O_ BETWEEN");
    assert.ok(engSrc.includes('WebExTableTools():GetDictionaryTableName("SX9")'), "WebExDBEngine:GetTableRelations deve delegar SX9 para WebExTableTools");
    assert.ok(engSrc.includes('WebExTableTools():SQLDeleteChunked('), "PackTable / DeleteWhere deve delegar exclusao em lotes para WebExTableTools:SQLDeleteChunked");
    assert.ok(engSrc.includes('WebExTableTools():SQLSetDeletedChunked(') && engSrc.includes('WebExTableTools():SQLRecallChunked('), "__BatchDeleteOrRecall deve delegar soft-delete/recall em lotes para WebExTableTools");
    assert.ok(engSrc.includes('WebExTableTools():BulkInsertRows(') && engSrc.includes('WebExTableTools():BulkFromAlias('), "BatchImport e ExportToTopconn devem utilizar FWBulk via WebExTableTools");
    assert.ok(engSrc.includes('method LookupPage(jParams) class WebExDBEngine') && engSrc.includes('WebExTableTools():LookupPage(jOpts)'), "WebExDBEngine deve expor LookupPage delegando para WebExTableTools");
    const thSrc = await readFile(resolve(repoRoot, "include/fw.webex.db.studio.th"), "utf8");
    const ctlSrc = await readFile(resolve(repoRoot, "src/fw.webex/mvc/dbstudio/controller/fw.webex.db.studio.controller.tlpp"), "utf8");
    assert.ok(thSrc.includes('FWWEBEX_DBSTUDIO_ACT_LOOKUP_PAGE') && ctlSrc.includes('oEngine:LookupPage(jRequest)'), "Controller MVC deve rotear LOOKUP_PAGE para WebExDBEngine:LookupPage com RBAC");
});

test("73. [CORE][SAFE-IO] WebExSafeIO encapsula IO do Protheus com bloqueio de pastas sensiveis e elevacao temporaria RunElevated (try/finally)", async () => {
    const sioSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.safe.io.tlpp"), "utf8");
    const permSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.permissions.tlpp"), "utf8");
    const engSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.db.engine.tlpp"), "utf8");
    const ssSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.state.store.tlpp"), "utf8");

    for (const sym of [
        "class WebExSafeIO",
        "RunElevated",
        "IsElevated",
        "IsCallerAuthorizedForScope",
        "NormalizePath",
        "IsProtectedPath",
        "ValidatePath",
        "File(",
        "ExistDir(",
        "Directory(",
        "aDir(",
        "MemoRead(",
        "MemoWrite(",
        "FOpen(",
        "FCreate(",
        "FErase(",
        "FRename(",
        "MakeDir(",
        "FWMakeDir(",
        "DirRemove(",
        "CopyFile(",
        "CpyS2T(",
        "CpyT2S("
    ]) {
        assert.ok(sioSrc.includes(sym), "WebExSafeIO deve declarar/implementar " + sym);
    }
    assert.ok(sioSrc.includes("finally") && sioSrc.includes("aSize(__aElevStack, nPrevLen)"), "RunElevated deve restaurar pilha de privilegios em finally");
    assert.ok(sioSrc.includes("\\fwwebex\\security") && sioSrc.includes("appserver.ini"), "WebExSafeIO deve proteger \\fwwebex\\security e appserver.ini");
    assert.ok(permSrc.includes('WebExSafeIO():RunElevated(') && permSrc.includes('"SECURITY"'), "WebExPermissions deve usar elevacao controlada SECURITY");
    assert.ok(engSrc.includes('WebExSafeIO():Directory(') && engSrc.includes('WebExSafeIO():FOpen(') && engSrc.includes('WebExSafeIO():FCreate(') && engSrc.includes('"AUDIT"'), "WebExDBEngine deve rotear IO pelo WebExSafeIO e auditoria por escopo AUDIT");
    assert.ok(ssSrc.includes('WebExSafeIO():RunElevated(') && ssSrc.includes('"STATE"'), "WebExStateStore deve usar elevacao controlada STATE");
    const wxTh = await readFile(resolve(repoRoot, "include/fw.webex.th"), "utf8");
    const ptTh = await readFile(resolve(repoRoot, "include/fw.webex.parmtype.th"), "utf8");
    assert.ok(wxTh.includes('fw.webex.parmtype.th') && ptTh.includes('AS CODEBLOCK') && ptTh.includes('AS BLOCK'), "fw.webex.th deve incluir fw.webex.parmtype.th com extensao PARAMTYPE AS CODEBLOCK -> AS BLOCK");
});

test("74. [CORE][TOOLS-SUITE] WebExMutex, WebExCache, WebExSX1Tools, WebExFileStream, WebExExecTools e expansao WebExTableTools", async () => {
    const mtxSrc  = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.mutex.tlpp"), "utf8");
    const cchSrc  = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.cache.tlpp"), "utf8");
    const sx1Src  = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.sx1.tools.tlpp"), "utf8");
    const fsSrc   = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.file.stream.tlpp"), "utf8");
    const excSrc  = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.exec.tools.tlpp"), "utf8");
    const tblSrc  = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.table.tools.tlpp"), "utf8");
    const sioSrc  = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.safe.io.tlpp"), "utf8");
    const permSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.permissions.tlpp"), "utf8");
    const ssSrc   = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.state.store.tlpp"), "utf8");
    const lstSrc  = await readFile(resolve(repoRoot, "bin/patches/makepatch.lst"), "utf8");

    // 1. WebExMutex
    for (const sym of ["class WebExMutex", "NormalizeKey(", "Lock(", "UnLock(", "WithLock(", "GetLockFile(", "LockByFile(", "UnLockByFile("]) {
        assert.ok(mtxSrc.includes(sym), "WebExMutex deve declarar/implementar " + sym);
    }
    assert.ok(mtxSrc.includes("finally") && mtxSrc.includes('WebExSafeIO():RunElevated(') && mtxSrc.includes('"LOCK"'), "WebExMutex deve liberar lock em finally e usar escopo LOCK do WebExSafeIO");

    // 2. WebExCache
    for (const sym of ["class WebExCache", "Set(", "Get(", "Has(", "GetOrSet(", "GetSection(", "DelProperty(", "DelSection(", "ListSections(", "Clean("]) {
        assert.ok(cchSrc.includes(sym), "WebExCache deve declarar/implementar " + sym);
    }

    // 3. WebExSX1Tools
    for (const sym of ["class WebExSX1Tools", "GetGroupQuestions(", "ToParamBoxConfig(", "SetMVParFromJson(", "GetMVParAsJson("]) {
        assert.ok(sx1Src.includes(sym), "WebExSX1Tools deve declarar/implementar " + sym);
    }
    assert.ok(sx1Src.includes('WebExTableTools():GetDictionaryTableName("SX1")'), "WebExSX1Tools deve resolver SX1 via WebExTableTools:GetDictionaryTableName");

    // 4. WebExFileStream
    for (const sym of ["class WebExFileStream", "ReadLinesPage(", "ReadTailLines(", "CountLines(", "FindFiles(", "AppendLine("]) {
        assert.ok(fsSrc.includes(sym), "WebExFileStream deve declarar/implementar " + sym);
    }
    assert.ok(fsSrc.includes("WebExSafeIO():Directory(") && fsSrc.includes("WebExSafeIO():ValidatePath("), "WebExFileStream deve validar caminhos e percorrer diretorios via WebExSafeIO");

    // 5. WebExExecTools
    for (const sym of ["class WebExExecTools", "GetAutoGRLog(", "GetAutoGRLogAsJson(", "NewTaskStatus(", "GetCallStack(", "IsInCallStackAny(", "SecsToHMS(", "HMSToSecs(", "EstimateRemaining(", "StripHTML(", "NoAccent(", "StrCount("]) {
        assert.ok(excSrc.includes(sym), "WebExExecTools deve declarar/implementar " + sym);
    }

    // 6. Expansao WebExTableTools
    for (const sym of ["FieldPosCached(", "FieldGetCached(", "FieldPutCached(", "ClearFieldPosCache(", "TmpTableName(", "TmpTableDrop(", "QueryToTmpTable(", "SQLTruncateField(", "GetSX9RelationTree("]) {
        assert.ok(tblSrc.includes(sym), "WebExTableTools deve declarar/implementar " + sym);
    }
    assert.ok(tblSrc.includes('WebExTableTools():GetDictionaryTableName("SX9")'), "GetSX9RelationTree deve resolver SX9 via GetDictionaryTableName");

    // 7. Integracao nos componentes core (SafeIO LOCK, Permissions Cache+Mutex, StateStore Mutex)
    assert.ok(sioSrc.includes('case (cUpScope == "LOCK")') && sioSrc.includes('\\fwwebex\\locks'), "WebExSafeIO deve autorizar escopo LOCK e proteger \fwwebex\locks");
    assert.ok(permSrc.includes('WebExCache():Get("ACL_CONFIG"') && permSrc.includes('WebExCache():Set("ACL_CONFIG"') && permSrc.includes('WebExMutex():WithLock("ACL_'), "WebExPermissions deve usar WebExCache (TTL 30s) e WebExMutex em SaveAccessConfig");
    assert.ok(ssSrc.includes('WebExMutex():WithLock("STATE_'), "WebExStateStore deve proteger escrita/remocao de buckets com WebExMutex");

    // 8. makepatch.lst sincronizado com todas as 5 novas classes core
    // 7b. WebExStackTools (core callstack inspection baseado em dna.tech.StackTools)
    const stkSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.stack.tools.tlpp"), "utf8");
    for (const sym of ["class WebExStackTools", "StackCount(", "GetCallStack(", "GetCallStackSources(", "IsInCallStack(", "IsInStackCall(", "IsInSourceStack(", "GetProcName("]) {
        assert.ok(stkSrc.includes(sym), "WebExStackTools deve declarar/implementar " + sym);
    }
    assert.ok(sioSrc.includes("WebExStackTools():IsInSourceStack(") && sioSrc.includes("WebExStackTools():GetCallStack("), "WebExSafeIO deve consultar pilha via WebExStackTools");

    for (const f of ["fw.webex.mutex.tlpp;", "fw.webex.cache.tlpp;", "fw.webex.sx1.tools.tlpp;", "fw.webex.file.stream.tlpp;", "fw.webex.exec.tools.tlpp;", "fw.webex.stack.tools.tlpp;"]) {
        assert.ok(lstSrc.includes(f), "bin/patches/makepatch.lst deve conter " + f);
    }
});

test("75. [CORE][COMPONENT] WebExOptionPicker (selecao unica, multipla, reversivel, inverter, reverter e navegacao por setas/celula)", async () => {
    const tlppSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/component/fw.webex.option.picker.tlpp"), "utf8");
    const jsSrc   = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.option.picker.js"), "utf8");
    const cssSrc  = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.option.picker.css"), "utf8");
    const ex084   = await readFile(resolve(repoRoot, "src/fw.webex/tests/fw.webex.examples/084/fw.webex.example.084.tlpp"), "utf8");
    const lstSrc  = await readFile(resolve(repoRoot, "bin/patches/makepatch.lst"), "utf8");

    for (const sym of [
        "class WebExOptionPicker from WebExControl",
        "SetMode(",
        "SetReversible(",
        "SetExtraControl(",
        "AddOption(",
        "GetConfigJson(",
        "GetRequiredResources("
    ]) {
        assert.ok(tlppSrc.includes(sym), "WebExOptionPicker TL++ deve conter " + sym);
    }
    assert.ok(cssSrc.includes(".fwwebex-optp") && cssSrc.includes(".is-cell-active"), "CSS OptionPicker deve estilizar cards e celula ativa");
    assert.ok(ex084.includes("U_FWWebExExample_084") && ex084.includes("WebExOptionPicker():New("), "Example 084 deve demonstrar WebExOptionPicker");
    const ex000 = await readFile(resolve(repoRoot, "src/fw.webex/tests/fw.webex.examples/000/fw.webex.example.000.tlpp"), "utf8");
    assert.ok(ex000.includes("|084"), "Example 000 deve registrar o Example 084 em TOTVSFeatures -> Forms & Lookups");

    // Execucao em VM isolada do store de selecao (SINGLE reversivel + MULTIPLE + invert + revert + extraValue)
    const sandbox = { window: {}, globalThis: {} };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(jsSrc, sandbox);
    const picker = sandbox.FWWebEx.OptionPicker;
    assert.ok(picker && typeof picker.createStore === "function" && typeof picker.mount === "function" && typeof picker.openModal === "function", "FWWebEx.OptionPicker deve expor createStore, mount e openModal");

    // Teste 1: SINGLE reversivel (desmarca ao clicar novamente)
    const sSingle = picker.createStore({
        mode: "SINGLE",
        reversible: true,
        options: [{ key: "01", label: "Filial 01", selected: true }, { key: "02", label: "Filial 02" }]
    });
    assert.deepEqual(Array.from(sSingle.getSelectedKeys()), ["01"]);
    sSingle.toggle("01");
    assert.deepEqual(Array.from(sSingle.getSelectedKeys()), [], "SINGLE reversivel deve permitir desmarcar o item selecionado");
    sSingle.revert(false);
    assert.deepEqual(Array.from(sSingle.getSelectedKeys()), ["01"], "revert() deve restaurar a selecao anterior");

    // Teste 2: MULTIPLE + invert + extraValue + revert inicial
    const sMulti = picker.createStore({
        mode: "MULTIPLE",
        reversible: true,
        extraControl: { choices: ["INNER", "LEFT"], defaultValue: "INNER" },
        options: [
            { key: "SRB", label: "SRB", selected: true, extraValue: "INNER" },
            { key: "SRD", label: "SRD", selected: false },
            { key: "SRC", label: "SRC", selected: false }
        ]
    });
    sMulti.invert();
    assert.deepEqual(Array.from(sMulti.getSelectedKeys()).sort(), ["SRC", "SRD"], "invert() deve inverter selecao");
    sMulti.setExtraValue("SRD", "LEFT");
    const srdItem = sMulti.getSelectedList().find((x) => x.key === "SRD");
    assert.equal(srdItem.extraValue, "LEFT", "setExtraValue deve atualizar controle auxiliar do item");
    sMulti.revert(true);
    assert.deepEqual(Array.from(sMulti.getSelectedKeys()), ["SRB"], "revert(true) deve restaurar snapshot inicial");

    for (const f of ["fw.webex.option.picker.tlpp;", "fw.webex.option.picker.js;", "fw.webex.option.picker.css;", "fw.webex.example.084.tlpp;"]) {
        assert.ok(lstSrc.includes(f), "makepatch.lst deve conter " + f);
    }
});

test("76. [FASE 22.3][NX-036] FWWebEx REST Gateway MVC (Fase 1 MVP): stateless, RBAC, AST filter, JsonView e Postman v2.1", async () => {
    const gwFiles = [
        "include/fw.webex.rest.gateway.th",
        "src/fw.webex/mvc/restgateway/model/fw.webex.rest.policy.tlpp",
        "src/fw.webex/mvc/restgateway/model/fw.webex.rest.registry.tlpp",
        "src/fw.webex/mvc/restgateway/model/fw.webex.rest.gateway.model.tlpp",
        "src/fw.webex/mvc/restgateway/view/fw.webex.rest.json.view.tlpp",
        "src/fw.webex/mvc/restgateway/controller/fw.webex.rest.gateway.controller.tlpp",
    ];

    for (const rel of gwFiles) {
        const raw = await readFile(resolve(repoRoot, rel));
        for (const b of raw) {
            assert.ok(b < 128, `${rel} deve ser 100% ASCII 7-bit`);
        }
        const text = raw.toString("utf8");
        const maxLine = Math.max(...text.split(/\r?\n/).map((l) => Buffer.byteLength(l, "utf8")));
        assert.ok(maxLine <= 4096, `${rel} excedeu limite de 4096 bytes/linha (${maxLine})`);

        if (rel.endsWith(".tlpp")) {
            // Zero static mutavel de modulo nos arquivos do REST Gateway
            assert.ok(!/^\s*static\s+(?!method\b|function\b)/im.test(text), `${rel} nao pode declarar variavel static mutavel`);
            assert.ok(!/\b__ExecMacro\s*\(/i.test(text), `${rel} nao pode invocar __ExecMacro`);
            assert.ok(!/\bMemoRead\s*\(/i.test(text), `${rel} nao pode invocar MemoRead`);
            assert.ok(!/\bDirectory\s*\(/i.test(text), `${rel} nao pode invocar Directory`);
        }
    }

    const ctrlSrc = await readFile(resolve(repoRoot, "src/fw.webex/mvc/restgateway/controller/fw.webex.rest.gateway.controller.tlpp"), "utf8");
    assert.ok(ctrlSrc.includes('@Post(endpoint="/fwwebex/v1/rpc"'), "Controller deve expor @Post /fwwebex/v1/rpc");
    assert.ok(ctrlSrc.includes('@Get(endpoint="/fwwebex/v1/health"'), "Controller deve expor @Get /fwwebex/v1/health");
    assert.ok(ctrlSrc.includes("TOKEN_IN_QUERY_FORBIDDEN") || ctrlSrc.includes("FWWEBEX_REST_ERR_TOKEN_IN_QUERY"), "Controller deve rejeitar token em query string");

    const modelSrc = await readFile(resolve(repoRoot, "src/fw.webex/mvc/restgateway/model/fw.webex.rest.gateway.model.tlpp"), "utf8");
    assert.ok(modelSrc.includes("method BuildFilterSQL("), "Model deve implementar AST BuildFilterSQL");
    assert.ok(modelSrc.includes("WebExFileLogger():BeginSession") && modelSrc.includes("EndSessionTo"), "Model deve auditar com WebExFileLogger ownership por profundidade");
    assert.ok(modelSrc.includes("WebExMessaging():SendMessage"), "Model deve publicar auditoria no WebExMessaging");

    const viewSrc = await readFile(resolve(repoRoot, "src/fw.webex/mvc/restgateway/view/fw.webex.rest.json.view.tlpp"), "utf8");
    assert.ok(viewSrc.includes("method BuildEnvelope(") && viewSrc.includes("X-Content-Type-Options"), "JsonView deve projetar envelope padrao e headers seguros");

    const postmanRaw = await readFile(resolve(repoRoot, "docs/postman/fwwebex-rest-gateway.postman_collection.json"), "utf8");
    const postman = JSON.parse(postmanRaw);
    assert.ok(postman.info && postman.info.schema.includes("v2.1.0"), "Postman collection deve usar schema v2.1.0");
    assert.ok(Array.isArray(postman.item) && postman.item.length >= 9, "Postman collection deve cobrir health e todas as 8 actions MVP");
    const tokenVar = (postman.variable || []).find((v) => v.key === "bearerToken");
    assert.ok(tokenVar && tokenVar.value === "", "Postman collection nao pode conter token chumbado");
});

test("77. [FASE 22.3][NX-036] Example 086 - REST Gateway Single-EntryPoint Playground (TWebChannel + HTTP REST)", async () => {
    const rel = "src/fw.webex/tests/fw.webex.examples/086/fw.webex.example.086.tlpp";
    const raw = await readFile(resolve(repoRoot, rel));
    for (const b of raw) {
        assert.ok(b < 128, `${rel} deve ser 100% ASCII 7-bit`);
    }
    const text = raw.toString("utf8");
    const maxLine = Math.max(...text.split(/\r?\n/).map((l) => Buffer.byteLength(l, "utf8")));
    assert.ok(maxLine <= 4096, `${rel} excedeu limite de 4096 bytes/linha (${maxLine})`);
    assert.ok(!/^\s*static\s+(?!method\b|function\b|procedure\b)/im.test(text), `${rel} nao pode declarar static mutavel`);

    assert.ok(text.includes("procedure U_FWWebExExample_086()"), "Example 086 deve expor U_FWWebExExample_086");
    assert.ok(text.includes("WebExRestGatewayController():New("), "Example 086 deve instanciar WebExRestGatewayController");
    assert.ok(text.includes("oCtrl:DispatchRaw("), "Example 086 deve despachar via DispatchRaw no modo In-Process");
    assert.ok(text.includes("WebExCustomDispatcher():RegisterRoute("), "Example 086 deve registrar rotas no WebExCustomDispatcher");
    assert.ok(text.includes('WebExMessaging():Subscribe("WebExRestGateway"'), "Example 086 deve assinar auditoria do WebExMessaging");
    assert.ok(text.includes("DEMO.ECHO") && text.includes("DEMO.SERVER_TIME") && text.includes("DEMO.SOMA"), "Example 086 deve registrar RPCs demo na allowlist");
    const consoleSrc = await readFile(resolve(repoRoot, "src/fw.webex/mvc/restgateway/view/fw.webex.rest.console.view.tlpp"), "utf8");
    const bundle086 = text + "\n" + consoleSrc;
    assert.ok(text.includes("WebExRestConsoleView():New()"), "Example 086 deve delegar a UI para WebExRestConsoleView");
    assert.ok(bundle086.includes("/fwwebex/v1/rpc") && bundle086.includes("/fwwebex/v1/health") && bundle086.includes("/fwwebex/v1/openapi.json") && bundle086.includes("fetch(url, opts)"), "Example 086 / ConsoleView deve suportar modo HTTP REST real e OpenAPI");
    assert.ok(bundle086.includes('GetPvProfString("HTTPREST"') && bundle086.includes("GetSrvIniName()"), "ConsoleView deve detectar Base URL REST via appserver.ini [HTTPREST]/[HTTPURI] usando GetSrvIniName()");

    const ex000 = await readFile(resolve(repoRoot, "src/fw.webex/tests/fw.webex.examples/000/fw.webex.example.000.tlpp"), "utf8");
    assert.ok(ex000.includes("086"), "Example 000 deve registrar o Example 086");
});

test("78. [FASE 22.4][NX-036 Fase 2] REST Gateway Hardening (RateLimit, HMAC/Nonce, Legacy, Content Negotiation CSV/XML, OpenAPI 3.0.3 e ConsoleView)", async () => {
    const f2Files = [
        "include/fw.webex.rest.gateway.th",
        "src/fw.webex/mvc/restgateway/model/fw.webex.rest.policy.tlpp",
        "src/fw.webex/mvc/restgateway/model/fw.webex.rest.registry.tlpp",
        "src/fw.webex/mvc/restgateway/model/fw.webex.rest.security.tlpp",
        "src/fw.webex/mvc/restgateway/model/fw.webex.rest.gateway.model.tlpp",
        "src/fw.webex/mvc/restgateway/view/fw.webex.rest.json.view.tlpp",
        "src/fw.webex/mvc/restgateway/view/fw.webex.rest.csv.view.tlpp",
        "src/fw.webex/mvc/restgateway/view/fw.webex.rest.xml.view.tlpp",
        "src/fw.webex/mvc/restgateway/view/fw.webex.rest.console.view.tlpp",
        "src/fw.webex/mvc/restgateway/controller/fw.webex.rest.gateway.controller.tlpp",
    ];

    for (const rel of f2Files) {
        const raw = await readFile(resolve(repoRoot, rel));
        for (const b of raw) {
            assert.ok(b < 128, `${rel} deve ser 100% ASCII 7-bit`);
        }
        const text = raw.toString("utf8");
        const lines = text.split(/\r?\n/);
        const maxLine = Math.max(...lines.map((l) => Buffer.byteLength(l, "utf8")));
        assert.ok(maxLine <= 4096, `${rel} excedeu limite de 4096 bytes/linha (${maxLine})`);
        assert.ok(text.endsWith("\n"), `${rel} deve terminar com EOL no EOF`);
        const trailing = lines.findIndex((l) => /[ \t]+$/.test(l));
        assert.equal(trailing, -1, `${rel} nao pode conter espacos a direita (linha ${trailing + 1})`);

        if (rel.endsWith(".tlpp")) {
            assert.ok(!/^\s*static\s+(?!method\b|function\b|procedure\b)/im.test(text), `${rel} nao pode declarar variavel static mutavel`);
            assert.ok(!/\b__ExecMacro\s*\(/i.test(text), `${rel} nao pode invocar __ExecMacro`);
            assert.ok(!/\bMemoRead\s*\(/i.test(text), `${rel} nao pode invocar MemoRead`);
            assert.ok(!/\bDirectory\s*\(/i.test(text), `${rel} nao pode invocar Directory`);
        }
    }

    const secSrc = await readFile(resolve(repoRoot, "src/fw.webex/mvc/restgateway/model/fw.webex.rest.security.tlpp"), "utf8");
    assert.ok(secSrc.includes("method CheckRateLimit(") && secSrc.includes("WebExMutex():WithLock") && secSrc.includes("WebExCache():Set"), "WebExRestSecurity deve implementar Rate Limit via WebExMutex + WebExCache");
    assert.ok(secSrc.includes("method VerifyHmacAndNonce(") && secSrc.includes("FWWEBEX_REST_ERR_REPLAY_DETECTED"), "WebExRestSecurity deve validar HMAC + Nonce anti-replay");
    assert.ok(secSrc.includes("method TranslateLegacyPayload(") && secSrc.includes("FWWEBEX_REST_ERR_LEGACY_FORBIDDEN"), "WebExRestSecurity deve bloquear primitivas legadas perigosas");

    const polSrc = await readFile(resolve(repoRoot, "src/fw.webex/mvc/restgateway/model/fw.webex.rest.policy.tlpp"), "utf8");
    assert.ok(polSrc.includes("RA_SENHA") && polSrc.includes("RA_CIC") && polSrc.includes("RA_SALARIO"), "WebExRestPolicy deve bloquear RA_SALARIO, RA_SENHA e RA_CIC por padrao");

    const ctrlSrc = await readFile(resolve(repoRoot, "src/fw.webex/mvc/restgateway/controller/fw.webex.rest.gateway.controller.tlpp"), "utf8");
    assert.ok(ctrlSrc.includes('@Get(endpoint="/fwwebex/v1/openapi.json"'), "Controller deve expor @Get /fwwebex/v1/openapi.json");
    assert.ok(ctrlSrc.includes("method ResolveResponseFormat(") && ctrlSrc.includes("WebExRestCsvView") && ctrlSrc.includes("WebExRestXmlView"), "Controller deve implementar Content Negotiation (JSON/CSV/XML)");
    assert.ok(ctrlSrc.includes("X-RateLimit-Limit") && ctrlSrc.includes("Retry-After"), "Controller deve emitir headers de Rate Limiting");

    const modSrc = await readFile(resolve(repoRoot, "src/fw.webex/mvc/restgateway/model/fw.webex.rest.gateway.model.tlpp"), "utf8");
    assert.ok(modSrc.includes("method BuildOpenApiSpec(") && modSrc.includes('"3.0.3"'), "Model deve gerar especificacao OpenAPI 3.0.3");

    const consoleSrc = await readFile(resolve(repoRoot, "src/fw.webex/mvc/restgateway/view/fw.webex.rest.console.view.tlpp"), "utf8");
    assert.ok(consoleSrc.includes("beginContent var cJS") && consoleSrc.includes("endContent") && consoleSrc.includes("WebExHelper():StrReplaceEx"), "WebExRestConsoleView deve usar beginContent/endContent + StrReplaceEx");
    assert.ok(consoleSrc.includes("ex086_preset_q") && consoleSrc.includes("ex086_nav_prev") && consoleSrc.includes("ex086_fmt"), "WebExRestConsoleView deve conter barra de navegacao de cenarios e seletor de formato Accept");

    // Guardas anti-regressao da WebExRestConsoleView (DOM, StrReplaceEx variadico, TWebChannel, IPsBind, auditoria)
    assert.ok(!/\(\):New\([^)]*\):/.test(consoleSrc), "WebExRestConsoleView nao pode encadear metodos direto em construtor ():New(): (AdvPL/TL++ Syntax Error)");
    assert.ok(consoleSrc.includes("WebExBody():New()") && consoleSrc.includes("WebExMain():New()") && consoleSrc.includes("WebExContainer():New("), "WebExRestConsoleView deve montar conteudo dentro de WebExBody -> WebExMain -> WebExContainer");
    assert.ok(!/StrReplaceEx\s*\([^,]+,\s*\{\s*;?\s*\r?\n?\s*\{/.test(consoleSrc), "StrReplaceEx exige pares variadicos (nao array aninhado de pares)");
    assert.ok(consoleSrc.includes("TWebChannel.onAdvplToJs(") && consoleSrc.includes("TWebChannel.send(String(action), JSON.stringify("), "sendChannel deve usar contrato TWebChannel.send(cEvent, cJson) + onAdvplToJs (sem passar callback clonavel)");
    assert.ok(consoleSrc.includes('"IPsBind"') && consoleSrc.includes("refreshAudit(false)"), "WebExRestConsoleView deve preservar IPsBind e refreshAudit(false) automatico");
    assert.ok(secSrc.includes("method DecodeJwtPayload(") && secSrc.includes("method ParseAuthContext("), "WebExRestSecurity deve suportar DecodeJwtPayload e ParseAuthContext (Dual Auth + JWT)");
    assert.ok(modSrc.includes("protheusBasicAuth") && modSrc.includes("bearerFormat") && modSrc.includes("JWT"), "OpenAPI 3.0.3 deve documentar Protheus Basic, Bearer JWT e X-FWWebEx-Token");
    assert.ok(consoleSrc.includes("/api/oauth2/v1/token") && consoleSrc.includes("grant_type") && consoleSrc.includes("refresh_token") && consoleSrc.includes("ex086_gw_token") && consoleSrc.includes("max-width: 100%"), "WebExRestConsoleView deve suportar Dual Auth (Basic/JWT + Refresh + X-FWWebEx-Token) e layout full-viewport");

    // Valida sintaxe do bloco JS embutido em WebExRestConsoleView via vm.Script
    const mJs = consoleSrc.match(/beginContent var cJS\r?\n([\s\S]*?)\r?\n\s*endContent/);
    assert.ok(mJs && mJs[1], "Bloco JS de WebExRestConsoleView deve ser extraivel");
    new vm.Script(mJs[1], { filename: "fw.webex.rest.console.view.js" });
});

test("79. [FASE 21.5][NX-034] DBStudio Governanca: Auditoria JSONL + Rollback Assistido, Navegacao SX9 (Pai -> Filho) e Data Profiling", async () => {
    const nx034Files = [
        "include/fw.webex.db.studio.th",
        "src/fw.webex/core/tools/fw.webex.db.engine.tlpp",
        "src/fw.webex/mvc/dbstudio/controller/fw.webex.db.studio.controller.tlpp",
        "src/fw.webex/mvc/dbstudio/view/fw.webex.db.studio.view.tlpp",
        "src/resource/js/fw.webex.db.studio.gov.js",
        "src/resource/css/fw.webex.db.studio.gov.css",
        "src/resource/js/fw.webex.db.studio.js",
        "src/fw.webex/core/component/fw.webex.filter.builder.tlpp",
        "src/resource/js/fw.webex.filter.builder.js",
        "src/resource/css/fw.webex.filter.builder.css"
    ];

    for (const rel of nx034Files) {
        const raw = await readFile(resolve(repoRoot, rel));
        for (const b of raw) {
            assert.ok(b < 128, `${rel} deve ser 100% ASCII 7-bit`);
        }
        const text = raw.toString("utf8");
        const lines = text.split(/\r?\n/);
        const maxLine = Math.max(...lines.map((l) => Buffer.byteLength(l, "utf8")));
        assert.ok(maxLine <= 4096, `${rel} excedeu limite de 4096 bytes/linha (${maxLine})`);
        assert.ok(text.endsWith("\n"), `${rel} deve terminar com EOL no EOF`);
        if (rel.endsWith(".tlpp") || rel.endsWith(".th") || rel.includes(".gov.")) {
            const trailing = lines.findIndex((l) => /[ \t]+$/.test(l));
            assert.equal(trailing, -1, `${rel} nao pode conter espacos em branco no fim da linha (L${trailing + 1})`);
        }
        if (rel.endsWith(".tlpp")) {
            assert.ok(!/\(\):New\([^)]*\):/i.test(text), `${rel} nao pode encadear metodo direto em ():New():`);
        }
    }

    const thSrc   = await readFile(resolve(repoRoot, "include/fw.webex.db.studio.th"), "utf8");
    const engSrc  = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.db.engine.tlpp"), "utf8");
    const ctrlSrc = await readFile(resolve(repoRoot, "src/fw.webex/mvc/dbstudio/controller/fw.webex.db.studio.controller.tlpp"), "utf8");
    const vwSrc   = await readFile(resolve(repoRoot, "src/fw.webex/mvc/dbstudio/view/fw.webex.db.studio.view.tlpp"), "utf8");
    const fbTlpp  = await readFile(resolve(repoRoot, "src/fw.webex/core/component/fw.webex.filter.builder.tlpp"), "utf8");
    const fbJs    = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.filter.builder.js"), "utf8");
    const govJs   = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.gov.js"), "utf8");
    const sduJs   = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.js"), "utf8");
    const lstSrc  = await readFile(resolve(repoRoot, "bin/patches/makepatch.lst"), "utf8");

    assert.ok(thSrc.includes('FWWEBEX_DBSTUDIO_ACT_AUDIT_LIST') && thSrc.includes('FWWEBEX_DBSTUDIO_ACT_PROFILE_COL'), "fw.webex.db.studio.th deve declarar AUDIT_LIST e PROFILE_COLUMN");
    assert.ok(engSrc.includes("method ReadAuditLog(jParams) class WebExDBEngine") && engSrc.includes("method ProfileColumn(jParams) class WebExDBEngine"), "WebExDBEngine deve implementar ReadAuditLog e ProfileColumn");
    assert.ok(ctrlSrc.includes("FWWEBEX_DBSTUDIO_ACT_AUDIT_LIST") && ctrlSrc.includes("FWWEBEX_DBSTUDIO_ACT_PROFILE_COL"), "Controller deve rotear AUDIT_LIST e PROFILE_COLUMN");
    assert.ok(vwSrc.includes("fw.webex.db.studio.gov.js") && vwSrc.includes("fw.webex.db.studio.gov.css"), "View deve registrar fw.webex.db.studio.gov.{js,css}");
    assert.ok(fbTlpp.includes("class WebExFilterBuilder from WebExControl") && fbTlpp.includes("fw.webex.filter.builder.js"), "Core WebExFilterBuilder deve herdar WebExControl e declarar GetRequiredResources");
    assert.ok(vwSrc.includes("fw.webex.filter.builder.js") && vwSrc.includes("fw.webex.filter.builder.css"), "WebExDBStudioView deve carregar fw.webex.filter.builder.{js,css}");
    assert.ok(lstSrc.includes("fw.webex.db.studio.gov.js;") && lstSrc.includes("fw.webex.filter.builder.tlpp;") && lstSrc.includes("fw.webex.filter.builder.js;"), "makepatch.lst deve listar gov e filter.builder");
    assert.ok(sduJs.includes("data-sdu-gov-audit") && sduJs.includes("data-sdu-gov-sx9") && sduJs.includes("data-sdu-gov-profile") && sduJs.includes("data-sdu-row-sx9"), "db.studio.js deve integrar menu Governanca e botao SX9 por linha");

    const sandbox = { globalThis: {} };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    vm.runInNewContext(fbJs, sandbox, { filename: "fw.webex.filter.builder.js" });
    vm.runInNewContext(govJs, sandbox, { filename: "fw.webex.db.studio.gov.js" });
    const gov = sandbox.FWWebEx && sandbox.FWWebEx.DBStudioGov;
    assert.ok(gov && typeof gov.buildRollbackScript === "function" && typeof gov.buildSx9DrillDownFilter === "function" && typeof gov.computeLocalProfile === "function", "FWWebEx.DBStudioGov deve expor helpers puros");

    // 1. Rollback assistido
    const rbDel = gov.buildRollbackScript({ action: "DELETE_ROW", target: "SA1990", detail: "R_E_C_N_O_=42", ts: "20261229 09:10:00", user: "000000", ok: true });
    assert.equal(rbDel.risk, "LOW");
    assert.equal(rbDel.recno, 42);
    assert.ok(rbDel.sql.includes("UPDATE SA1990 SET D_E_L_E_T_ = ' ', R_E_C_D_E_L_ = 0 WHERE R_E_C_N_O_ = 42;"));

    const rbBatch = gov.buildRollbackScript({ action: "BATCH_DELETE", target: "SC5990", detail: "WHERE C5_NUM = '000123'", ok: true });
    assert.equal(rbBatch.risk, "MEDIUM");
    assert.ok(rbBatch.sql.includes("C5_NUM = '000123'"));

    const rbZap = gov.buildRollbackScript({ action: "ZAP_TABLE", target: "SZ1990", detail: "ZAP", ok: true });
    assert.equal(rbZap.risk, "HIGH");
    assert.ok(rbZap.sql.includes("backup"));

    assert.ok(govJs.includes("fwwebex-dev-modal") && govJs.includes("attachModalWindow"), "DBStudioGov deve reutilizar o padrao de janela modal fwwebex-dev-* + attachModalWindow");
    assert.ok(sduJs.includes("syncChildTabsFromParent") && sduJs.includes("parentLink"), "db.studio.js deve suportar sincronizacao Master-Detail Pai -> Filhos");

    // 2. Navegacao Pai -> Filho SX9 (validando schema real expCdom/domFilialField/cdomFilialField do WebExDBEngine)
    const sx9SraSrb = gov.buildSx9DrillDownFilter(
        { dom: "SRA", cdom: "SRB", domTable: "SRA990", cdomTable: "SRB990", expDom: "RA_MAT", expCdom: "RB_MAT", domFilialField: "RA_FILIAL", cdomFilialField: "RB_FILIAL", direction: "CHILD" },
        { RA_FILIAL: "01", RA_MAT: "000001", RA_NOME: "TESTE" },
        "SRA"
    );
    assert.equal(sx9SraSrb.direction, "CHILD");
    assert.equal(sx9SraSrb.targetTable, "SRB990");
    assert.equal(sx9SraSrb.where, "RB_FILIAL = '01' AND RB_MAT = '000001'");

    const sx9Child = gov.buildSx9DrillDownFilter(
        { dom: "SC5", cdom: "SC6", domTable: "SC5990", cdomTable: "SC6990", expDom: "C5_NUM", expCDom: "C6_NUM", domFilial: "C5_FILIAL", cdomFilial: "C6_FILIAL", direction: "CHILD" },
        { C5_FILIAL: "01", C5_NUM: "000123", C5_CLIENTE: "000001" },
        "SC5"
    );
    assert.equal(sx9Child.direction, "CHILD");
    assert.equal(sx9Child.targetTable, "SC6990");
    assert.equal(sx9Child.where, "C6_FILIAL = '01' AND C6_NUM = '000123'");

    const sx9Parent = gov.buildSx9DrillDownFilter(
        { dom: "SA1", cdom: "SC5", domTable: "SA1990", cdomTable: "SC5990", expDom: "A1_COD+A1_LOJA", expCDom: "C5_CLIENTE+C5_LOJACLI", domFilial: "A1_FILIAL", cdomFilial: "C5_FILIAL" },
        { C5_FILIAL: "01", C5_CLIENTE: "000001", C5_LOJACLI: "01" },
        "SC5"
    );
    assert.equal(sx9Parent.direction, "PARENT");
    assert.equal(sx9Parent.targetTable, "SA1990");
    assert.ok(sx9Parent.where.includes("A1_COD = '000001'") && sx9Parent.where.includes("A1_LOJA = '01'"));

    // 3. Data Profiling local
    const profNum = gov.computeLocalProfile([
        { VLR: 10 }, { VLR: 20 }, { VLR: 20 }, { VLR: null }, { VLR: "" }
    ], "VLR", 5);
    assert.equal(profNum.totalRows, 5);
    assert.equal(profNum.nonNullCount, 3);
    assert.equal(profNum.nullCount, 2);
    assert.equal(profNum.nullPct, 40);
    assert.equal(profNum.distinctCount, 2);
    assert.equal(profNum.isNumeric, true);
    assert.equal(profNum.minVal, "10");
    assert.equal(profNum.maxVal, "20");
    assert.equal(profNum.sumVal, 50);
    assert.equal(profNum.topValues[0].value, "20");
    assert.equal(profNum.topValues[0].count, 2);

    // 4. Componente Core reutilizavel FWWebEx.FilterBuilder + delegacao DBStudioGov
    const fb = sandbox.FWWebEx && sandbox.FWWebEx.FilterBuilder;
    assert.ok(fb && typeof fb.buildExpression === "function" && typeof fb.combineWhereClauses === "function" && typeof fb.filterFields === "function" && typeof fb.mount === "function" && typeof fb.openModal === "function", "FWWebEx.FilterBuilder deve expor API generica reutilizavel");
    const searchedFields = fb.filterFields([
        { name: "SRA.RA_FILIAL", title: "Filial", type: "C" },
        { name: "SRA.RA_MAT", title: "Matricula", type: "C" },
        { name: "SRD.RD_DATARQ", title: "Data Arq", type: "C" },
        { name: "SRV.RV_DESC", title: "Desc Verba", type: "C" }
    ], "srd datarq");
    assert.equal(searchedFields.total, 1, "FilterBuilder.filterFields deve pesquisar por multiplos termos em alias, campo e titulo");
    assert.equal(searchedFields.items[0].name, "SRD.RD_DATARQ");
    assert.equal(typeof gov.combineWhereClauses, "function");
    assert.equal(typeof gov.buildFilterExpression, "function");
    const expr = gov.buildFilterExpression([
        { kind: "cond", field: "RD_DATARQ", op: ">=", value: "202601", connector: "AND" },
        {
            kind: "group",
            connector: "AND",
            children: [
                { kind: "cond", field: "RD_PD", op: "IN", value: "001, 049", connector: "OR" },
                { kind: "cond", field: "RD_VALOR", op: ">", value: "1000", connector: "AND" }
            ]
        },
        { kind: "cond", field: "RD_DATPGT", op: ">=", value: "2026-01-01", connector: "AND" }
    ], [
        { name: "RD_DATARQ", type: "C" },
        { name: "RD_PD", type: "C" },
        { name: "RD_VALOR", type: "N" },
        { name: "RD_DATPGT", type: "D" }
    ]);
    assert.equal(expr, "RD_DATARQ >= '202601' AND (RD_PD IN ('001', '049') OR RD_VALOR > 1000) AND RD_DATPGT >= '20260101'");
    assert.equal(
        gov.combineWhereClauses("RD_FILIAL = '01' AND RD_MAT = '000005'", expr),
        "RD_FILIAL = '01' AND RD_MAT = '000005' AND (RD_DATARQ >= '202601' AND (RD_PD IN ('001', '049') OR RD_VALOR > 1000) AND RD_DATPGT >= '20260101')"
    );

    // 5. Persistencia de Filtros Salvos no Profile (WebExStateStore + upsertPreset/removePreset)
    assert.ok(thSrc.includes("FWWEBEX_DBSTUDIO_ACT_SAVE_FILTERS") && thSrc.includes("FWWEBEX_DBSTUDIO_ACT_LOAD_FILTERS"), "fw.webex.db.studio.th deve declarar SAVE_FILTERS e LOAD_FILTERS");
    assert.ok(ctrlSrc.includes("FWWEBEX_DBSTUDIO_ACT_SAVE_FILTERS") && ctrlSrc.includes("FWWEBEX_DBSTUDIO_ACT_LOAD_FILTERS"), "Controller deve rotear SAVE_FILTERS e LOAD_FILTERS");
    let presets = fb.upsertPreset([], { name: "Verbas 2026", table: "SRD990", extraWhere: expr, nodes: [] });
    assert.equal(presets.length, 1);
    presets = fb.upsertPreset(presets, { name: "Verbas 2026", table: "SRD990", extraWhere: "RD_DATARQ >= '202602'", nodes: [] });
    assert.equal(presets.length, 1, "upsertPreset deve atualizar preset existente de mesmo nome/tabela sem duplicar");
    assert.equal(presets[0].extraWhere, "RD_DATARQ >= '202602'");
    presets = fb.removePreset(presets, presets[0].id);
    assert.equal(presets.length, 0);

    // 6. Selecao de Colunas Visiveis via WebExOptionPicker + Profile (SAVE_COLUMNS/LOAD_COLUMNS)
    assert.ok(thSrc.includes("FWWEBEX_DBSTUDIO_COLUMNS_KEY") && thSrc.includes("FWWEBEX_DBSTUDIO_ACT_SAVE_COLUMNS") && thSrc.includes("FWWEBEX_DBSTUDIO_ACT_LOAD_COLUMNS"), "fw.webex.db.studio.th deve declarar COLUMNS_KEY, SAVE_COLUMNS e LOAD_COLUMNS");
    assert.ok(ctrlSrc.includes("FWWEBEX_DBSTUDIO_ACT_SAVE_COLUMNS") && ctrlSrc.includes("FWWEBEX_DBSTUDIO_ACT_LOAD_COLUMNS"), "Controller deve rotear SAVE_COLUMNS e LOAD_COLUMNS");
    const dbStudioJs = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.js"), "utf8");
    assert.ok(dbStudioJs.includes("data-sdu-select-cols") && dbStudioJs.includes("openColumnPickerForTab") && dbStudioJs.includes("root.OptionPicker.openModal"), "DBStudio JS deve integrar botao engrenagem ao FWWebEx.OptionPicker.openModal");
    assert.ok(dbStudioJs.includes("SAVE_COLUMNS") && dbStudioJs.includes("LOAD_COLUMNS"), "DBStudio JS deve persistir colunas visiveis no Profile");
});

test("80. [NX-037][RPO-COMPILER] WebExRpoCompiler generico (Core + MVC Headless) + Gestao de Includes no Servidor + DBStudio", async () => {
    const requiredFiles = [
        "include/fw.webex.rpo.compiler.th",
        "src/fw.webex/core/tools/fw.webex.rpo.compiler.tlpp",
        "src/fw.webex/mvc/rpocompiler/model/fw.webex.rpo.compiler.model.tlpp",
        "src/fw.webex/mvc/rpocompiler/controller/fw.webex.rpo.compiler.controller.tlpp",
        "src/fw.webex/mvc/rpocompiler/view/fw.webex.rpo.compiler.view.tlpp",
        "src/resource/js/fw.webex.rpo.compiler.js",
        "src/resource/css/fw.webex.rpo.compiler.css"
    ];
    for (const rel of requiredFiles) {
        const txt = await readFile(resolve(repoRoot, rel), "utf8");
        assert.ok(txt.length > 100, `Arquivo NX-037 ausente ou vazio: ${rel}`);
    }

    const coreSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.rpo.compiler.tlpp"), "utf8");
    const mdlSrc  = await readFile(resolve(repoRoot, "src/fw.webex/mvc/rpocompiler/model/fw.webex.rpo.compiler.model.tlpp"), "utf8");
    const ctlSrc  = await readFile(resolve(repoRoot, "src/fw.webex/mvc/rpocompiler/controller/fw.webex.rpo.compiler.controller.tlpp"), "utf8");
    const permSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.permissions.tlpp"), "utf8");
    const dbCtl   = await readFile(resolve(repoRoot, "src/fw.webex/mvc/dbstudio/controller/fw.webex.db.studio.controller.tlpp"), "utf8");
    const dbVw    = await readFile(resolve(repoRoot, "src/fw.webex/mvc/dbstudio/view/fw.webex.db.studio.view.tlpp"), "utf8");
    const lstSrc  = await readFile(resolve(repoRoot, "bin/patches/makepatch.lst"), "utf8");
    const rpoJs   = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.rpo.compiler.js"), "utf8");

    // 1. Core headless WebExRpoCompiler: 2-pass RPO efemero + __CompStr + Includes no servidor
    for (const sym of [
        "class WebExRpoCompiler",
        "RPO():New(if(!IsBlind(), .T., nil))",
        "oRpo:PreComp(",
        "oRpo:Compile(",
        "oRpo:ChkSum(",
        "__CompStr(",
        "UploadIncludeFile",
        "UploadIncludesZip",
        "FUnZip(",
        "SyncIncludesFromDir",
        "CheckMissingIncludes",
        "SanitizeIncludeName",
        "CleanAllEphemeral",
        "WebExMutex():WithLock"
    ]) {
        assert.ok(coreSrc.includes(sym), `WebExRpoCompiler deve implementar: ${sym}`);
    }

    // 2. MVC Headless (Model + Controller sem dependencia obrigatoria de View)
    assert.ok(mdlSrc.includes("class WebExRpoCompilerModel") && mdlSrc.includes("WebExPermissions():DenyResponse") && mdlSrc.includes("WebExFileLogger():BeginSession"), "Model MVC deve aplicar RBAC e auditoria");
    assert.ok(ctlSrc.includes("class WebExRpoCompilerController") && ctlSrc.includes("lHeadless") && ctlSrc.includes("HandleAction"), "Controller MVC deve operar em modo headless e rotear acoes RPO_*");

    // 3. Permissoes RBAC + delegacao DBStudio + makepatch.lst
    assert.ok(permSrc.includes('jPolicy["rpoCompiler"]') && permSrc.includes('jDbStudio["dev"]'), "WebExPermissions deve expor presets rpoCompiler e dbStudio.dev");
    assert.ok(dbCtl.includes('Left(cAction, 4) == "RPO_"') && dbCtl.includes("WebExRpoCompilerController():New"), "WebExDBStudioController deve delegar acoes RPO_* ao WebExRpoCompilerController");
    assert.ok(dbVw.includes("fw.webex.rpo.compiler.js") && dbVw.includes("fw.webex.rpo.compiler.css"), "WebExDBStudioView deve carregar recursos do RpoCompiler");
    assert.ok(lstSrc.includes("fw.webex.rpo.compiler.tlpp;") && lstSrc.includes("fw.webex.rpo.compiler.js;"), "makepatch.lst deve listar arquivos do RpoCompiler");

    // 4. Runtime JS FWWebEx.RpoCompiler (funcoes puras)
    const sandbox = { FWWebEx: {} };
    vm.runInNewContext(rpoJs, sandbox, { filename: "fw.webex.rpo.compiler.js" });
    const rc = sandbox.FWWebEx && sandbox.FWWebEx.RpoCompiler;
    assert.ok(rc && typeof rc.extractIncludes === "function" && typeof rc.detectEntryPoint === "function" && typeof rc.formatDiagnostic === "function", "FWWebEx.RpoCompiler deve expor API publica");

    const sampleCode = [
        '#include "totvs.ch"',
        '#include "fw.webex.th"',
        'user function FwxDemo()',
        'return("OK")'
    ].join("\n");
    const incs = Array.from(rc.extractIncludes(sampleCode));
    assert.deepEqual(incs, ["prtopdef.ch", "totvs.ch", "fw.webex.th"], "extractIncludes deve incluir prtopdef.ch e todos os #include do fonte");
    assert.equal(rc.detectEntryPoint(sampleCode), "U_FwxDemo()", "detectEntryPoint deve detectar user function com prefixo U_");

    const diag = rc.formatDiagnostic({ ok: false, stage: "PRECOMP", mode: "RPO", errStr: "Include not found", errLine: 2, errCol: 1, missingIncludes: ["totvs.ch"] });
    assert.ok(diag.includes("[FALHA]") && diag.includes("Linha 2") && diag.includes("totvs.ch"), "formatDiagnostic deve formatar linha, coluna e includes ausentes");

    const devJsSrc = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.dev.js"), "utf8");
    const rpoJsSrc = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.rpo.compiler.js"), "utf8");
    assert.match(rpoJsSrc, /data-rpo-cons-copy/);
    assert.match(devJsSrc, /SetDataTable\(\)/);
    assert.doesNotMatch(devJsSrc, /\.:SetTitle\(/);
});

test("81. [NX-037] Reentrant WebExAppRunner render state & DataTables feature loading", async () => {
    const ctrlSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/control/fw.webex.control.tlpp"), "utf8");
    const runnerSrc = await readFile(resolve(repoRoot, "src/fw.webex/contrib/fw.webex.totvs.features/fw.webex.totvs.feature.app.runner.tlpp"), "utf8");

    assert.ok(ctrlSrc.includes("public method ResetRenderState() as variant"), "WebExControl deve declarar ResetRenderState()");
    assert.ok(ctrlSrc.includes("method ResetRenderState() class WebExControl"), "WebExControl deve implementar ResetRenderState()");
    assert.ok(ctrlSrc.includes("oWebExScript:=WebExScript():New(.T.,.T.)"), "GetPageScriptBundle deve instanciar bundle com lScriptUseAddChild=.T.");
    assert.ok(ctrlSrc.includes("__jWebExFeatures[cWebExFeature]:=oWebExFeature") && ctrlSrc.includes("__lHasFeaturesEnabled:=.F."), "AddFeature deve resetar __lHasFeaturesEnabled para carregar novas features em paginas reentrantes");

    assert.ok(runnerSrc.includes('MethIsMemberOf(oWebExPage, "RESETRENDERSTATE", .T.)') && runnerSrc.includes("oWebExPage:ResetRenderState()"), "WebExAppRunner:ShowPage deve desacoplar estado estatico de render apos HTMLFromControl");
    assert.ok(runnerSrc.includes('MethIsMemberOf(oPage, "CLEAN", .T.)') && runnerSrc.includes("oPage:Clean()"), "WebExAppRunner:__RunBuiltPage deve chamar oPage:Clean() antes de FreeObj");
});

test("82. [NX-037][MESSAGING] WebExRpoCompiler integrado ao WebExMessaging (opt-in, memoria segura, sem vazamento) + animacao sync", async () => {
    const thSrc = await readFile(resolve(repoRoot, "include/fw.webex.rpo.compiler.th"), "utf8");
    const tlppSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/tools/fw.webex.rpo.compiler.tlpp"), "utf8");
    const jsSrc = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.rpo.compiler.js"), "utf8");
    const cssSrc = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.rpo.compiler.css"), "utf8");

    assert.match(thSrc, /#define\s+FWWEBEX_RPOCOMP_MSG_SENDER\s+"FWWebEx\.RpoCompiler"/);
    assert.match(thSrc, /#define\s+FWWEBEX_RPOCOMP_CTX_SCOPE\s+"RPO_COMPILER"/);
    assert.match(thSrc, /#define\s+FWWEBEX_RPOCOMP_EVT_START\s+"COMPILE_START"/);
    assert.match(thSrc, /#define\s+FWWEBEX_RPOCOMP_EVT_PRECOMP\s+"PRECOMP_DONE"/);
    assert.match(thSrc, /#define\s+FWWEBEX_RPOCOMP_EVT_COMPILE\s+"COMPILE_DONE"/);
    assert.match(thSrc, /#define\s+FWWEBEX_RPOCOMP_EVT_EXECUTE\s+"EXECUTE_DONE"/);
    assert.match(thSrc, /#define\s+FWWEBEX_RPOCOMP_EVT_INCLUDES\s+"INCLUDES_CHANGED"/);

    assert.match(tlppSrc, /static method PublishEvent\(cEvent as character, jMeta as json\) as numeric/);
    assert.match(tlppSrc, /static method EmitIncludesChanged\(cAction as character, nCopied as numeric, nSkipped as numeric, cFileName as character\) as numeric/);
    assert.match(tlppSrc, /WebExMessaging\(\):HasSubscribers\(FWWEBEX_RPOCOMP_MSG_SENDER/);
    assert.match(tlppSrc, /WebExMessaging\(\):PushContext\(FWWEBEX_RPOCOMP_CTX_SCOPE,\s*jCtx\)/);
    assert.match(tlppSrc, /WebExMessaging\(\):PopContext\(FWWEBEX_RPOCOMP_CTX_SCOPE,\s*nil,\s*nCtxDepth\)/);
    assert.match(tlppSrc, /WebExMessaging\(\):PublishError\(FWWEBEX_RPOCOMP_MSG_SENDER,\s*oLastErr/);
    assert.match(tlppSrc, /WebExMessaging\(\):PublishWarn\(FWWEBEX_RPOCOMP_MSG_SENDER/);
    assert.match(tlppSrc, /FreeObj\(@jMeta\)/);
    assert.match(tlppSrc, /FreeObj\(@jCtx\)/);
    assert.match(tlppSrc, /FreeObj\(@oLastErr\)/);

    // Seguranca: nunca trafegar codigo-fonte, PPO, conteudo de arquivo ou retorno cru no envelope jMeta
    assert.doesNotMatch(tlppSrc, /jMeta\["(source|ppo|expr|content|result)"\]/);

    // Animacao de Sincronizar Pasta
    assert.match(cssSrc, /\.fwwebex-rpo-sync-btn\.is-syncing/);
    assert.match(cssSrc, /@keyframes\s+fwwebex-rpo-spin/);
    assert.match(cssSrc, /@keyframes\s+fwwebex-rpo-indeterminate/);
    assert.match(jsSrc, /function setBusy\(/);
    assert.match(jsSrc, /data-rpo-progress/);

    // Gerador completo de WebExReport no DBStudio
    const devJsSrc = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.db.studio.dev.js"), "utf8");
    assert.match(devJsSrc, /SetCompanyInfo\(/);
    assert.match(devJsSrc, /SetReportFileName\(/);
    assert.match(devJsSrc, /SetEnablePDFExport\(\.T\.\)/);
    assert.match(devJsSrc, /SetBarcode\(/);
    assert.match(devJsSrc, /AddSummaryItem\(/);
    assert.match(devJsSrc, /SetFooterText\(/);
    assert.match(devJsSrc, /SetOnAction\(/);
    assert.match(devJsSrc, /jTotals, jOpts/);
    assert.match(devJsSrc, /beginContent var cLogoSvg/);
    assert.match(devJsSrc, /beginContent var cQuery/);
    assert.match(devJsSrc, /oReport:SetLogo\("data:image\/svg\+xml;base64," \+ Encode64\(AllTrim\(cLogoSvg\)\)\)/);

    // Paridade da barra de WebExReport standalone (Excel .xlsx, PDF Blob, Carrossel split + logo SVG transparente no Dark)
    const rptTlppSrc = await readFile(resolve(repoRoot, "src/fw.webex/core/component/fw.webex.report.tlpp"), "utf8");
    const rptCssSrc = await readFile(resolve(repoRoot, "src/resource/css/fw.webex.report.css"), "utf8");
    assert.match(rptTlppSrc, /cID \+ "_carousel"/);
    assert.match(rptTlppSrc, /cID \+ "_carousel_item"/);
    assert.match(rptTlppSrc, /cID \+ "_carousel_html"/);
    assert.match(rptTlppSrc, /oControls:AddChild\(oCarGrp\)/);
    assert.match(rptTlppSrc, /oBtnXlsxIt:SetFixedID\(cID \+ "_xlsx_item"\)/);
    assert.match(rptTlppSrc, /oBtnPdfIt:SetFixedID\(cID \+ "_pdf_item"\)/);
    assert.doesNotMatch(rptTlppSrc, /\.:self:AddChild\(\.:self\)/);
    assert.match(rptTlppSrc, /static method EnsureUTF8\(cText as character\) as character/);
    assert.match(rptTlppSrc, /WebExReport\(\):NormalizeJsonUTF8\(jCfg\)/);
    assert.match(rptCssSrc, /\.fwwebex-report-logo\[src\^="data:image\/svg\+xml"\]/);

    // shouldUseVectorPdf deve reconhecer logoSrc, barcodeValue, watermark, summary e col.type para preservar espelho fiel em PDF
    const rptJsSrc = await readFile(resolve(repoRoot, "src/resource/js/fw.webex.report.js"), "utf8");
    assert.match(rptJsSrc, /cfg\.logoSrc \|\| cfg\.logoUrl/);
    assert.match(rptJsSrc, /cfg\.barcodeValue \|\| cfg\.barcodeText/);
    assert.match(rptJsSrc, /cfg\.watermark \|\| cfg\.watermarkText/);
});
