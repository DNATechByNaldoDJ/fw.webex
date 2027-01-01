import assert from "node:assert/strict";
import {readFile as fsReadFile} from "node:fs/promises";
import {dirname, resolve} from "node:path";
import {fileURLToPath} from "node:url";
import test, {afterEach} from "node:test";
import vm from "node:vm";

// Rastreia timers criados pelos runtimes em VM (ex.: timeouts de 15s/20s/60s)
// e limpa tudo ao final de cada teste para evitar que o processo Node trave aguardando CTRL+C.
const _origSetTimeout = globalThis.setTimeout;
const _origClearTimeout = globalThis.clearTimeout;
const _origSetInterval = globalThis.setInterval;
const _origClearInterval = globalThis.clearInterval;
const _activeTimeouts = new Set();
const _activeIntervals = new Set();

function setTimeout(fn, ms, ...args) {
    const handle = _origSetTimeout((...cbArgs) => {
        _activeTimeouts.delete(handle);
        if (typeof fn === "function") fn(...cbArgs);
    }, ms, ...args);
    if (Number(ms) >= 500 && handle && typeof handle.unref === "function") {
        handle.unref();
    }
    _activeTimeouts.add(handle);
    return handle;
}
function clearTimeout(handle) {
    _activeTimeouts.delete(handle);
    return _origClearTimeout(handle);
}
function setInterval(fn, ms, ...args) {
    const handle = _origSetInterval(fn, ms, ...args);
    if (handle && typeof handle.unref === "function") {
        handle.unref();
    }
    _activeIntervals.add(handle);
    return handle;
}
function clearInterval(handle) {
    _activeIntervals.delete(handle);
    return _origClearInterval(handle);
}
afterEach(() => {
    for (const h of _activeTimeouts) _origClearTimeout(h);
    _activeTimeouts.clear();
    for (const h of _activeIntervals) _origClearInterval(h);
    _activeIntervals.clear();
});

const __dirname = dirname(fileURLToPath(import.meta.url));
const resRootDir = resolve(__dirname, "../../../../resource");

const EXTERNAL_ASSET_MAP = {
    "fw.webex.totvs.feature.browse.tlpp": ["js/fw.webex.browse.js", "css/fw.webex.browse.css"],
    "fw.webex.totvs.feature.form.view.tlpp": ["js/fw.webex.form.view.js", "css/fw.webex.form.view.css"],
    "fw.webex.totvs.feature.chart.tlpp": ["js/fw.webex.chart.js"],
    "fw.webex.totvs.feature.form.browse.tlpp": ["js/fw.webex.form.browse.branch.js"],
    "fw.webex.group.grid.tlpp": ["js/fw.webex.group.grid.js", "css/fw.webex.group.grid.css"],
    "fw.webex.page.tlpp": ["js/fw.webex.page.js", "js/fw.webex.page.assets.loader.js", "css/fw.webex.page.sunset.css", "css/fw.webex.page.theme.css"],
    "fw.webex.modal.tlpp": ["js/fw.webex.modal.js", "css/fw.webex.modal.css"],
    "fw.webex.tabs.tlpp": ["css/fw.webex.tabs.css"],
    "fw.webex.table.tlpp": ["js/fw.webex.table.js"],
    "fw.webex.tree.tlpp": ["js/fw.webex.tree.js", "css/fw.webex.tree.css"],
    "fw.webex.lookup.tlpp": ["js/fw.webex.lookup.js", "css/fw.webex.lookup.css"],
    "fw.webex.kanban.tlpp": ["js/fw.webex.kanban.js", "css/fw.webex.kanban.css"],
    "fw.webex.calendar.tlpp": ["js/fw.webex.calendar.js", "css/fw.webex.calendar.css"],
    "fw.webex.gantt.tlpp": ["js/fw.webex.gantt.js"],
    "fw.webex.wizard.tlpp": ["js/fw.webex.wizard.js", "css/fw.webex.wizard.css"],
    "fw.webex.pivot.tlpp": ["js/fw.webex.pivot.js"],
    "fw.webex.upload.tlpp": ["js/fw.webex.upload.js"],
    "fw.webex.commandpalette.tlpp": ["js/fw.webex.commandpalette.js", "css/fw.webex.commandpalette.css"],
    "fw.webex.parambox.tlpp": ["js/fw.webex.parambox.js", "css/fw.webex.parambox.css"],
    "fw.webex.notifications.tlpp": ["js/fw.webex.notifications.js", "css/fw.webex.notifications.css"],
    "fw.webex.richeditor.tlpp": ["js/fw.webex.richeditor.js", "css/fw.webex.richeditor.css"],
    "fw.webex.timeline.tlpp": ["js/fw.webex.timeline.js"],
    "fw.webex.approval.tlpp": ["js/fw.webex.approval.js"],
    "fw.webex.signature.tlpp": ["js/fw.webex.signature.js"],
    "fw.webex.feature.datatable.tlpp": ["css/fw.webex.feature.datatable.css", "js/fw.webex.feature.datatable.js"]
};

async function readFile(filePath, enc) {
    const base = String(filePath).split(/[\\/]/).pop();
    const content = await fsReadFile(filePath, enc);
    const extras = EXTERNAL_ASSET_MAP[base];
    if (!extras || enc !== "utf8") return content;
    const parts = [content];
    for (const rel of extras) {
        parts.push(await fsReadFile(resolve(resRootDir, rel), "utf8"));
    }
    return parts.join("\n");
}

async function readResource(relPath) {
    return await fsReadFile(resolve(resRootDir, relPath), "utf8");
}

const browseTlppPath = resolve(__dirname, "../fw.webex.totvs.feature.browse.tlpp");
const browseSource = await readFile(browseTlppPath, "utf8");

function extractRuntime(source) {
    const startMarker = "/* FWWebEx.Browse.Runtime.Start */";
    const endMarker = "/* FWWebEx.Browse.Runtime.End */";
    const start = source.indexOf(startMarker);
    assert.notEqual(start, -1, "Marcador inicial do runtime ausente");
    const end = source.indexOf(endMarker, start);
    assert.notEqual(end, -1, "Marcador final do runtime ausente");
    return source.slice(start + startMarker.length, end).trim();
}

const runtimeCode = extractRuntime(browseSource);

function createRuntimeContext(handler) {
    const listeners = new Set();
    const sent = [];

    const bridge = {
        onAdvplToJs(fn) {
            listeners.add(fn);
            return () => listeners.delete(fn);
        },
        send(type, content) {
            sent.push({type, content});
            const parsed = JSON.parse(content);
            if (typeof handler === "function") {
                queueMicrotask(() => {
                    const reply = handler(type, parsed);
                    if (reply) {
                        for (const fn of [...listeners]) {
                            fn(reply.type, JSON.stringify(reply.payload));
                        }
                    }
                });
            }
            return Promise.resolve();
        }
    };

    const windowObj = {
        FWWebEx: {
            TWebChannel: bridge
        },
        document: {
            querySelector() {
                return null;
            },
            querySelectorAll() {
                return [];
            }
        }
    };

    const sandbox = {
        window: windowObj,
        globalThis: windowObj,
        setTimeout,
        clearTimeout,
        Promise,
        Date,
        Map,
        Object,
        Array,
        String,
        Number,
        Error,
        JSON
    };

    vm.runInNewContext(runtimeCode, sandbox);
    return {
        Browse: windowObj.FWWebEx.Browse,
        sent,
        listeners
    };
}

test("renderLegend gera badge seguro escapando HTML no titulo", () => {
    const {Browse} = createRuntimeContext();
    const html = Browse.renderLegend({color: "GREEN", title: 'Ativo "VIP" <ok>'});
    assert.match(html, /bg-success/);
    assert.match(html, /title="Ativo &quot;VIP&quot; &lt;ok&gt;"/);
    assert.equal(Browse.renderLegend(null), "");
});

test("createAjaxAdapter pagina dados via TWebChannel e entrega formato DataTables", async () => {
    const {Browse, sent} = createRuntimeContext((type, req) => {
        assert.equal(type, "FWWEBEX_BROWSE_PAGE");
        assert.equal(req.browseId, "brw_01");
        assert.equal(req.start, 10);
        assert.equal(req.length, 5);
        assert.equal(req.search, "TOTVS");
        assert.deepEqual(req.order, {column: 2, dir: "desc"});
        return {
            type: "FWWEBEX_BROWSE_PAGE_RESULT",
            payload: {
                id: req.id,
                browseId: req.browseId,
                draw: req.draw,
                ok: true,
                recordsTotal: 42,
                recordsFiltered: 7,
                data: [{__key: 11, col_1: "000011", col_2: "TOTVS SA"}]
            }
        };
    });

    const adapter = Browse.createAjaxAdapter("brw_01");
    const result = await new Promise((resolveResult) => {
        adapter(
            {
                draw: 3,
                start: 10,
                length: 5,
                search: {value: "TOTVS"},
                order: [{column: 2, dir: "desc"}]
            },
            resolveResult
        );
    });

    assert.equal(sent.length, 1);
    assert.equal(result.draw, 3);
    assert.equal(result.recordsTotal, 42);
    assert.equal(result.recordsFiltered, 7);
    assert.equal(result.data.length, 1);
    assert.equal(result.data[0].col_2, "TOTVS SA");
});

test("createAjaxAdapter reporta erro do servidor no callback de status sem quebrar DataTables", async () => {
    let statusMessage = "";
    const {Browse} = createRuntimeContext((type, req) => ({
        type: "FWWEBEX_BROWSE_PAGE_RESULT",
        payload: {
            id: req.id,
            browseId: req.browseId,
            ok: false,
            error: "Alias SA1 nao disponivel"
        }
    }));

    const adapter = Browse.createAjaxAdapter("brw_err", (msg) => {
        statusMessage = msg;
    });

    const result = await new Promise((resolveResult) => {
        adapter({draw: 1, start: 0, length: 10}, resolveResult);
    });

    assert.equal(statusMessage, "Alias SA1 nao disponivel");
    assert.equal(result.data.length, 0);
    assert.equal(result.recordsTotal, 0);
});

test("sendEvent correlaciona respostas concorrentes por id e limpa listeners", async () => {
    const {Browse, listeners} = createRuntimeContext((type, req) => ({
        type: "FWWEBEX_BROWSE_ACTION_RESULT",
        payload: {
            id: req.id,
            ok: true,
            refresh: req.actionId === "act_1",
            message: "Executado " + req.actionId
        }
    }));

    const [r1, r2] = await Promise.all([
        Browse.sendEvent("FWWEBEX_BROWSE_ACTION", "FWWEBEX_BROWSE_ACTION_RESULT", {
            browseId: "brw_01",
            actionId: "act_1",
            key: 1
        }),
        Browse.sendEvent("FWWEBEX_BROWSE_ACTION", "FWWEBEX_BROWSE_ACTION_RESULT", {
            browseId: "brw_01",
            actionId: "act_2",
            key: 2
        })
    ]);

    assert.equal(r1.message, "Executado act_1");
    assert.equal(r1.refresh, true);
    assert.equal(r2.message, "Executado act_2");
    assert.equal(r2.refresh, false);
    assert.equal(listeners.size, 0);
});

test("applyFilterState atualiza badge de filtros ativos e recarrega o DataTables", async () => {
    let reloadCount = 0;
    const classes = new Set(["d-none"]);
    const badgeEl = {
        textContent: "",
        classList: {
            add(c) { classes.add(c); },
            remove(c) { classes.delete(c); }
        }
    };
    const fakeTable = {
        ajax: {
            reload() { reloadCount += 1; }
        }
    };

    const {Browse} = createRuntimeContext((type, req) => {
        assert.equal(type, "FWWEBEX_BROWSE_FILTER");
        return {
            type: "FWWEBEX_BROWSE_FILTER_RESULT",
            payload: {
                id: req.id,
                ok: true,
                active: !req.clear,
                summary: req.clear ? "" : "Somente Ativos | col_4 > 30000"
            }
        };
    });

    await Browse.applyFilterState(
        "brw_f2",
        {clear: false, activeIds: ["flt_1"], dynamic: {field: "col_4", operator: ">", value: "30000"}},
        fakeTable,
        badgeEl
    );

    assert.equal(reloadCount, 1);
    assert.equal(classes.has("d-none"), false);
    assert.match(badgeEl.textContent, /Somente Ativos/);

    await Browse.applyFilterState("brw_f2", {clear: true}, fakeTable, badgeEl);
    assert.equal(reloadCount, 2);
    assert.equal(classes.has("d-none"), true);
    assert.equal(badgeEl.textContent, "");
});

test("applySeekState envia pesquisa direcionada e aciona reload do DataTables", async () => {
    let reloadCount = 0;
    const fakeTable = {
        ajax: {
            reload() { reloadCount += 1; }
        }
    };

    const {Browse, sent} = createRuntimeContext((type, req) => {
        assert.equal(type, "FWWEBEX_BROWSE_SEEK");
        assert.equal(req.field, "col_3");
        assert.equal(req.term, "DNATech");
        assert.equal(req.order, 2);
        return {
            type: "FWWEBEX_BROWSE_SEEK_RESULT",
            payload: {
                id: req.id,
                ok: true,
                active: true
            }
        };
    });

    const res = await Browse.applySeekState(
        "brw_f2",
        {clear: false, field: "col_3", term: "DNATech", order: 2},
        fakeTable
    );

    assert.equal(sent.length, 1);
    assert.equal(res.active, true);
    assert.equal(reloadCount, 1);
});

test("renderMark gera checkbox com atributos de marcacao seguros", () => {
    const {Browse} = createRuntimeContext();
    const html = Browse.renderMark("brw_m1", 42, true);
    assert.match(html, /data-fwwebex-browse-mark="brw_m1"/);
    assert.match(html, /data-key="42"/);
    assert.match(html, /checked/);
});

test("toggleMark envia evento FWWEBEX_BROWSE_MARK e atualiza contador no status", async () => {
    let statusMsg = "";
    const {Browse} = createRuntimeContext((type, req) => {
        assert.equal(type, "FWWEBEX_BROWSE_MARK");
        assert.equal(req.key, 7);
        assert.equal(req.checked, true);
        return {
            type: "FWWEBEX_BROWSE_MARK_RESULT",
            payload: {
                id: req.id,
                ok: true,
                markedCount: 3,
                markedKeys: ["1", "4", "7"]
            }
        };
    });

    const res = await Browse.toggleMark(
        "brw_m1",
        {all: false, key: 7, checked: true},
        (msg) => { statusMsg = msg; }
    );

    assert.equal(res.markedCount, 3);
    assert.equal(statusMsg, "3 registro(s) marcado(s).");
});

test("reloadTargets recarrega instancias filhas registradas (Master-Detail)", () => {
    const {Browse} = createRuntimeContext();
    let childReloads = 0;
    const fakeChildTable = {
        ajax: {
            reload() { childReloads += 1; }
        }
    };
    Browse.bindEvents("brw_child_1", fakeChildTable, null, null);
    const count = Browse.reloadTargets(["brw_child_1", "brw_inexistente"]);
    assert.equal(count, 1);
    assert.equal(childReloads, 1);
});

test("WebExMarkBrowse nao injeta HTML com aspas duplas em jMarkCol[title]", async () => {
    const markSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.mark.browse.tlpp"), "utf8");
    assert.equal(markSrc.includes('type="checkbox"'), false);
    assert.match(markSrc, /data-fwwebex-browse-mark-enabled/);
});

test("openModal atualiza titulo e exibe instancia Bootstrap Modal", () => {
    let shown = false;
    const titleEl = { textContent: "" };
    const modalEl = { classList: { add() {} }, style: {} };
    const windowObj = {
        FWWebEx: {},
        bootstrap: {
            Modal: {
                getOrCreateInstance(el) {
                    assert.equal(el, modalEl);
                    return { show() { shown = true; } };
                }
            }
        },
        document: {
            getElementById(id) { return id === "modal_itens" ? modalEl : null; },
            querySelector(sel) { return sel === '[data-fwwebex-modal-title="modal_itens"]' ? titleEl : null; }
        }
    };
    vm.runInNewContext(runtimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Map, Object, Array, String, Number, Error, JSON
    });
    const ok = windowObj.FWWebEx.Browse.openModal("modal_itens", "Itens do Pedido PV0002");
    assert.equal(ok, true);
    assert.equal(shown, true);
    assert.equal(titleEl.textContent, "Itens do Pedido PV0002");
});

test("renderRowActions gera botoes vinculados a linha com data-key", () => {
    const payload = JSON.stringify({
        items: [{ id: "rowact_1", label: "Ver Itens", cls: "btn btn-sm btn-primary" }]
    });
    const windowObj = {
        FWWebEx: {},
        document: {
            getElementById(id) {
                return id === "brw_043" ? { getAttribute(a) { return a === "data-fwwebex-row-actions" ? payload : null; } } : null;
            }
        }
    };
    vm.runInNewContext(runtimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Map, Object, Array, String, Number, Error, JSON
    });
    const html = windowObj.FWWebEx.Browse.renderRowActions("brw_043", 2);
    assert.match(html, /data-fwwebex-browse-row-action="rowact_1"/);
    assert.match(html, /data-key="2"/);
    assert.match(html, /Ver Itens/);
});

test("toggleMark com mode invert recarrega DataTables e atualiza contador", async () => {
    let reloadCount = 0;
    let statusMsg = "";
    const fakeTable = {
        ajax: { reload() { reloadCount += 1; } }
    };
    const {Browse} = createRuntimeContext((type, req) => {
        assert.equal(type, "FWWEBEX_BROWSE_MARK");
        assert.equal(req.mode, "invert");
        return {
            type: "FWWEBEX_BROWSE_MARK_RESULT",
            payload: {
                id: req.id,
                ok: true,
                refresh: true,
                markedCount: 5,
                markedKeys: ["2", "3", "5", "6", "8"]
            }
        };
    });
    const res = await Browse.toggleMark("brw_m1", {mode: "invert"}, (m) => { statusMsg = m; }, fakeTable);
    assert.equal(res.markedCount, 5);
    assert.equal(reloadCount, 1);
    assert.equal(statusMsg, "5 registro(s) marcado(s).");
});

test("showFeedback renderiza alerta contextual no slot HEADER/FOOTER", () => {
    const slot = { className: "alert d-none", textContent: "" };
    const windowObj = {
        FWWebEx: {},
        document: {
            getElementById(id) {
                return id === "brw_fb" ? { getAttribute(a) { return a === "data-fwwebex-browse-feedback-mode" ? "HEADER" : null; } } : null;
            },
            querySelector(sel) {
                return sel === '[data-fwwebex-browse-feedback="brw_fb"]' ? slot : null;
            }
        }
    };
    vm.runInNewContext(runtimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Map, Object, Array, String, Number, Error, JSON
    });
    const ok = windowObj.FWWebEx.Browse.showFeedback("brw_fb", "Titulos ja baixados nao podem ser marcados.", "warning");
    assert.equal(ok, true);
    assert.match(slot.className, /alert-warning/);
    assert.equal(slot.textContent, "Titulos ja baixados nao podem ser marcados.");
});

test("showFeedback delega para FWWebExAlert quando modo e POPUP", () => {
    let called = null;
    const windowObj = {
        FWWebEx: {},
        FWWebExAlert(msg, title, type) {
            called = { msg, title, type };
        },
        document: {
            getElementById(id) {
                return id === "brw_pop" ? { getAttribute(a) { return a === "data-fwwebex-browse-feedback-mode" ? "POPUP" : null; } } : null;
            }
        }
    };
    vm.runInNewContext(runtimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Map, Object, Array, String, Number, Error, JSON
    });
    const ok = windowObj.FWWebEx.Browse.showFeedback("brw_pop", "Acao bloqueada.", "warning");
    assert.equal(ok, true);
    assert.equal(called.msg, "Acao bloqueada.");
    assert.equal(called.type, "warning");
});

test("syncSelectionHighlight reaplica classe fwwebex-row-selected apos draw/reload", () => {
    const row1Classes = new Set();
    const row2Classes = new Set();
    const attrs = new Map();
    const makeTr = (key, cls) => ({
        __key: key,
        classList: {
            add(c) { cls.add(c); },
            remove(c) { cls.delete(c); }
        },
        setAttribute(k, v) { attrs.set(key + ":" + k, v); },
        removeAttribute(k) { attrs.delete(key + ":" + k); }
    });
    const tr1 = makeTr(1, row1Classes);
    const tr2 = makeTr(2, row2Classes);
    const tbody = {
        addEventListener() {},
        querySelectorAll() { return [tr1, tr2]; }
    };
    const tableEl = {
        querySelector(sel) { return sel === "tbody" ? tbody : null; }
    };
    let drawCb = null;
    const fakeTable = {
        row(tr) { return { data() { return { __key: tr.__key }; } }; },
        on(evt, cb) { if (evt === "draw") drawCb = cb; }
    };

    const {Browse} = createRuntimeContext();
    const state = Browse.bindEvents("brw_sel", fakeTable, tableEl, null);
    state.selectedKey = 2;
    assert.equal(typeof drawCb, "function");
    const matched = drawCb();
    assert.equal(matched, 1);
    assert.equal(row1Classes.has("fwwebex-row-selected"), false);
    assert.equal(row2Classes.has("fwwebex-row-selected"), true);
    assert.equal(attrs.get("2:aria-selected"), "true");
});

// =========================================================================
// Fase 4: Testes de contrato para WebExFormView e WebExChart
// =========================================================================
async function extractBeginContent(relPath, methodMarker) {
    const base = String(relPath).split(/[\\/]/).pop();
    const extras = EXTERNAL_ASSET_MAP[base];
    if (extras) {
        const jsRel = extras.find((r) => r.endsWith(".js"));
        if (jsRel) {
            return await readResource(jsRel);
        }
    }
    const raw = await fsReadFile(resolve(__dirname, relPath), "utf8");
    const mIdx = raw.indexOf(methodMarker);
    assert.ok(mIdx >= 0, `Method marker not found: ${methodMarker} in ${relPath}`);
    const bIdx = raw.indexOf("beginContent", mIdx);
    const eIdx = raw.indexOf("endContent", bIdx);
    assert.ok(bIdx >= 0 && eIdx > bIdx, `beginContent/endContent not found after ${methodMarker}`);
    const lineEnd = raw.indexOf("\n", bIdx);
    return raw.slice(lineEnd + 1, eIdx);
}

const formViewRuntimeCode = await fsReadFile(resolve(resRootDir, "js/fw.webex.form.view.js"), "utf8");
const chartRuntimeCode = await fsReadFile(resolve(resRootDir, "js/fw.webex.chart.js"), "utf8");

test("FormView.collectValues extrai campos C, N e L com tipagem correta", () => {
    const windowObj = { FWWebEx: {} };
    vm.runInNewContext(formViewRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const fakeForm = {
        querySelectorAll() {
            return [
                { getAttribute: (a) => a === "data-fwwebex-fv-field" ? "C5_CLIENTE" : "C", type: "text", value: "DNATech" },
                { getAttribute: (a) => a === "data-fwwebex-fv-field" ? "C5_DESCONT" : "N", type: "number", value: "7.5" },
                { getAttribute: (a) => a === "data-fwwebex-fv-field" ? "C5_APROV" : "L", type: "checkbox", checked: true }
            ];
        }
    };
    const vals = windowObj.FWWebEx.FormView.collectValues(fakeForm);
    assert.deepEqual(Object.assign({}, vals), { C5_CLIENTE: "DNATech", C5_DESCONT: 7.5, C5_APROV: true });
});

test("FormView.applyFieldValidation aplica classes is-invalid/is-valid e mensagem", () => {
    const classes = new Set();
    const fb = { textContent: "" };
    const windowObj = {
        FWWebEx: {},
        document: { getElementById: (id) => id === "fld1_fb" ? fb : null }
    };
    vm.runInNewContext(formViewRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const inputEl = {
        id: "fld1",
        classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) }
    };
    windowObj.FWWebEx.FormView.applyFieldValidation(inputEl, false, "Desconto acima de 15%.");
    assert.equal(classes.has("is-invalid"), true);
    assert.equal(fb.textContent, "Desconto acima de 15%.");

    windowObj.FWWebEx.FormView.applyFieldValidation(inputEl, true, "");
    assert.equal(classes.has("is-invalid"), false);
    assert.equal(classes.has("is-valid"), true);
    assert.equal(fb.textContent, "");
});

test("FormView.sendEvent envia FWWEBEX_FORMVIEW_SUBMIT e recebe resposta correlacionada", async () => {
    let sentEvent = null;
    const ws = {
        advplToJs: null,
        jsToAdvpl(evt, content) {
            sentEvent = evt;
            const req = JSON.parse(content);
            setTimeout(() => {
                ws.advplToJs("FWWEBEX_FORMVIEW_SUBMIT_RESULT", JSON.stringify({
                    id: req.id,
                    ok: true,
                    message: "Pedido gravado."
                }));
            }, 2);
        }
    };
    const windowObj = { FWWebEx: {}, twebchannel: ws };
    vm.runInNewContext(formViewRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const res = await windowObj.FWWebEx.FormView.sendEvent(
        "FWWEBEX_FORMVIEW_SUBMIT",
        "FWWEBEX_FORMVIEW_SUBMIT_RESULT",
        { targetId: "fv_1", values: { C5_NUM: "PV0044" } }
    );
    assert.equal(sentEvent, "FWWEBEX_FORMVIEW_SUBMIT");
    assert.equal(res.ok, true);
    assert.equal(res.message, "Pedido gravado.");
});

test("Chart.resolveTheme prioriza --totvs-red no tema SUNSET e faz fallback para --bs-primary", () => {
    const makeWindow = (vars) => ({
        FWWebEx: {},
        document: { documentElement: {} },
        getComputedStyle: () => ({ getPropertyValue: (k) => vars[k] || "" })
    });
    const wSunset = makeWindow({ "--totvs-red": "#c62828", "--totvs-text": "#000000" });
    vm.runInNewContext(chartRuntimeCode, {
        window: wSunset, globalThis: wSunset, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const tSunset = wSunset.FWWebEx.Chart.resolveTheme();
    assert.equal(tSunset.accent, "#c62828");
    assert.equal(tSunset.palette[0], "#c62828");

    const wDark = makeWindow({ "--bs-primary": "#0d6efd", "--bs-body-color": "#dee2e6" });
    vm.runInNewContext(chartRuntimeCode, {
        window: wDark, globalThis: wDark, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const tDark = wDark.FWWebEx.Chart.resolveTheme();
    assert.equal(tDark.accent, "#0d6efd");
    assert.equal(tDark.textColor, "#dee2e6");
});

test("Chart.formatValue formata valores monetarios e percentuais conforme mascara", () => {
    const windowObj = { FWWebEx: {} };
    vm.runInNewContext(chartRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    assert.match(windowObj.FWWebEx.Chart.formatValue(1250.5, "R$ @E 999,999.99"), /^R\$ 1\.250,50$/);
    assert.match(windowObj.FWWebEx.Chart.formatValue(42, "%"), /^42%$/);
});

test("Chart.mount registra clique interativo via TWebChannel e recarrega reloadTargets", async () => {
    let capturedOpts = null;
    let reloaded = null;
    const statusEl = { textContent: "" };
    const ws = {
        advplToJs: null,
        jsToAdvpl(evt, content) {
            const req = JSON.parse(content);
            setTimeout(() => {
                ws.advplToJs("FWWEBEX_CHART_CLICK_RESULT", JSON.stringify({
                    id: req.id,
                    ok: true,
                    message: "Filtro ativo (Regiao = Sudeste)",
                    reloadTargets: ["brw_dashboard"]
                }));
            }, 2);
        }
    };
    const windowObj = {
        FWWebEx: {
            Browse: {
                reloadTargets(targets) { reloaded = targets; }
            }
        },
        twebchannel: ws,
        Chart: function (ctx, config) {
            capturedOpts = config.options;
            this.destroy = () => {};
        },
        document: {
            documentElement: {},
            getElementById(id) {
                if (id === "ch_1_canvas") return { getContext: () => ({}) };
                if (id === "ch_1_status") return statusEl;
                return null;
            }
        },
        getComputedStyle: () => ({ getPropertyValue: () => "" })
    };
    vm.runInNewContext(chartRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    windowObj.FWWebEx.Chart.mount("ch_1", {
        type: "bar",
        labels: ["Sudeste", "Sul"],
        datasets: [{ label: "Faturamento", data: [100100, 74700] }],
        clickable: true,
        showLegend: false
    });
    assert.equal(typeof capturedOpts.onClick, "function");
    capturedOpts.onClick({}, [{ datasetIndex: 0, index: 0 }]);
    await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(reloaded, ["brw_dashboard"]);
    assert.equal(statusEl.textContent, "Filtro ativo (Regiao = Sudeste)");
});

test("Chart.mount com engine APEXCHARTS inicializa ApexCharts e dispara clique interativo", async () => {
    let capturedOpts = null;
    let rendered = false;
    let reloaded = null;
    const hostEl = { innerHTML: "" };
    const ws = {
        advplToJs: null,
        jsToAdvpl(evt, content) {
            const req = JSON.parse(content);
            setTimeout(() => {
                ws.advplToJs("FWWEBEX_CHART_CLICK_RESULT", JSON.stringify({
                    id: req.id,
                    ok: true,
                    reloadTargets: ["brw_apex"]
                }));
            }, 2);
        }
    };
    const windowObj = {
        FWWebEx: { Browse: { reloadTargets(t) { reloaded = t; } } },
        twebchannel: ws,
        ApexCharts: function (el, opts) {
            capturedOpts = opts;
            this.render = () => { rendered = true; };
            this.destroy = () => {};
        },
        document: {
            documentElement: {},
            getElementById(id) { return id === "ch_apex_host" ? hostEl : null; }
        },
        getComputedStyle: () => ({ getPropertyValue: () => "" })
    };
    vm.runInNewContext(chartRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    windowObj.FWWebEx.Chart.mount("ch_apex", {
        engine: "APEXCHARTS",
        type: "pie",
        labels: ["Aprovado", "Pendente"],
        datasets: [{ label: "Status", data: [4, 2] }],
        clickable: true,
        showLegend: true
    });
    assert.equal(rendered, true);
    assert.equal(typeof capturedOpts.chart.events.dataPointSelection, "function");
    capturedOpts.chart.events.dataPointSelection({}, {}, { seriesIndex: 0, dataPointIndex: 0 });
    await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(reloaded, ["brw_apex"]);
});

test("Chart.mount com engine SVG renderiza SVG vetorial para bar/pie/line sem CDN", () => {
    const hostEl = { innerHTML: "" };
    const windowObj = {
        FWWebEx: {},
        document: {
            documentElement: {},
            getElementById(id) { return id === "ch_svg_host" ? hostEl : null; }
        },
        getComputedStyle: () => ({ getPropertyValue: (k) => k === "--totvs-red" ? "#c62828" : "" })
    };
    vm.runInNewContext(chartRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const hBar = windowObj.FWWebEx.Chart.mount("ch_svg", {
        engine: "SVG",
        type: "bar",
        labels: ["Sudeste", "Sul"],
        datasets: [{ label: "Vendas", data: [100, 75] }],
        showLegend: true
    });
    assert.equal(hBar.engine, "SVG");
    assert.match(hostEl.innerHTML, /<svg /);
    assert.match(hostEl.innerHTML, /<rect /);
    assert.match(hostEl.innerHTML, /#c62828/);

    windowObj.FWWebEx.Chart.mount("ch_svg", {
        engine: "SVG",
        type: "line",
        labels: ["Jul", "Ago"],
        datasets: [{ label: "2026", data: [220, 245] }],
        showLegend: true
    });
    assert.match(hostEl.innerHTML, /<polyline /);

    windowObj.FWWebEx.Chart.mount("ch_svg", {
        engine: "SVG",
        type: "pie",
        labels: ["A", "B"],
        datasets: [{ label: "Mix", data: [60, 40] }],
        showLegend: true
    });
    assert.match(hostEl.innerHTML, /<path /);
});

test("Chart.mount faz fallback automatico para SVG quando CDN Chart.js esta offline", () => {
    const wrapEl = { innerHTML: "" };
    const windowObj = {
        FWWebEx: {},
        document: {
            documentElement: {},
            getElementById(id) { return id === "ch_off_wrap" ? wrapEl : null; }
        },
        getComputedStyle: () => ({ getPropertyValue: () => "" })
    };
    vm.runInNewContext(chartRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const handle = windowObj.FWWebEx.Chart.mount("ch_off", {
        engine: "CHARTJS",
        type: "bar",
        labels: ["A", "B"],
        datasets: [{ label: "Offline", data: [10, 20] }]
    });
    assert.equal(handle.engine, "SVG");
    assert.match(wrapEl.innerHTML, /<svg /);
});

test("FormView.loadValues preenche campos C, N, select e checkbox e limpa validacao", () => {
    const f1 = { getAttribute: () => "C5_NUM", type: "text", value: "", classList: { remove() {} } };
    const f2 = { getAttribute: () => "C5_DESCONT", type: "number", value: "", classList: { remove() {} } };
    const f3 = { getAttribute: () => "C5_APROV", type: "checkbox", checked: false, classList: { remove() {} } };
    const host = { querySelectorAll: () => [f1, f2, f3] };
    const windowObj = {
        FWWebEx: {},
        document: { getElementById: (id) => id === "fv_modal" ? host : null }
    };
    vm.runInNewContext(formViewRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const ok = windowObj.FWWebEx.FormView.loadValues("fv_modal", { C5_NUM: "PV0101", C5_DESCONT: 5, C5_APROV: true });
    assert.equal(ok, true);
    assert.equal(f1.value, "PV0101");
    assert.equal(f2.value, "5");
    assert.equal(f3.checked, true);
});

test("renderLegend aceita cor hexadecimal para multiplas colunas de legenda", () => {
    const {Browse} = createRuntimeContext();
    const html = Browse.renderLegend({ color: "#6f42c1", title: "Norte" });
    assert.match(html, /background-color:#6f42c1/);
    assert.match(html, /title="Norte"/);
});

// =========================================================================
// Fase 5: Testes de contrato para WebExWizard e WebExCalendar
// =========================================================================
const wizardRuntimeCode = await extractBeginContent("../../core/component/fw.webex.wizard.tlpp", "method __RuntimeScript() class WebExWizard");
const calendarRuntimeCode = await extractBeginContent("../../core/component/fw.webex.calendar.tlpp", "method __RuntimeScript() class WebExCalendar");

test("Wizard.goToStep alterna etapas, atualiza pills e alterna botoes Avancar/Finalizar", () => {
    const pane1 = { getAttribute: () => "1", style: {} };
    const pane2 = { getAttribute: () => "2", style: {} };
    const pill1Cls = new Set(["is-active"]);
    const pill2Cls = new Set();
    const makePill = (idx, set) => ({
        getAttribute: () => String(idx),
        classList: { add: (c) => set.add(c), remove: (c) => set.delete(c) }
    });
    const btnBack = { disabled: false };
    const btnNext = { style: {} };
    const btnFin  = { style: {} };
    const host = {
        querySelectorAll(sel) {
            if (sel === "[data-fwwebex-wiz-pane]") return [pane1, pane2];
            if (sel === "[data-fwwebex-wiz-pill]") return [makePill(1, pill1Cls), makePill(2, pill2Cls)];
            return [];
        },
        querySelector(sel) {
            if (sel.includes("BACK")) return btnBack;
            if (sel.includes("NEXT")) return btnNext;
            if (sel.includes("FINISH")) return btnFin;
            return null;
        }
    };
    const windowObj = { FWWebEx: {}, document: { getElementById: (id) => id === "wiz_1" ? host : null } };
    vm.runInNewContext(wizardRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    windowObj.FWWebEx.Wizard.bind("wiz_1", 2);
    assert.equal(btnBack.disabled, true);
    assert.equal(btnFin.style.display, "none");

    windowObj.FWWebEx.Wizard.goToStep("wiz_1", 2);
    assert.equal(pane1.style.display, "none");
    assert.equal(pane2.style.display, "block");
    assert.equal(pill1Cls.has("is-done"), true);
    assert.equal(pill2Cls.has("is-active"), true);
    assert.equal(btnBack.disabled, false);
    assert.equal(btnNext.style.display, "none");
    assert.equal(btnFin.style.display, "");
});

test("Wizard.sendEvent envia FWWEBEX_WIZARD_STEP e recebe resposta correlacionada", async () => {
    let sentEvt = null;
    const ws = {
        advplToJs: null,
        jsToAdvpl(evt, content) {
            sentEvt = evt;
            const req = JSON.parse(content);
            setTimeout(() => {
                ws.advplToJs("FWWEBEX_WIZARD_STEP_RESULT", JSON.stringify({
                    id: req.id, ok: true, allow: true, step: 2
                }));
            }, 2);
        }
    };
    const windowObj = { FWWebEx: {}, twebchannel: ws };
    vm.runInNewContext(wizardRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const res = await windowObj.FWWebEx.Wizard.sendEvent({ targetId: "wiz_1", action: "NEXT", step: 1 });
    assert.equal(sentEvt, "FWWEBEX_WIZARD_STEP");
    assert.equal(res.allow, true);
    assert.equal(res.step, 2);
});

test("Calendar.buildMonthMarkup gera grade mensal com dias e eventos coloridos", () => {
    const windowObj = { FWWebEx: {} };
    vm.runInNewContext(calendarRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const html = windowObj.FWWebEx.Calendar.buildMonthMarkup("cal_1", 2026, 11, [
        { id: "EV01", date: "2026-11-15", title: "Fechamento SPED", color: "#dc3545", detail: "EFD" }
    ], "2026-11-15");
    assert.match(html, /data-fwwebex-cal-day="2026-11-15"/);
    assert.match(html, /is-selected/);
    assert.match(html, /Fechamento SPED/);
    assert.match(html, /background-color:#dc3545/);
});

test("Calendar.changeMonth avanca mes e vira ano corretamente", () => {
    const gridHost = { innerHTML: "" };
    const monthLbl = { textContent: "" };
    const windowObj = {
        FWWebEx: {},
        document: {
            getElementById(id) {
                if (id === "cal_1_grid") return gridHost;
                if (id === "cal_1_month_label") return monthLbl;
                return null;
            }
        }
    };
    vm.runInNewContext(calendarRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    windowObj.FWWebEx.Calendar.mount("cal_1", { year: 2026, month: 12, events: [] });
    assert.equal(monthLbl.textContent, "Dezembro / 2026");
    windowObj.FWWebEx.Calendar.changeMonth("cal_1", 1);
    assert.equal(monthLbl.textContent, "Janeiro / 2027");
});

test("Todos os fontes .tlpp e .th usam apenas caracteres ASCII (evita corrupcao CP1252 no Protheus)", async () => {
    const {readdir} = await import("node:fs/promises");
    const {relative} = await import("node:path");
    const rootDir = resolve(__dirname, "../../../../..");
    const ignored = new Set([".vscode", ".advpl", ".git", "node_modules", "tmp"]);
    const isIgnored = (name) => {
        const lower = String(name || "").toLowerCase();
        return lower.startsWith(".") || ignored.has(lower);
    };
    const hasIgnoredSegment = (relPath) =>
        String(relPath || "").split(/[\\/]+/).some((seg) => seg && isIgnored(seg));

    async function walk(dir) {
        const entries = await readdir(dir, { withFileTypes: true });
        let out = [];
        for (const e of entries) {
            if (isIgnored(e.name)) {
                continue;
            }
            const full = resolve(dir, e.name);
            if (hasIgnoredSegment(relative(rootDir, full))) {
                continue;
            }
            if (e.isDirectory()) {
                out = out.concat(await walk(full));
            } else if (e.name.endsWith(".tlpp") || e.name.endsWith(".th")) {
                out.push(full);
            }
        }
        return out;
    }
    const files = await walk(rootDir);
    assert.ok(files.length > 0);
    for (const file of files) {
        const content = await readFile(file, "utf8");
        const nonAscii = content.match(/[^\x00-\x7F]/);
        assert.equal(nonAscii, null, `Caractere nao-ASCII encontrado em ${file}: ${nonAscii && nonAscii[0]}`);
    }
});

test("FormView.sendEvent prioriza bridge FWWebEx.TWebChannel quando disponivel", async () => {
    const listeners = new Set();
    let unsubscribed = false;
    const windowObj = {
        FWWebEx: {
            TWebChannel: {
                onAdvplToJs(fn) {
                    listeners.add(fn);
                    return () => { listeners.delete(fn); unsubscribed = true; };
                },
                send(evt, content) {
                    const req = JSON.parse(content);
                    setTimeout(() => {
                        listeners.forEach((fn) => fn("FWWEBEX_FORMVIEW_SUBMIT_RESULT", JSON.stringify({
                            id: req.id, ok: true, message: "Via FWWebEx.TWebChannel!"
                        })));
                    }, 2);
                    return Promise.resolve(true);
                }
            }
        }
    };
    vm.runInNewContext(formViewRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const res = await windowObj.FWWebEx.FormView.sendEvent(
        "FWWEBEX_FORMVIEW_SUBMIT",
        "FWWEBEX_FORMVIEW_SUBMIT_RESULT",
        { targetId: "fv_bridge", values: { C5_NUM: "PV0044" } }
    );
    assert.equal(res.ok, true);
    assert.equal(res.message, "Via FWWebEx.TWebChannel!");
    assert.equal(unsubscribed, true);
});

test("Todos os runtimes coexistem no mesmo bridge FWWebEx.TWebChannel sem colisao", async () => {
    const listeners = new Set();
    const sent = [];
    const windowObj = {
        FWWebEx: {
            TWebChannel: {
                onAdvplToJs(fn) {
                    listeners.add(fn);
                    return () => listeners.delete(fn);
                },
                send(evt, content) {
                    sent.push(evt);
                    const req = JSON.parse(content);
                    setTimeout(() => {
                        listeners.forEach((fn) => fn(evt + "_RESULT", JSON.stringify({
                            id: req.id, ok: true, allow: true, step: 2, message: "ok:" + evt
                        })));
                    }, 2);
                    return Promise.resolve(true);
                }
            }
        }
    };
    const ctx = {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    };
    vm.runInNewContext(formViewRuntimeCode, ctx);
    vm.runInNewContext(chartRuntimeCode, ctx);
    vm.runInNewContext(wizardRuntimeCode, ctx);
    vm.runInNewContext(calendarRuntimeCode, ctx);

    const [rFv, rCh, rWz] = await Promise.all([
        windowObj.FWWebEx.FormView.sendEvent("FWWEBEX_FORMVIEW_SUBMIT", "FWWEBEX_FORMVIEW_SUBMIT_RESULT", { targetId: "fv1" }),
        windowObj.FWWebEx.Chart.sendClick("ch1", { label: "Sudeste" }),
        windowObj.FWWebEx.Wizard.sendEvent({ targetId: "wz1", action: "NEXT", step: 1 })
    ]);
    assert.equal(rFv.message, "ok:FWWEBEX_FORMVIEW_SUBMIT");
    assert.equal(rCh.message, "ok:FWWEBEX_CHART_CLICK");
    assert.equal(rWz.message, "ok:FWWEBEX_WIZARD_STEP");
    assert.equal(listeners.size, 0, "Todos os listeners devem ser removidos apos resposta");
});

test("FormView.sendEvent usa FWWebEx.TWebChannel.send sem forceReconnect (preserva transporte do preloader)", async () => {
    const listeners = new Set();
    let capturedOpts = "unset";
    const windowObj = {
        FWWebEx: {
            TWebChannel: {
                onAdvplToJs(fn) {
                    listeners.add(fn);
                    return () => listeners.delete(fn);
                },
                send(evt, content, opts) {
                    capturedOpts = opts;
                    const req = JSON.parse(content);
                    setTimeout(() => {
                        listeners.forEach((fn) => fn("FWWEBEX_FORMVIEW_SUBMIT_RESULT", JSON.stringify({
                            id: req.id, ok: true, message: "Simulacao OK"
                        })));
                    }, 2);
                    return Promise.resolve(true);
                }
            }
        }
    };
    vm.runInNewContext(formViewRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const res = await windowObj.FWWebEx.FormView.sendEvent(
        "FWWEBEX_FORMVIEW_SUBMIT",
        "FWWEBEX_FORMVIEW_SUBMIT_RESULT",
        { targetId: "fv_clean", userButton: "fv_btn_1", values: {} }
    );
    assert.equal(capturedOpts, undefined);
    assert.equal(res.ok, true);
});

// =========================================================================
// Fase 6: Testes de contrato para WebExTree (DBTree) e WebExKanban
// =========================================================================
const treeRuntimeCode = await extractBeginContent("../../core/component/fw.webex.tree.tlpp", "method __RuntimeScript() class WebExTree");
const kanbanRuntimeCode = await extractBeginContent("../../core/component/fw.webex.kanban.tlpp", "method __RuntimeScript() class WebExKanban");

test("Tree.buildTreeMarkup gera estrutura hierarquica com toggle e no selecionado", () => {
    const windowObj = { FWWebEx: {} };
    vm.runInNewContext(treeRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const html = windowObj.FWWebEx.Tree.buildTreeMarkup("tr_1", [
        { cargo: "PA-1000", prompt: "Maquina CNC", opened: true, badge: "2 itens", children: [
            { cargo: "MP-201", prompt: "CLP Industrial", opened: false, children: [] }
        ] }
    ], "MP-201", { "PA-1000": true }, false);
    assert.match(html, /data-fwwebex-tree-node="PA-1000"/);
    assert.match(html, /data-fwwebex-tree-node="MP-201"/);
    assert.match(html, /is-selected/);
    assert.match(html, /CLP Industrial/);
});

test("Tree.filterNodes filtra itens preservando ancestrais expandidos", () => {
    const windowObj = { FWWebEx: {} };
    vm.runInNewContext(treeRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const filtered = windowObj.FWWebEx.Tree.filterNodes([
        { cargo: "PA-1000", prompt: "Maquina CNC", opened: false, children: [
            { cargo: "MP-201", prompt: "CLP Industrial", children: [] },
            { cargo: "MP-301", prompt: "Chapa Aco", children: [] }
        ] }
    ], "clp");
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].opened, true);
    assert.equal(filtered[0].children.length, 1);
    assert.equal(filtered[0].children[0].cargo, "MP-201");
});

test("Tree.sendAction usa bridge FWWebEx.TWebChannel e limpa listener apos resposta", async () => {
    const listeners = new Set();
    let sentEvent = "";
    const windowObj = {
        FWWebEx: {
            TWebChannel: {
                onAdvplToJs(fn) {
                    listeners.add(fn);
                    return () => listeners.delete(fn);
                },
                send(evt, content) {
                    sentEvent = evt;
                    const req = JSON.parse(content);
                    setTimeout(() => {
                        listeners.forEach((fn) => fn("FWWEBEX_TREE_ACTION_RESULT", JSON.stringify({
                            id: req.id, ok: true, cargo: "PI-2000", message: "Filtrado"
                        })));
                    }, 2);
                    return Promise.resolve(true);
                }
            }
        }
    };
    vm.runInNewContext(treeRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const res = await windowObj.FWWebEx.Tree.sendAction("tr_1", { action: "SELECT", cargo: "PI-2000" });
    assert.equal(sentEvent, "FWWEBEX_TREE_ACTION");
    assert.equal(res.ok, true);
    assert.equal(listeners.size, 0);
});

test("Kanban.buildBoardMarkup gera colunas com indicador WIP e cards com prioridade", () => {
    const windowObj = { FWWebEx: {} };
    vm.runInNewContext(kanbanRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const html = windowObj.FWWebEx.Kanban.buildBoardMarkup("kb_1", [
        { id: "ANALISE", title: "Em Analise", color: "#0d6efd", wipLimit: 1 }
    ], [
        { id: "PV0301", colId: "ANALISE", title: "Pedido 0301", subtitle: "Cliente X", badge: "R$ 10.000", priority: "URGENT" }
    ]);
    assert.match(html, /data-fwwebex-kb-col="ANALISE"/);
    assert.match(html, /is-full/);
    assert.match(html, /1\/1/);
    assert.match(html, /data-fwwebex-kb-card="PV0301"/);
});

test("Kanban.moveCard persiste movimento quando Protheus aprova via FWWebEx.TWebChannel", async () => {
    const listeners = new Set();
    const boardHost = { innerHTML: "" };
    const fbSlot = { innerHTML: "" };
    const windowObj = {
        FWWebEx: {
            TWebChannel: {
                onAdvplToJs(fn) {
                    listeners.add(fn);
                    return () => listeners.delete(fn);
                },
                send(evt, content) {
                    const req = JSON.parse(content);
                    setTimeout(() => {
                        listeners.forEach((fn) => fn("FWWEBEX_KANBAN_ACTION_RESULT", JSON.stringify({
                            id: req.id, ok: true, message: "Movido!"
                        })));
                    }, 2);
                    return Promise.resolve(true);
                }
            }
        },
        document: {
            getElementById(id) {
                if (id === "kb_1_board") return boardHost;
                if (id === "kb_1_feedback") return fbSlot;
                return null;
            }
        }
    };
    vm.runInNewContext(kanbanRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    windowObj.FWWebEx.Kanban.mount("kb_1", {
        columns: [{ id: "BACKLOG", title: "Backlog" }, { id: "ANALISE", title: "Analise" }],
        cards: [{ id: "PV0301", colId: "BACKLOG", title: "Pedido 0301" }]
    });
    const res = await windowObj.FWWebEx.Kanban.moveCard("kb_1", "PV0301", "ANALISE");
    assert.equal(res.ok, true);
    assert.equal(windowObj.FWWebEx.Kanban.getState("kb_1").cards[0].colId, "ANALISE");
    assert.equal(listeners.size, 0);
});

test("Kanban.moveCard reverte card para coluna de origem quando servidor bloqueia (ok: false)", async () => {
    const listeners = new Set();
    const boardHost = { innerHTML: "" };
    const fbSlot = { innerHTML: "" };
    const windowObj = {
        FWWebEx: {
            TWebChannel: {
                onAdvplToJs(fn) {
                    listeners.add(fn);
                    return () => listeners.delete(fn);
                },
                send(evt, content) {
                    const req = JSON.parse(content);
                    setTimeout(() => {
                        listeners.forEach((fn) => fn("FWWEBEX_KANBAN_ACTION_RESULT", JSON.stringify({
                            id: req.id, ok: false, feedbackType: "warning", message: "Limite WIP atingido"
                        })));
                    }, 2);
                    return Promise.resolve(true);
                }
            }
        },
        document: {
            getElementById(id) {
                if (id === "kb_1_board") return boardHost;
                if (id === "kb_1_feedback") return fbSlot;
                return null;
            }
        }
    };
    vm.runInNewContext(kanbanRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    windowObj.FWWebEx.Kanban.mount("kb_1", {
        columns: [{ id: "BACKLOG", title: "Backlog" }, { id: "ANALISE", title: "Analise", wipLimit: 1 }],
        cards: [{ id: "PV0301", colId: "BACKLOG", title: "Pedido 0301" }]
    });
    const res = await windowObj.FWWebEx.Kanban.moveCard("kb_1", "PV0301", "ANALISE");
    assert.equal(res.ok, false);
    assert.equal(windowObj.FWWebEx.Kanban.getState("kb_1").cards[0].colId, "BACKLOG");
    assert.match(fbSlot.innerHTML, /Limite WIP atingido/);
    assert.equal(listeners.size, 0);
});

test("Tree.renderNodeIcon suporta legenda Protheus (BR_*), cor hex, classe CSS, imagem e iconMap customizado", () => {
    const windowObj = { FWWebEx: {} };
    vm.runInNewContext(treeRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const render = windowObj.FWWebEx.Tree.renderNodeIcon;
    assert.match(render("BR_VERDE", false, false, {}), /#198754/);
    assert.match(render("#6f42c1", false, false, {}), /background-color:#6f42c1/);
    assert.match(render("bi bi-cpu text-info", false, false, {}), /<i class="bi bi-cpu text-info"><\/i>/);
    assert.match(render("https://cdn.example.com/item.png", false, false, {}), /<img class="fwwebex-tree-img"/);
    assert.match(render("CUSTOM_KEY", false, false, { CUSTOM_KEY: "BR_VERMELHO" }), /#dc3545/);
    assert.match(render("folder", true, true, {}), /<svg/);
});

const lookupRuntimeCode = await extractBeginContent("../../core/component/fw.webex.lookup.tlpp", "method __BuildRuntimeScript() class WebExLookup");
const paramBoxRuntimeCode = await extractBeginContent("../../core/component/fw.webex.parambox.tlpp", "method __BuildRuntimeScript() class WebExParamBox");

test("Lookup.buildTableMarkup renderiza colunas, linhas com destaque ativo e estado vazio escapando HTML", () => {
    const windowObj = { FWWebEx: {} };
    vm.runInNewContext(lookupRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const cols = [{ title: "Codigo", field: "CODIGO", align: "left" }, { title: "Nome", field: "NOME", align: "left" }];
    const html = windowObj.FWWebEx.Lookup.buildTableMarkup(cols, [{ CODIGO: "000001", NOME: "DNA <Tech>" }], 0);
    assert.match(html, /is-active/);
    assert.match(html, /DNA &lt;Tech&gt;/);
    const emptyHtml = windowObj.FWWebEx.Lookup.buildTableMarkup(cols, [], -1);
    assert.match(emptyHtml, /Nenhum registro encontrado/);
});

test("Lookup.applyFillToForm preenche input alvo e campos irmaos via fillValues", () => {
    const events = [];
    const targetInput = {
        value: "",
        closest() { return formScope; },
        dispatchEvent(ev) { events.push(ev.type); }
    };
    const nomeInput = { value: "", dispatchEvent() {} };
    const formScope = {
        querySelector(sel) {
            if (sel.includes("C5_NOMCLI")) return nomeInput;
            return null;
        }
    };
    const windowObj = {
        FWWebEx: {},
        Event: function (type) { this.type = type; },
        document: {
            getElementById(id) { return id === "fv_fld_cli" ? targetInput : null; }
        }
    };
    vm.runInNewContext(lookupRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    windowObj.FWWebEx.Lookup.applyFillToForm("fv_fld_cli", "000001", { C5_NOMCLI: "DNATech Ltda" });
    assert.equal(targetInput.value, "000001");
    assert.equal(nomeInput.value, "DNATech Ltda");
    assert.deepEqual(events, ["input", "change", "blur"]);
});

test("Lookup.sendQuery usa FWWebEx.TWebChannel.onAdvplToJs e limpa listener apos resposta", async () => {
    const listeners = new Set();
    let sentEvent = "";
    const windowObj = {
        FWWebEx: {
            TWebChannel: {
                onAdvplToJs(fn) {
                    listeners.add(fn);
                    return () => listeners.delete(fn);
                },
                send(evt, content) {
                    sentEvent = evt;
                    const req = JSON.parse(content);
                    setTimeout(() => {
                        listeners.forEach((fn) => fn("FWWEBEX_LOOKUP_QUERY_RESULT", JSON.stringify({
                            id: req.id, ok: true, rows: [{ CODIGO: "000001" }], total: 1, page: 1, totalPages: 1
                        })));
                    }, 2);
                    return Promise.resolve(true);
                }
            }
        }
    };
    vm.runInNewContext(lookupRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const res = await windowObj.FWWebEx.Lookup.sendQuery("lkp_1", { action: "query", term: "000001", orderField: "CODIGO" });
    assert.equal(sentEvent, "FWWEBEX_LOOKUP_QUERY");
    assert.equal(res.ok, true);
    assert.equal(res.rows.length, 1);
    assert.equal(listeners.size, 0);
});

test("ParamBox.collectValues e applyValues tratam GET, NUMBER, CHECK e RADIO", () => {
    const fields = [
        { getAttribute: (k) => k === "data-fwwebex-pb-field" ? "CLIENTE_DE" : "GET", value: "000001" },
        { getAttribute: (k) => k === "data-fwwebex-pb-field" ? "VALOR_MIN" : "NUMBER", value: "1500.5" },
        { getAttribute: (k) => k === "data-fwwebex-pb-field" ? "SOMENTE_VENC" : "CHECK", checked: true },
        { getAttribute: (k) => k === "data-fwwebex-pb-field" ? "ORDEM" : "RADIO", value: "VALOR", checked: true }
    ];
    const windowObj = {
        FWWebEx: {},
        document: {
            getElementById(id) {
                return id === "pb_1_fields" ? { querySelectorAll: () => fields } : null;
            }
        }
    };
    vm.runInNewContext(paramBoxRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const vals = windowObj.FWWebEx.ParamBox.collectValues("pb_1");
    assert.deepEqual({ ...vals }, { CLIENTE_DE: "000001", VALOR_MIN: 1500.5, SOMENTE_VENC: true, ORDEM: "VALOR" });

    windowObj.FWWebEx.ParamBox.applyValues("pb_1", { CLIENTE_DE: "", VALOR_MIN: 0, SOMENTE_VENC: false, ORDEM: "VENCTO" });
    assert.equal(fields[0].value, "");
    assert.equal(fields[1].value, "0");
    assert.equal(fields[2].checked, false);
    assert.equal(fields[3].checked, false);
});

test("ParamBox.confirm envia FWWEBEX_PARAMBOX_ACTION via TWebChannel e recarrega reloadTargets", async () => {
    const listeners = new Set();
    const reloaded = [];
    const fbSlot = { innerHTML: "" };
    const windowObj = {
        FWWebEx: {
            Browse: {
                reloadTargets(targets) { reloaded.push(...targets); }
            },
            TWebChannel: {
                onAdvplToJs(fn) {
                    listeners.add(fn);
                    return () => listeners.delete(fn);
                },
                send(evt, content) {
                    const req = JSON.parse(content);
                    setTimeout(() => {
                        listeners.forEach((fn) => fn("FWWEBEX_PARAMBOX_ACTION_RESULT", JSON.stringify({
                            id: req.id, ok: true, message: "3 titulos encontrados", reloadTargets: ["brw_051_se1"]
                        })));
                    }, 2);
                    return Promise.resolve(true);
                }
            }
        },
        document: {
            getElementById(id) {
                if (id === "pb_1_fields") return { querySelectorAll: () => [] };
                if (id === "pb_1_feedback") return fbSlot;
                return null;
            }
        }
    };
    vm.runInNewContext(paramBoxRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    windowObj.FWWebEx.ParamBox.mount({ id: "pb_1", mode: "INLINE", bindF12: false });
    const res = await windowObj.FWWebEx.ParamBox.confirm("pb_1");
    assert.equal(res.ok, true);
    assert.deepEqual(reloaded, ["brw_051_se1"]);
    assert.match(fbSlot.innerHTML, /3 titulos encontrados/);
    assert.equal(listeners.size, 0);
});

const pageTlppSrc = await readFile(resolve(__dirname, "../../../core/component/fw.webex.page.tlpp"), "utf8");
const mnemStart = pageTlppSrc.indexOf("FWWebEx.Mnemonics = (() => {");
const mnemEnd = pageTlppSrc.indexOf("FWWebEx.Actions = (() => {", mnemStart);
const pageRuntimeCode = pageTlppSrc.slice(mnemStart, mnemEnd);

test("FWWebEx.Mnemonics converte &Letra em <u>Letra</u>, preserva && literal e aciona ALT+tecla", () => {
    let clicked = "";
    const btnSelect = {
        tagName: "BUTTON",
        textContent: "&Selecionar",
        innerHTML: "",
        attrs: {},
        children: [],
        disabled: false,
        offsetParent: {},
        matches: (s) => s.includes("button"),
        hasAttribute: (k) => k in btnSelect.attrs,
        setAttribute: (k, v) => { btnSelect.attrs[k] = v; },
        getAttribute: (k) => btnSelect.attrs[k] || null,
        focus() {},
        click() { clicked = "Selecionar"; }
    };
    const keyListeners = [];
    const doc = {
        readyState: "complete",
        body: {},
        addEventListener(ev, fn) { if (ev === "keydown") keyListeners.push(fn); },
        removeEventListener() {},
        querySelectorAll(sel) {
            if (sel === ".modal.show") return [];
            if (sel.includes("button")) return [btnSelect];
            if (sel.includes('data-fwwebex-accesskey="s"')) return [btnSelect];
            return [];
        }
    };
    const windowObj = {
        document: doc,
        FWWebEx: {},
        CustomEvent: function (t, d) { this.type = t; this.detail = d && d.detail; }
    };
    vm.runInNewContext(pageRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: doc, FWWebEx: windowObj.FWWebEx,
        setTimeout, clearTimeout, setInterval, clearInterval,
        Promise, Date, Object, Array, String, Number, Error, JSON, Set, Map
    });
    const parsedEsc = windowObj.FWWebEx.Mnemonics.parseMnemonic("Salvar && &Fechar");
    assert.equal(parsedEsc.key, "f");
    assert.match(parsedEsc.html, /Salvar &amp; <u class="fwwebex-mnemonic"[^>]*>F<\/u>echar/);

    windowObj.FWWebEx.Mnemonics.bind(doc);
    assert.equal(btnSelect.getAttribute("data-fwwebex-accesskey"), "s");
    assert.match(btnSelect.innerHTML, /<u class="fwwebex-mnemonic"[^>]*>S<\/u>elecionar/);

    let prevented = false;
    keyListeners.forEach((fn) => fn({ altKey: true, ctrlKey: false, metaKey: false, key: "s", preventDefault() { prevented = true; } }));
    assert.equal(prevented, true);
    assert.equal(clicked, "Selecionar");
});

const timelineRuntimeCode = await extractBeginContent("../../core/component/fw.webex.timeline.tlpp", "method __RuntimeScript() class WebExTimeline");

test("Timeline.filterItems e buildTimelineMarkup filtram por status/texto e escapam HTML", () => {
    const windowObj = { FWWebEx: {}, document: {} };
    vm.runInNewContext(timelineRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const items = [
        { id: "ev1", dateTime: "29/11/2026 09:00", title: "Pedido <Criado>", description: "Inclusao SC5", user: "admin", status: "INFO", badge: "Inclusao" },
        { id: "ev2", dateTime: "29/11/2026 10:15", title: "NF-e Autorizada", description: "SEFAZ OK", user: "faturamento", status: "SUCCESS", badge: "SEFAZ" }
    ];
    const onlySuccess = windowObj.FWWebEx.Timeline.filterItems(items, "sefaz", "SUCCESS");
    assert.equal(onlySuccess.length, 1);
    assert.equal(onlySuccess[0].id, "ev2");

    const html = windowObj.FWWebEx.Timeline.buildTimelineMarkup({ emptyText: "Vazio" }, items, "ev1");
    assert.match(html, /Pedido &lt;Criado&gt;/);
    assert.match(html, /is-selected/);
    assert.match(html, /status-success/);
});

test("Timeline.onSelectItem envia FWWEBEX_TIMELINE_ACTION via TWebChannel e recarrega reloadTargets", async () => {
    const listeners = new Set();
    const reloaded = [];
    const listEl = { innerHTML: "", querySelectorAll: () => [] };
    const countEl = { textContent: "" };
    const fbSlot = { innerHTML: "" };
    const windowObj = {
        FWWebEx: {
            Browse: { reloadTargets(t) { reloaded.push(...t); } },
            TWebChannel: {
                onAdvplToJs(fn) {
                    listeners.add(fn);
                    return () => listeners.delete(fn);
                },
                send(evt, content) {
                    const req = JSON.parse(content);
                    setTimeout(() => {
                        listeners.forEach((fn) => fn("FWWEBEX_TIMELINE_ACTION_RESULT", JSON.stringify({
                            id: req.id, ok: true, message: "Etapa selecionada", reloadTargets: ["brw_052"]
                        })));
                    }, 2);
                    return Promise.resolve(true);
                }
            }
        },
        document: {
            getElementById(id) {
                if (id === "tl_1_list") return listEl;
                if (id === "tl_1_count") return countEl;
                if (id === "tl_1_feedback") return fbSlot;
                return null;
            }
        }
    };
    vm.runInNewContext(timelineRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    windowObj.FWWebEx.Timeline.mount({
        id: "tl_1",
        reloadTargets: ["brw_052"],
        items: [{ id: "ev1", dateTime: "29/11/2026", title: "Etapa 1", status: "INFO" }]
    });
    const res = await windowObj.FWWebEx.Timeline.onSelectItem("tl_1", "ev1");
    assert.equal(res.ok, true);
    assert.deepEqual(reloaded, ["brw_052"]);
    assert.match(fbSlot.innerHTML, /Etapa selecionada/);
    assert.equal(listeners.size, 0);
});

const uploadRuntimeCode = await extractBeginContent("../../core/component/fw.webex.upload.tlpp", "method __RuntimeScript() class WebExUpload");

test("Upload.validateFile e sliceBase64Chunks validam extensao/tamanho e particionam Base64", () => {
    const windowObj = { FWWebEx: {}, document: {} };
    vm.runInNewContext(uploadRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const cfg = { accept: ".xml,.pdf", maxFileSizeMB: 2, maxFiles: 3 };
    assert.equal(windowObj.FWWebEx.Upload.validateFile({ name: "nfe.xml", size: 1024, type: "text/xml" }, cfg, 0).ok, true);
    assert.equal(windowObj.FWWebEx.Upload.validateFile({ name: "script.exe", size: 1024, type: "" }, cfg, 0).ok, false);
    assert.equal(windowObj.FWWebEx.Upload.validateFile({ name: "grande.pdf", size: 3 * 1024 * 1024, type: "application/pdf" }, cfg, 0).ok, false);
    assert.equal(windowObj.FWWebEx.Upload.validateFile({ name: "extra.pdf", size: 100, type: "application/pdf" }, cfg, 3).ok, false);

    const chunks = windowObj.FWWebEx.Upload.sliceBase64Chunks("A".repeat(2500), 1024);
    assert.equal(chunks.length, 3);
    assert.equal(chunks.join("").length, 2500);
});

test("Upload.sendChunk envia FWWEBEX_UPLOAD_CHUNK via TWebChannel e recebe confirmacao", async () => {
    const listeners = new Set();
    const windowObj = {
        FWWebEx: {
            TWebChannel: {
                onAdvplToJs(fn) {
                    listeners.add(fn);
                    return () => listeners.delete(fn);
                },
                send(evt, content) {
                    const req = JSON.parse(content);
                    setTimeout(() => {
                        listeners.forEach((fn) => fn("FWWEBEX_UPLOAD_CHUNK_RESULT", JSON.stringify({
                            id: req.id, ok: true, done: true, fileName: req.fileName
                        })));
                    }, 2);
                    return Promise.resolve(true);
                }
            }
        },
        document: {}
    };
    vm.runInNewContext(uploadRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const res = await windowObj.FWWebEx.Upload.sendChunk("up_1", {
        action: "CHUNK", uploadId: "u1", fileName: "nota.xml", chunkIndex: 0, totalChunks: 1, chunkData: "PD94bWw+"
    });
    assert.equal(res.ok, true);
    assert.equal(res.done, true);
    assert.equal(res.fileName, "nota.xml");
    assert.equal(listeners.size, 0);
});

const ganttRuntimeCode = await extractBeginContent("../../core/component/fw.webex.gantt.tlpp", "method __RuntimeScript() class WebExGantt");

test("Gantt.computeTimelineRange, computeBarGeometry e buildGanttMarkup calculam barras e escapam HTML", () => {
    const windowObj = { FWWebEx: {}, document: {} };
    vm.runInNewContext(ganttRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const tasks = [
        { id: "T1", label: "Corte <Chapa>", group: "OP001", start: "2026-11-01", end: "2026-11-03", progress: 100, color: "#198754", dependsOn: "" },
        { id: "T2", label: "Soldagem", group: "OP001", start: "2026-11-04", end: "2026-11-10", progress: 50, color: "#0d6efd", dependsOn: "T1" }
    ];
    const range = windowObj.FWWebEx.Gantt.computeTimelineRange(tasks);
    assert.equal(range.totalDays, 10);

    const g1 = windowObj.FWWebEx.Gantt.computeBarGeometry(tasks[0], range);
    assert.equal(g1.leftPct, 0);
    assert.equal(g1.widthPct, 30);
    assert.equal(g1.durDays, 3);

    const html = windowObj.FWWebEx.Gantt.buildGanttMarkup({ viewMode: "DAY" }, tasks, "T2", "");
    assert.match(html, /Corte &lt;Chapa&gt;/);
    assert.match(html, /Dep: T1/);
    assert.match(html, /is-selected/);
});

test("Gantt.onShiftTask envia FWWEBEX_GANTT_ACTION RESCHEDULE e atualiza datas", async () => {
    const listeners = new Set();
    const reloaded = [];
    const hostEl = { innerHTML: "", querySelectorAll: () => [] };
    const fbSlot = { innerHTML: "" };
    const windowObj = {
        FWWebEx: {
            Browse: { reloadTargets(t) { reloaded.push(...t); } },
            TWebChannel: {
                onAdvplToJs(fn) { listeners.add(fn); return () => listeners.delete(fn); },
                send(evt, content) {
                    const req = JSON.parse(content);
                    setTimeout(() => {
                        listeners.forEach((fn) => fn("FWWEBEX_GANTT_ACTION_RESULT", JSON.stringify({
                            id: req.id, ok: true, message: "OP reagendada", reloadTargets: ["brw_054"]
                        })));
                    }, 2);
                    return Promise.resolve(true);
                }
            }
        },
        document: {
            getElementById(id) {
                if (id === "gnt_1_host") return hostEl;
                if (id === "gnt_1_feedback") return fbSlot;
                return null;
            }
        }
    };
    vm.runInNewContext(ganttRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const tasks = [{ id: "T1", label: "Usinagem", start: "2026-11-01", end: "2026-11-03", progress: 40 }];
    windowObj.FWWebEx.Gantt.mount({ id: "gnt_1", viewMode: "DAY", reloadTargets: ["brw_054"], tasks });
    const res = await windowObj.FWWebEx.Gantt.onShiftTask("gnt_1", "T1", 2);
    assert.equal(res.ok, true);
    assert.equal(tasks[0].start, "2026-11-03");
    assert.equal(tasks[0].end, "2026-11-05");
    assert.deepEqual(reloaded, ["brw_054"]);
    assert.equal(listeners.size, 0);
});

const pivotRuntimeCode = await extractBeginContent("../../core/component/fw.webex.pivot.tlpp", "method __RuntimeScript() class WebExPivot");

test("Pivot.computePivot agrega SUM/COUNT/AVG corretamente e buildPivotMarkup escapa HTML", () => {
    const windowObj = { FWWebEx: {}, document: {} };
    vm.runInNewContext(pivotRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON, Set
    });
    const rows = [
        { REGIAO: "Sudeste", CATEGORIA: "ERP", VALOR: 1000 },
        { REGIAO: "Sudeste", CATEGORIA: "ERP", VALOR: 2000 },
        { REGIAO: "Sul", CATEGORIA: "<Cloud>", VALOR: 1500 }
    ];
    const sumRes = windowObj.FWWebEx.Pivot.computePivot(rows, "REGIAO", "CATEGORIA", "VALOR", "SUM");
    assert.equal(sumRes.matrix["Sudeste"]["ERP"], 3000);
    assert.equal(sumRes.rowTotals["Sudeste"], 3000);
    assert.equal(sumRes.grandTotal, 4500);

    const avgRes = windowObj.FWWebEx.Pivot.computePivot(rows, "REGIAO", "CATEGORIA", "VALOR", "AVG");
    assert.equal(avgRes.matrix["Sudeste"]["ERP"], 1500);

    const html = windowObj.FWWebEx.Pivot.buildPivotMarkup({ rowField: "REGIAO", colField: "CATEGORIA", measureMask: "BRL", agg: "SUM" }, sumRes);
    assert.match(html, /&lt;Cloud&gt;/);
    assert.match(html, /R\$ 3\.000,00/);
});

test("Pivot.sendDrillDown envia FWWEBEX_PIVOT_ACTION via TWebChannel e limpa listener", async () => {
    const listeners = new Set();
    const windowObj = {
        FWWebEx: {
            TWebChannel: {
                onAdvplToJs(fn) { listeners.add(fn); return () => listeners.delete(fn); },
                send(evt, content) {
                    const req = JSON.parse(content);
                    setTimeout(() => {
                        listeners.forEach((fn) => fn("FWWEBEX_PIVOT_ACTION_RESULT", JSON.stringify({
                            id: req.id, ok: true, message: "Drill-down aplicado", reloadTargets: ["brw_055"]
                        })));
                    }, 2);
                    return Promise.resolve(true);
                }
            }
        },
        document: {}
    };
    vm.runInNewContext(pivotRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON, Set
    });
    const res = await windowObj.FWWebEx.Pivot.sendDrillDown("pvt_1", { rowKey: "Sudeste", colKey: "ERP" });
    assert.equal(res.ok, true);
    assert.deepEqual(res.reloadTargets, ["brw_055"]);
    assert.equal(listeners.size, 0);
});

// =========================================================================
// Fase 10: Testes de contrato para WebExReport, WebExApproval e WebExSignature
// =========================================================================
const reportRuntimeCode = await readFile(resolve(__dirname, "../../../../resource/js/fw.webex.report.js"), "utf8");
const approvalRuntimeCode = await extractBeginContent("../../core/component/fw.webex.approval.tlpp", "method __RuntimeScript() class WebExApproval");
const signatureRuntimeCode = await extractBeginContent("../../core/component/fw.webex.signature.tlpp", "method __RuntimeScript() class WebExSignature");

test("Report.filterSectionRows e buildReportMarkup filtram secoes, escapam HTML e renderizam totais", () => {
    const windowObj = { FWWebEx: {}, document: {} };
    vm.runInNewContext(reportRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const cfg = {
        company: "DNATech <SA>",
        branch: "01",
        reportCode: "MATR110",
        title: "Relacao de Pedidos",
        user: "naldo",
        orientation: "LANDSCAPE",
        footerText: "Rodape oficial",
        summary: [{ label: "Total", value: "R$ 15.000,00", color: "#198754" }],
        sections: [{
            title: "Pedidos",
            columns: [
                { title: "Pedido", field: "NUM", align: "left" },
                { title: "Valor", field: "VAL", align: "right" }
            ],
            rows: [
                ["PC0001", "R$ 10.000,00"],
                ["PC0002", "R$ 5.000,00"]
            ],
            totals: { NUM: "Total (2)", VAL: "R$ 15.000,00" }
        }]
    };
    const filtered = windowObj.FWWebEx.Report.filterSectionRows(cfg.sections[0].rows, "pc0002");
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0][0], "PC0002");

    const html = windowObj.FWWebEx.Report.buildReportMarkup(cfg, "pc0001");
    assert.match(html, /DNATech &lt;SA&gt;/);
    assert.match(html, /PC0001/);
    assert.doesNotMatch(html, /PC0002/);
    assert.match(html, /fwwebex-report-totals/);
});

test("Report.sendAction envia FWWEBEX_REPORT_ACTION via TWebChannel e limpa listener", async () => {
    const listeners = new Set();
    let sentEvent = "";
    const windowObj = {
        FWWebEx: {
            TWebChannel: {
                onAdvplToJs(fn) { listeners.add(fn); return () => listeners.delete(fn); },
                send(evt, content) {
                    sentEvent = evt;
                    const req = JSON.parse(content);
                    setTimeout(() => {
                        listeners.forEach((fn) => fn("FWWEBEX_REPORT_ACTION_RESULT", JSON.stringify({
                            id: req.id, ok: true, message: "Impressao registrada"
                        })));
                    }, 2);
                    return Promise.resolve(true);
                }
            }
        },
        document: {}
    };
    vm.runInNewContext(reportRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const res = await windowObj.FWWebEx.Report.sendAction("rpt_1", "LOG_PRINT", { reportCode: "MATR110" });
    assert.equal(sentEvent, "FWWEBEX_REPORT_ACTION");
    assert.equal(res.ok, true);
    assert.equal(res.message, "Impressao registrada");
    assert.equal(listeners.size, 0);
});

test("Approval.buildFlowMarkup gera niveis com status e Approval.decide exige justificativa ao rejeitar", async () => {
    const fbSlot = { innerHTML: "" };
    const reasonEl = { value: "" };
    const hostEl = { innerHTML: "" };
    const windowObj = {
        FWWebEx: {},
        document: {
            getElementById(id) {
                if (id === "apv_1_feedback") return fbSlot;
                if (id === "apv_1_reason") return reasonEl;
                if (id === "apv_1_host") return hostEl;
                return null;
            }
        }
    };
    vm.runInNewContext(approvalRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const cfg = {
        id: "apv_1",
        currentLevel: "02",
        requireRejectReason: true,
        levels: [
            { id: "01", order: 1, role: "Comprador", approver: "Ana", status: "APPROVED", dateTime: "29/11 10:00", comment: "OK" },
            { id: "02", order: 2, role: "Gerencia <TI>", approver: "Naldo", status: "PENDING" }
        ]
    };
    const markup = windowObj.FWWebEx.Approval.buildFlowMarkup(cfg);
    assert.match(markup, /Gerencia &lt;TI&gt;/);
    assert.match(markup, /is-current/);
    assert.match(markup, /text-bg-warning/);

    windowObj.FWWebEx.Approval.mount(cfg);
    const res = await windowObj.FWWebEx.Approval.decide("apv_1", "REJECT");
    assert.equal(res.ok, false);
    assert.match(fbSlot.innerHTML, /Informe a justificativa/);
});

test("Approval.decide envia FWWEBEX_APPROVAL_ACTION via TWebChannel e recarrega reloadTargets", async () => {
    const listeners = new Set();
    const reloaded = [];
    const hostEl = { innerHTML: "" };
    const fbSlot = { innerHTML: "" };
    const reasonEl = { value: "Orcamento aprovado" };
    const windowObj = {
        FWWebEx: {
            Browse: { reloadTargets(t) { reloaded.push(...t); } },
            TWebChannel: {
                onAdvplToJs(fn) { listeners.add(fn); return () => listeners.delete(fn); },
                send(evt, content) {
                    const req = JSON.parse(content);
                    setTimeout(() => {
                        listeners.forEach((fn) => fn("FWWEBEX_APPROVAL_ACTION_RESULT", JSON.stringify({
                            id: req.id,
                            ok: true,
                            message: "Nivel aprovado",
                            currentLevel: "02",
                            reloadTargets: ["brw_059"],
                            levels: [{ id: "01", order: 1, role: "Gerencia", approver: "Naldo", status: "APPROVED" }]
                        })));
                    }, 2);
                    return Promise.resolve(true);
                }
            }
        },
        document: {
            getElementById(id) {
                if (id === "apv_1_host") return hostEl;
                if (id === "apv_1_feedback") return fbSlot;
                if (id === "apv_1_reason") return reasonEl;
                return null;
            }
        }
    };
    vm.runInNewContext(approvalRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    windowObj.FWWebEx.Approval.mount({
        id: "apv_1",
        currentLevel: "01",
        reloadTargets: ["brw_059"],
        levels: [{ id: "01", order: 1, role: "Gerencia", approver: "Naldo", status: "PENDING" }]
    });
    const res = await windowObj.FWWebEx.Approval.decide("apv_1", "APPROVE");
    assert.equal(res.ok, true);
    assert.deepEqual(reloaded, ["brw_059"]);
    assert.equal(reasonEl.value, "");
    assert.equal(listeners.size, 0);
});

test("Signature.saveSignature bloqueia assinatura vazia sem traco no canvas", async () => {
    const fbSlot = { innerHTML: "" };
    const canvasEl = {
        width: 520,
        height: 180,
        getContext: () => ({ clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {} }),
        addEventListener() {},
        toDataURL: () => "data:image/png;base64,AAA"
    };
    const windowObj = {
        FWWebEx: {},
        document: {
            getElementById(id) {
                if (id === "sig_1_canvas") return canvasEl;
                if (id === "sig_1_feedback") return fbSlot;
                return null;
            }
        }
    };
    vm.runInNewContext(signatureRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    windowObj.FWWebEx.Signature.mount({ id: "sig_1" });
    const res = await windowObj.FWWebEx.Signature.saveSignature("sig_1");
    assert.equal(res.ok, false);
    assert.match(fbSlot.innerHTML, /Desenhe a assinatura/);
});

test("Signature.saveSignature envia FWWEBEX_SIGNATURE_SAVE com PNG Base64 e recarrega reloadTargets", async () => {
    const listeners = new Set();
    const reloaded = [];
    const handlers = {};
    const fbSlot = { innerHTML: "" };
    const signerEl = { value: "Marinaldo de Jesus" };
    const canvasEl = {
        width: 520,
        height: 180,
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 520, height: 180 }),
        getContext: () => ({ clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {} }),
        addEventListener(ev, fn) { handlers[ev] = fn; },
        toDataURL: () => "data:image/png;base64,iVBORw0KGgo="
    };
    const windowObj = {
        FWWebEx: {
            Browse: { reloadTargets(t) { reloaded.push(...t); } },
            TWebChannel: {
                onAdvplToJs(fn) { listeners.add(fn); return () => listeners.delete(fn); },
                send(evt, content) {
                    const req = JSON.parse(content);
                    setTimeout(() => {
                        listeners.forEach((fn) => fn("FWWEBEX_SIGNATURE_SAVE_RESULT", JSON.stringify({
                            id: req.id, ok: true, message: "Assinatura gravada", reloadTargets: ["brw_060"]
                        })));
                    }, 2);
                    return Promise.resolve(true);
                }
            }
        },
        document: {
            getElementById(id) {
                if (id === "sig_1_canvas") return canvasEl;
                if (id === "sig_1_feedback") return fbSlot;
                if (id === "sig_1_signer") return signerEl;
                return null;
            }
        }
    };
    vm.runInNewContext(signatureRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    windowObj.FWWebEx.Signature.mount({ id: "sig_1", documentRef: "NF-000123", reloadTargets: ["brw_060"] });
    handlers.pointerdown({ clientX: 10, clientY: 10 });
    handlers.pointermove({ clientX: 50, clientY: 30, cancelable: false });
    handlers.pointerup();

    const res = await windowObj.FWWebEx.Signature.saveSignature("sig_1");
    assert.equal(res.ok, true);
    assert.deepEqual(reloaded, ["brw_060"]);
    assert.match(fbSlot.innerHTML, /Assinatura gravada/);
    assert.equal(listeners.size, 0);
});

test("Report.buildReportMarkup inclui reportFileName UUID e coloca totais no tbody sem tfoot repetido", () => {
    const windowObj = { FWWebEx: {}, document: {} };
    vm.runInNewContext(reportRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const html = windowObj.FWWebEx.Report.buildReportMarkup({
        company: "DNATech",
        branch: "01",
        reportCode: "MATR110",
        reportFileName: "FWWebExReport_1234abcd",
        title: "Relatorio",
        user: "naldo",
        orientation: "LANDSCAPE",
        footerText: "Rodape",
        sections: [{
            title: "Secao",
            columns: [{ title: "Col", field: "COL", align: "left" }],
            rows: [["L1"]],
            totals: { COL: "Total" }
        }]
    }, "");
    assert.match(html, /FWWebExReport_1234abcd/);
    assert.doesNotMatch(html, /<tfoot>/);
    assert.match(html, /<tbody>.*fwwebex-report-totals.*<\/tbody>/);
});

test("Report.printReport define document.title com FWWebExReport_<UUID> antes de window.print()", async () => {
    let printedTitle = "";
    const doc = { title: "Titulo Original", getElementById: () => null };
    const windowObj = {
        FWWebEx: {},
        document: doc,
        print() { printedTitle = doc.title; }
    };
    vm.runInNewContext(reportRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: doc, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    windowObj.FWWebEx.Report.mount({ id: "rpt_uuid", reportFileName: "FWWebExReport_deadbeef", sections: [] });
    await windowObj.FWWebEx.Report.printReport("rpt_uuid");
    assert.equal(printedTitle, "FWWebExReport_deadbeef");
});

test("Report suporta agrupamento TRGroup com subtotais, PROGBAR, badgeMap, IMAGE, watermark e logo", () => {
    const windowObj = { FWWebEx: {}, document: {} };
    vm.runInNewContext(reportRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const html = windowObj.FWWebEx.Report.buildReportMarkup({
        id: "rpt_fwh",
        company: "DNATech",
        branch: "01",
        reportCode: "MATR110",
        reportFileName: "FWWebExReport_test",
        logoSrc: "data:image/png;base64,AAA",
        barcodeValue: "MATR110-001",
        watermark: "CONFIDENCIAL",
        title: "Relatorio",
        user: "naldo",
        orientation: "LANDSCAPE",
        footerText: "Rodape",
        sections: [{
            title: "Pedidos",
            groupBy: "GRP",
            groupLabel: "Comprador: ",
            ejectOnGroup: true,
            columns: [
                { title: "Pedido", field: "NUM", align: "left" },
                { title: "Comprador", field: "GRP", align: "left" },
                { title: "Avanco", field: "PCT", align: "center", type: "PROGBAR" },
                { title: "Status", field: "ST", align: "center", badgeMap: { OK: "success" } },
                { title: "Logo", field: "IMG", align: "center", type: "IMAGE" },
                { title: "Valor", field: "VAL", align: "right", total: true }
            ],
            rows: [
                ["PC1", "Ana", 80, "OK", "https://ex/a.png", "R$ 100,00"],
                ["PC2", "Bob", 50, "OK", "https://ex/b.png", "R$ 200,00"]
            ]
        }]
    }, "");
    assert.match(html, /fwwebex-report-watermark/);
    assert.match(html, /CONFIDENCIAL/);
    assert.match(html, /fwwebex-report-logo/);
    assert.match(html, /rpt_fwh_barcode/);
    assert.match(html, /Comprador: Ana/);
    assert.match(html, /fwwebex-report-group-break/);
    assert.match(html, /Subtotal \(1\)/);
    assert.match(html, /Total \(2\)/);
    assert.match(html, /fwwebex-report-prog-bar/);
    assert.match(html, /text-bg-success/);
    assert.match(html, /fwwebex-report-cell-img/);
});

test("Report.exportCsv gera CSV com BOM e ; e applyZoom escala o host", () => {
    const hostEl = { innerHTML: "", style: {} };
    const windowObj = {
        FWWebEx: {},
        document: {
            getElementById(id) {
                if (id === "rpt_csv_host") return hostEl;
                return null;
            }
        }
    };
    vm.runInNewContext(reportRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    windowObj.FWWebEx.Report.mount({
        id: "rpt_csv",
        sections: [{
            title: "Secao",
            columns: [{ title: "Col1" }, { title: "Col2" }],
            rows: [["A", "100"], ["B", "200"]]
        }]
    });
    const csv = windowObj.FWWebEx.Report.exportCsv("rpt_csv");
    assert.equal(csv.startsWith("\uFEFF"), true);
    assert.match(csv, /"Col1";"Col2"/);
    assert.match(csv, /"A";"100"/);

    windowObj.FWWebEx.Report.applyZoom("rpt_csv", "1.25");
    assert.equal(hostEl.style.zoom, "1.25");
});

const cmdPaletteRuntimeCode = await extractBeginContent("../../core/component/fw.webex.commandpalette.tlpp", "method __RuntimeScript() class WebExCommandPalette");
const richEditorRuntimeCode = await extractBeginContent("../../core/component/fw.webex.richeditor.tlpp", "method __RuntimeScript() class WebExRichEditor");
const notifyRuntimeCode = await extractBeginContent("../../core/component/fw.webex.notifications.tlpp", "method __RuntimeScript() class WebExNotificationCenter");

test("CommandPalette.filterCommands aplica busca fuzzy e buildListMarkup escapa HTML", () => {
    const windowObj = { FWWebEx: {} };
    vm.runInNewContext(cmdPaletteRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: {}, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const cmds = [
        { id: "MATA120", title: "Pedidos de Compra", category: "Compras", shortcut: "Alt+C" },
        { id: "FINA740", title: "Contas a Receber", category: "Financeiro", shortcut: "Alt+R" }
    ];
    const matched = windowObj.FWWebEx.CommandPalette.filterCommands(cmds, "mt120");
    assert.equal(matched.length, 1);
    assert.equal(matched[0].id, "MATA120");
    const html = windowObj.FWWebEx.CommandPalette.buildListMarkup([{ id: "X", title: "<script>bad</script>", category: "Cat" }], 0);
    assert.doesNotMatch(html, /<script>/);
    assert.match(html, /&lt;script&gt;/);
});

test("CommandPalette.executeCommand envia FWWEBEX_CMDPALETTE_ACTION via TWebChannel e recarrega alvos", async () => {
    const sent = [];
    const reloaded = [];
    let listener = null;
    const recentEl = { textContent: "" };
    const feedbackEl = { innerHTML: "" };
    const modalEl = { classList: { add() {}, remove() {} }, addEventListener() {} };
    const windowObj = {
        FWWebEx: {
            Browse: { reloadTargets(ids) { reloaded.push(...ids); } },
            TWebChannel: {
                onAdvplToJs(fn) { listener = fn; return () => { listener = null; }; },
                send(evt, raw) {
                    sent.push({ evt, data: JSON.parse(raw) });
                    const req = JSON.parse(raw);
                    listener("FWWEBEX_CMDPALETTE_ACTION_RESULT", JSON.stringify({ id: req.id, ok: true, refresh: true, message: "OK" }));
                }
            }
        },
        document: {
            getElementById(id) {
                if (id === "cmd_1_recent") return recentEl;
                if (id === "cmd_1_feedback") return feedbackEl;
                if (id === "cmd_1_modal") return modalEl;
                return null;
            }
        }
    };
    vm.runInNewContext(cmdPaletteRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    windowObj.FWWebEx.CommandPalette.mount({
        id: "cmd_1",
        globalHotkey: false,
        commands: [{ id: "MATA120", title: "Pedido" }],
        reloadTargets: ["brw_cmd"]
    });
    const res = await windowObj.FWWebEx.CommandPalette.executeCommand("cmd_1", "MATA120");
    assert.equal(res.ok, true);
    assert.equal(sent[0].evt, "FWWEBEX_CMDPALETTE_ACTION");
    assert.equal(sent[0].data.commandId, "MATA120");
    assert.deepEqual(reloaded, ["brw_cmd"]);
    assert.match(recentEl.textContent, /MATA120/);
});

test("RichEditor.sanitizeHtml remove scripts/handlers e countStats contabiliza palavras", () => {
    const windowObj = { FWWebEx: {} };
    vm.runInNewContext(richEditorRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: {}, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const clean = windowObj.FWWebEx.RichEditor.sanitizeHtml('<p onclick="evil()">Ola <strong>Protheus</strong><script>alert(1)</script></p>');
    assert.doesNotMatch(clean, /<script>/i);
    assert.doesNotMatch(clean, /onclick/i);
    assert.match(clean, /<strong>Protheus<\/strong>/);
    const stats = windowObj.FWWebEx.RichEditor.countStats("Pedido aprovado com sucesso");
    assert.equal(stats.words, 4);
});

test("RichEditor.saveContent envia FWWEBEX_RICHEDITOR_ACTION via TWebChannel e recarrega alvos", async () => {
    const sent = [];
    const reloaded = [];
    let listener = null;
    const editorEl = { innerHTML: "<p>Parecer <strong>OK</strong></p>", textContent: "Parecer OK", addEventListener() {} };
    const countsEl = { textContent: "" };
    const feedbackEl = { innerHTML: "" };
    const windowObj = {
        FWWebEx: {
            Browse: { reloadTargets(ids) { reloaded.push(...ids); } },
            TWebChannel: {
                onAdvplToJs(fn) { listener = fn; return () => { listener = null; }; },
                send(evt, raw) {
                    sent.push({ evt, data: JSON.parse(raw) });
                    const req = JSON.parse(raw);
                    listener("FWWEBEX_RICHEDITOR_ACTION_RESULT", JSON.stringify({ id: req.id, ok: true, message: "Salvo" }));
                }
            }
        },
        document: {
            getElementById(id) {
                if (id === "rich_1_editor") return editorEl;
                if (id === "rich_1_counts") return countsEl;
                if (id === "rich_1_feedback") return feedbackEl;
                return null;
            }
        }
    };
    vm.runInNewContext(richEditorRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    windowObj.FWWebEx.RichEditor.mount({ id: "rich_1", content: "<p>Parecer <strong>OK</strong></p>", reloadTargets: ["brw_rich"] });
    const res = await windowObj.FWWebEx.RichEditor.saveContent("rich_1");
    assert.equal(res.ok, true);
    assert.equal(sent[0].evt, "FWWEBEX_RICHEDITOR_ACTION");
    assert.equal(sent[0].data.action, "SAVE");
    assert.deepEqual(reloaded, ["brw_rich"]);
});

test("Notifications.countUnread, filterItems e buildMarkup filtram severidade e escapam HTML", () => {
    const windowObj = { FWWebEx: {} };
    vm.runInNewContext(notifyRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: {}, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    const items = [
        { id: "1", title: "Erro <img src=x onerror=1>", message: "Falha", severity: "ERROR", read: false },
        { id: "2", title: "Info", message: "OK", severity: "INFO", read: true }
    ];
    assert.equal(windowObj.FWWebEx.Notifications.countUnread(items), 1);
    assert.equal(windowObj.FWWebEx.Notifications.filterItems(items, "ERROR").length, 1);
    const html = windowObj.FWWebEx.Notifications.buildMarkup(items, "ERROR");
    assert.doesNotMatch(html, /<img/);
    assert.match(html, /&lt;img/);
});

test("Notifications.triggerAction envia FWWEBEX_NOTIFY_ACTION e atualiza nao lidas", async () => {
    const sent = [];
    const reloaded = [];
    let listener = null;
    const badgeEl = { textContent: "" };
    const feedbackEl = { innerHTML: "" };
    const listEl = { innerHTML: "", querySelectorAll() { return []; } };
    const windowObj = {
        FWWebEx: {
            Browse: { reloadTargets(ids) { reloaded.push(...ids); } },
            TWebChannel: {
                onAdvplToJs(fn) { listener = fn; return () => { listener = null; }; },
                send(evt, raw) {
                    sent.push({ evt, data: JSON.parse(raw) });
                    const req = JSON.parse(raw);
                    listener("FWWEBEX_NOTIFY_ACTION_RESULT", JSON.stringify({ id: req.id, ok: true, refresh: true, message: "Lida" }));
                }
            }
        },
        document: {
            getElementById(id) {
                if (id === "ntf_1_badge") return badgeEl;
                if (id === "ntf_1_feedback") return feedbackEl;
                if (id === "ntf_1_list") return listEl;
                return null;
            }
        }
    };
    vm.runInNewContext(notifyRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    windowObj.FWWebEx.Notifications.mount({
        id: "ntf_1",
        items: [{ id: "N1", title: "Alerta", message: "Teste", severity: "WARN", read: false }],
        reloadTargets: ["brw_ntf"]
    });
    assert.equal(badgeEl.textContent, "1");
    const res = await windowObj.FWWebEx.Notifications.triggerAction("ntf_1", "MARK_READ", "N1");
    assert.equal(res.ok, true);
    assert.equal(sent[0].evt, "FWWEBEX_NOTIFY_ACTION");
    assert.equal(badgeEl.textContent, "0");
    assert.deepEqual(reloaded, ["brw_ntf"]);
});

test("FormView.submit destaca errorField com is-invalid e limpa erro quando ok=true", async () => {
    const classListMap = new Map();
    function makeClassList() {
        const set = new Set();
        return {
            add: (c) => set.add(c),
            remove: (c) => set.delete(c),
            contains: (c) => set.has(c)
        };
    }
    const fbEmail = { textContent: "" };
    const emailInput = {
        id: "fv65_A1_EMAIL",
        value: "invalido",
        focused: false,
        classList: makeClassList(),
        getAttribute: (k) => (k === "data-fwwebex-fv-field" ? "A1_EMAIL" : (k === "data-fwwebex-fv-type" ? "C" : "")),
        focus: () => { emailInput.focused = true; }
    };
    const fbDiv = { innerHTML: "" };
    let clickHandler = null;
    const submitBtn = {
        addEventListener: (ev, fn) => { if (ev === "click") clickHandler = fn; }
    };
    const hostEl = {
        id: "fv65",
        __fwwebexFvBound: false,
        querySelectorAll: (sel) => {
            if (sel === "[data-fwwebex-fv-valid=\"true\"]" || sel === "[data-fwwebex-fv-field][required]") return [];
            if (sel === "[data-fwwebex-fv-field]") return [emailInput];
            if (sel === "[data-fwwebex-fv-field].is-invalid") return emailInput.classList.contains("is-invalid") ? [emailInput] : [];
            return [];
        },
        querySelector: (sel) => {
            if (sel === '[data-fwwebex-fv-submit="fv65"]') return submitBtn;
            if (sel === '[data-fwwebex-fv-field="A1_EMAIL"]') return emailInput;
            return null;
        }
    };
    let nextReply = {
        ok: false,
        errorField: "A1_EMAIL",
        feedbackType: "warning",
        message: "Informe um e-mail valido."
    };
    const listeners = new Set();
    const docMock = {
        getElementById: (id) => {
            if (id === "fv65") return hostEl;
            if (id === "fv65_A1_EMAIL_fb") return fbEmail;
            if (id === "fv65_feedback") return fbDiv;
            return null;
        }
    };
    const windowObj = {
        document: docMock,
        FWWebEx: {
            TWebChannel: {
                onAdvplToJs: (fn) => {
                    listeners.add(fn);
                    return () => listeners.delete(fn);
                },
                send: (evt, raw) => {
                    const req = JSON.parse(raw);
                    const payload = Object.assign({ id: req.id }, nextReply);
                    queueMicrotask(() => {
                        for (const fn of [...listeners]) fn("FWWEBEX_FORMVIEW_SUBMIT_RESULT", JSON.stringify(payload));
                    });
                    return Promise.resolve();
                }
            }
        }
    };
    vm.runInNewContext(formViewRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: docMock, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });
    assert.equal(windowObj.FWWebEx.FormView.bind("fv65"), true);
    assert.equal(typeof clickHandler, "function");

    await clickHandler();
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(emailInput.classList.contains("is-invalid"), true);
    assert.equal(emailInput.focused, true);
    assert.equal(fbEmail.textContent, "Informe um e-mail valido.");

    nextReply = { ok: true, feedbackType: "success", message: "Gravado com sucesso." };
    await clickHandler();
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(emailInput.classList.contains("is-invalid"), false);
    assert.equal(fbEmail.textContent, "");
});

test("FormView.setOperation atualiza badge e bloqueio de campos conforme MODEL_OPERATION", () => {
    function makeCL() {
        const s = new Set();
        return { add: (...a) => a.forEach((c) => s.add(c)), remove: (...a) => a.forEach((c) => s.delete(c)), contains: (c) => s.has(c) };
    }
    const badgeEl = { textContent: "Incluir", classList: makeCL() };
    const submitBtn = { classList: makeCL() };
    const inputEl = { type: "text", readOnly: false, getAttribute: (k) => (k === "data-fwwebex-fv-canchange" ? "true" : "") };
    const hostEl = {
        querySelector: (sel) => {
            if (sel === '[data-fwwebex-fv-op-badge="true"]') return badgeEl;
            if (sel === '[data-fwwebex-fv-submit="fvOp"]') return submitBtn;
            return null;
        },
        querySelectorAll: () => [inputEl]
    };
    const docMock = { getElementById: (id) => (id === "fvOp" ? hostEl : null) };
    const windowObj = { FWWebEx: {}, document: docMock };
    vm.runInNewContext(formViewRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: docMock, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });

    assert.equal(windowObj.FWWebEx.FormView.setOperation("fvOp", 4), true);
    assert.equal(badgeEl.textContent, "Alterar");
    assert.equal(inputEl.readOnly, false);
    assert.equal(submitBtn.classList.contains("d-none"), false);

    assert.equal(windowObj.FWWebEx.FormView.setOperation("fvOp", 1), true);
    assert.equal(badgeEl.textContent, "Visualizar");
    assert.equal(inputEl.readOnly, true);
    assert.equal(submitBtn.classList.contains("d-none"), true);
});

test("FormView.applyFieldStates oculta/exibe wrapper e alterna readonly/value dinamicamente", () => {
    function makeCL() {
        const s = new Set();
        return { add: (...a) => a.forEach((c) => s.add(c)), remove: (...a) => a.forEach((c) => s.delete(c)), contains: (c) => s.has(c) };
    }
    const wrapObs = { classList: makeCL() };
    const inputObs = { type: "textarea", readOnly: false, value: "", required: false, setAttribute: () => {}, removeAttribute: () => {} };
    const hostEl = {
        querySelector: (sel) => {
            if (sel === '[data-fwwebex-fv-field-wrap="A1_OBS"]') return wrapObs;
            if (sel === '[data-fwwebex-fv-field="A1_OBS"]') return inputObs;
            return null;
        }
    };
    const docMock = { getElementById: (id) => (id === "fvSt" ? hostEl : null) };
    const windowObj = { FWWebEx: {}, document: docMock };
    vm.runInNewContext(formViewRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: docMock, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });

    assert.equal(windowObj.FWWebEx.FormView.applyFieldStates("fvSt", {
        A1_OBS: { visible: false, readonly: true, value: "Bloqueado" }
    }), true);
    assert.equal(wrapObs.classList.contains("d-none"), true);
    assert.equal(inputObs.readOnly, true);
    assert.equal(inputObs.value, "Bloqueado");

    assert.equal(windowObj.FWWebEx.FormView.applyFieldStates("fvSt", {
        A1_OBS: { visible: true, readonly: false }
    }), true);
    assert.equal(wrapObs.classList.contains("d-none"), false);
    assert.equal(inputObs.readOnly, false);
});

test("renderRowActions agrupa 2+ acoes em dropdown compacto Acoes preservando data-key", () => {
    const payload = JSON.stringify({
        items: [
            { id: "rowact_1", label: "Visualizar", cls: "btn btn-sm btn-outline-secondary" },
            { id: "rowact_2", label: "Alterar", cls: "btn btn-sm btn-outline-primary" },
            { id: "rowact_3", label: "Excluir", cls: "btn btn-sm btn-outline-danger" }
        ]
    });
    const windowObj = {
        FWWebEx: {},
        document: {
            getElementById(id) {
                return id === "brw_066" ? { getAttribute(a) { return a === "data-fwwebex-row-actions" ? payload : null; } } : null;
            }
        }
    };
    vm.runInNewContext(runtimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Map, Object, Array, String, Number, Error, JSON
    });
    const html = windowObj.FWWebEx.Browse.renderRowActions("brw_066", 3);
    assert.match(html, /dropdown-toggle/);
    assert.match(html, />A(&ccedil;&otilde;|co)es</);
    assert.match(html, /dropdown-item[^>]*text-danger[^>]*data-fwwebex-browse-row-action="rowact_3"/);
    assert.match(html, /data-key="3"/);
});

test("FormView formata e converte campos numericos com mascara @E (ex: 450.000,00)", () => {
    const attrs = {
        "data-fwwebex-fv-field": "A1_LC",
        "data-fwwebex-fv-type": "N",
        "data-fwwebex-fv-picture": "@E 999,999,999,999.99",
        "data-fwwebex-fv-decimals": "2"
    };
    const inputEl = {
        type: "text",
        value: "",
        classList: { remove: () => {} },
        getAttribute: (k) => attrs[k] || ""
    };
    const hostEl = { querySelectorAll: () => [inputEl] };
    const docMock = { getElementById: (id) => (id === "fvMask" ? hostEl : null) };
    const windowObj = { FWWebEx: {}, document: docMock };
    vm.runInNewContext(formViewRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: docMock, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON, Intl
    });

    assert.equal(windowObj.FWWebEx.FormView.loadValues("fvMask", { A1_LC: 450000 }), true);
    assert.equal(inputEl.value, "450.000,00");

    inputEl.value = "450.000,75";
    const collected = windowObj.FWWebEx.FormView.collectValues(hostEl);
    assert.equal(collected.A1_LC, 450000.75);
});

test("FormView.Picture suporta @!, @R, @S<n>, @EZ, 9, A, N, X e ! (padrao Protheus/Clipper)", () => {
    const windowObj = { FWWebEx: {} };
    vm.runInNewContext(formViewRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: undefined, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON, Intl
    });
    const FV = windowObj.FWWebEx.FormView;

    // @! maiusculas
    assert.equal(FV.formatByPicture("dnatech", "C", "@!"), "DNATECH");

    // @R CPF (exibe formatado, grava sem literais)
    assert.equal(FV.formatByPicture("12345678901", "C", "@R 999.999.999-99"), "123.456.789-01");
    assert.equal(FV.unformatByPicture("123.456.789-01", "C", "@R 999.999.999-99"), "12345678901");

    // @R! Placa Mercosul (A=letra, 9=digito, N=alfanumerico)
    assert.equal(FV.formatByPicture("abc1d23", "C", "@R! AAA-9N99"), "ABC-1D23");
    assert.equal(FV.unformatByPicture("ABC-1D23", "C", "@R! AAA-9N99"), "ABC1D23");

    // @EZ numerico (zero em branco, milhar com ponto, decimal com virgula)
    assert.equal(FV.formatByPicture(0, "N", "@EZ 999,999.99", 2), "");
    assert.equal(FV.formatByPicture(450000, "N", "@EZ 999,999.99", 2), "450.000,00");
    assert.equal(FV.unformatByPicture("450.000,00", "N", "@EZ 999,999.99"), 450000);

    // @S20 extrai largura visual de exibicao sem truncar o dado
    const specS20 = FV.parsePicture("@!S20");
    assert.equal(specS20.upper, true);
    assert.equal(specS20.scrollWidth, 20);
    assert.equal(FV.formatByPicture("texto muito maior que vinte caracteres", "C", "@!S20"), "TEXTO MUITO MAIOR QUE VINTE CARACTERES");
});

test("FormView.submit bloqueia reenvio duplicado apos INSERT e fecha modal quando closeModal=true", async () => {
    let clickHandler = null;
    let sendCount = 0;
    let modalHidden = false;
    const submitBtn = {
        disabled: false,
        classList: { add: () => {}, remove: () => {} },
        addEventListener: (ev, fn) => { if (ev === "click") clickHandler = fn; }
    };
    const fakeModal = { id: "m65" };
    const hostEl = {
        id: "fvLock",
        closest: () => fakeModal,
        querySelectorAll: () => [],
        querySelector: (sel) => (sel === '[data-fwwebex-fv-submit="fvLock"]' ? submitBtn : null)
    };
    const listeners = new Set();
    const docMock = { getElementById: (id) => (id === "fvLock" ? hostEl : null) };
    const windowObj = {
        document: docMock,
        bootstrap: {
            Modal: {
                getInstance: () => ({ hide: () => { modalHidden = true; } })
            }
        },
        FWWebEx: {
            TWebChannel: {
                onAdvplToJs: (fn) => {
                    listeners.add(fn);
                    return () => listeners.delete(fn);
                },
                send: (evt, raw) => {
                    sendCount++;
                    const req = JSON.parse(raw);
                    queueMicrotask(() => {
                        for (const fn of [...listeners]) {
                            fn("FWWEBEX_FORMVIEW_SUBMIT_RESULT", JSON.stringify({
                                id: req.id, ok: true, closeModal: true, lockSubmit: true, message: "Incluido."
                            }));
                        }
                    });
                    return Promise.resolve();
                }
            }
        }
    };
    vm.runInNewContext(formViewRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: docMock, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON, Intl
    });

    windowObj.FWWebEx.FormView.bind("fvLock");
    windowObj.FWWebEx.FormView.setOperation("fvLock", 3);

    await clickHandler();
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(sendCount, 1);
    assert.equal(submitBtn.disabled, true);
    assert.equal(modalHidden, true);

    // Segundo clique nao dispara novo envio
    await clickHandler();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(sendCount, 1);
});

test("WebExModal.toggleExpand alterna modal-fullscreen e limpa transform de arrasto", async () => {
    const modalCode = await readResource("js/fw.webex.modal.js");
    const cls = new Set();
    const dlg = {
        __fwDragX: 120,
        __fwDragY: 40,
        style: { transform: "translate3d(120px,40px,0)" },
        classList: {
            toggle: (c) => { if (cls.has(c)) { cls.delete(c); return false; } cls.add(c); return true; },
            remove: (c) => cls.delete(c),
            contains: (c) => cls.has(c)
        }
    };
    const btnAttrs = {};
    const expBtn = { setAttribute: (k, v) => { btnAttrs[k] = v; } };
    const modalEl = {
        getAttribute: () => "true",
        querySelector: (s) => (s === ".modal-dialog" ? dlg : (s === '[data-fwwebex-modal-expand="true"]' ? expBtn : null))
    };
    const docMock = { addEventListener: () => {} };
    const windowObj = { FWWebEx: {}, document: docMock };
    vm.runInNewContext(modalCode, {
        window: windowObj, globalThis: windowObj, document: docMock, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON
    });

    assert.equal(windowObj.FWWebEx.Modal.toggleExpand(modalEl), true);
    assert.equal(cls.has("modal-fullscreen"), true);
    assert.equal(dlg.style.transform, "");
    assert.equal(btnAttrs["aria-pressed"], "true");

    assert.equal(windowObj.FWWebEx.Modal.toggleExpand(modalEl), false);
    assert.equal(cls.has("modal-fullscreen"), false);
    assert.equal(btnAttrs["aria-pressed"], "false");
});

test('FormView.Picture cobre padroes reais do SX3 (colados, CNPJ alfanum, sufixos, aspas, nao-pictures e bind inicial)', async () => {
    const js = await fsReadFile(resolve(resRootDir, "js/fw.webex.form.view.js"), "utf8");
    const sandbox = {
        window: {}, document: {}, console, Intl, Number, String, Array, Object, RegExp, Math,
        setTimeout, clearTimeout, Promise, Date, Error, JSON
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    vm.runInNewContext(js, sandbox);
    const fv = sandbox.FWWebEx.FormView;

    // CNPJ alfanumerico 2026 (@!R NN.NNN.NNN/NNNN-99)
    assert.equal(fv.formatByPicture('12abc345000199', 'C', '@!R NN.NNN.NNN/NNNN-99'), '12.ABC.345/0001-99');
    assert.equal(fv.unformatByPicture('12.ABC.345/0001-99', 'C', '@!R NN.NNN.NNN/NNNN-99'), '12ABC345000199');

    // Modificadores colados sem espaco e case-insensitive
    assert.equal(fv.formatByPicture('143520', 'C', '@R99:99:99'), '14:35:20');
    assert.equal(fv.unformatByPicture('14:35:20', 'C', '@R99:99:99'), '143520');
    assert.equal(fv.formatByPicture('a123', 'C', '@R!.!!!'), 'A.123');
    assert.equal(fv.unformatByPicture('A.123', 'C', '@R!.!!!'), 'A123');
    assert.equal(fv.formatByPicture('4829', 'C', '@R****.****.****.9999'), '****.****.****.4829');
    assert.equal(fv.unformatByPicture('****.****.****.4829', 'C', '@R****.****.****.9999'), '4829');
    assert.equal(fv.formatByPicture(98765.43, 'N', '@E999,999.99', 2), '98.765,43');
    assert.equal(fv.formatByPicture(12.5, 'N', 'E@ 99.99', 2), '12,50');
    assert.equal(fv.formatByPicture(18.5, 'N', '@E 999.99%', 2), '18,50%');
    assert.equal(fv.unformatByPicture('18,50%', 'N', '@E 999.99%'), 18.5);
    assert.equal(fv.formatByPicture(12.75, 'N', '@E 99.99 m', 2), '12,75 m');
    assert.equal(fv.unformatByPicture('12,75 m', 'N', '@E 99.99 m'), 12.75);
    assert.equal(fv.formatByPicture(1500, 'N', '@EC 999,999.99', 2), '1.500,00 CR');
    assert.equal(fv.unformatByPicture('1.500,00 CR', 'N', '@EC 999,999.99'), 1500);

    // Aspas externas, @@S20, @S!15, @S50!, @A!, @9
    assert.equal(fv.parsePicture('"@!"').upper, true);
    assert.equal(fv.parsePicture("'@@S20'").scrollWidth, 20);
    assert.equal(fv.parsePicture('@S!15').scrollWidth, 15);
    assert.equal(fv.parsePicture('@S!15').upper, true);
    assert.equal(fv.parsePicture('@S50!').scrollWidth, 50);
    assert.equal(fv.formatByPicture('es123', 'C', '@A!'), 'ES');
    assert.equal(fv.formatByPicture('abc1234', 'C', '@9'), '1234');

    // Nao-pictures do SX3 sao ignoradas graciosamente sem bloquear digitacao
    assert.equal(fv.parsePicture('PesqPict("SC5","C5_NUM")').ignore, true);
    assert.equal(fv.parsePicture('Limite de Credito').ignore, true);
    assert.equal(fv.parsePicture('@BMP').ignore, true);
    assert.equal(fv.formatByPicture('Texto Livre 123', 'C', 'Limite de Credito'), 'Texto Livre 123');

    // bind() formata imediatamente o valor inicial renderizado no HTML
    const fakeInput = {
        value: '12345678901',
        style: {},
        attrs: { 'data-fwwebex-fv-picture': '@R 999.999.999-99', 'data-fwwebex-fv-type': 'C', 'data-fwwebex-fv-decimals': '' },
        getAttribute(k) { return this.attrs[k] || ''; },
        addEventListener() {}
    };
    const fakeHost = {
        querySelectorAll(sel) { return sel === '[data-fwwebex-fv-picture]' ? [fakeInput] : []; },
        querySelector() { return null; }
    };
    sandbox.document.getElementById = (id) => (id === 'fv_test_init' ? fakeHost : null);
    fv.bind('fv_test_init');
    assert.equal(fakeInput.value, '123.456.789-01');
});

test('FormView.Picture atende 100% dos Clipper 5.3 Picture Codes (@B, @(, @), @X, L, Y, $, *)', async () => {
    const js = await fsReadFile(resolve(resRootDir, "js/fw.webex.form.view.js"), "utf8");
    const sandbox = {
        window: {}, document: {}, console, Intl, Number, String, Array, Object, RegExp, Math,
        setTimeout, clearTimeout, Promise, Date, Error, JSON
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    vm.runInNewContext(js, sandbox);
    const fv = sandbox.FWWebEx.FormView;

    // @B (left-justified)
    assert.equal(fv.parsePicture('@EB 999,999.99').leftJustify, true);

    // @( e @) (negativos em parenteses) e ida/volta para numero negativo
    assert.equal(fv.formatByPicture(-125.5, 'N', '@E) 999,999.99', 2), '(125,50)');
    assert.equal(fv.unformatByPicture('(125,50)', 'N', '@E) 999,999.99'), -125.5);
    assert.equal(fv.formatByPicture(-125.5, 'N', '@E( 999,999.99', 2), '(    125,50)');
    assert.equal(fv.unformatByPicture('(    125,50)', 'N', '@E( 999,999.99'), -125.5);

    // @X (DB em negativos)
    assert.equal(fv.formatByPicture(-2350.4, 'N', '@EX 999,999.99', 2), '2.350,40 DB');
    assert.equal(fv.unformatByPicture('2.350,40 DB', 'N', '@EX 999,999.99'), -2350.4);

    // $ e * (preenchimento de espacos a esquerda em numericos)
    assert.equal(fv.formatByPicture(125.5, 'N', '@E ***,**9.99', 2), '****125,50');
    assert.equal(fv.unformatByPicture('****125,50', 'N', '@E ***,**9.99'), 125.5);
    assert.equal(fv.formatByPicture(89.9, 'N', '@E $$$,$$9.99', 2), '$$$$$89,90');
    assert.equal(fv.unformatByPicture('$$$$$89,90', 'N', '@E $$$,$$9.99'), 89.9);

    // L (T/F/Y/N) e Y (Y/N)
    assert.equal(fv.formatByPicture('t', 'C', 'L'), 'T');
    assert.equal(fv.formatByPicture('z', 'C', 'L'), '');
    assert.equal(fv.formatByPicture('n', 'C', 'Y'), 'N');
    assert.equal(fv.formatByPicture('t', 'C', 'Y'), '');
});

test('Browse.renderEditableCell gera input inline com mascara e botao F3 (WebExLookup)', () => {
    const windowObj = { FWWebEx: {}, document: { getElementById: () => null } };
    vm.runInNewContext(runtimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Map, Object, Array, String, Number, Error, JSON
    });
    const Browse = windowObj.FWWebEx.Browse;

    const htmlPrd = Browse.renderEditableCell('brw_sc6', 1, 'C6_PRODUTO', 'C', '@!', 'SB1_069', 'SRV-001');
    assert.ok(htmlPrd.includes('data-fwwebex-grid-edit="true"'));
    assert.ok(htmlPrd.includes('data-field="C6_PRODUTO"'));
    assert.ok(htmlPrd.includes('data-fwwebex-lookup-btn="SB1_069"'));
    assert.ok(htmlPrd.includes('data-fwwebex-lookup-target="brw_sc6_cell_1_c6_produto"'));

    const htmlNum = Browse.renderEditableCell('brw_sc6', 2, 'C6_QTDVEN', 'N', '@E 999,999.99', '', '10,00');
    assert.ok(htmlNum.includes('text-end'));
    assert.ok(!htmlNum.includes('data-fwwebex-lookup-btn'));
});

// 84) WebExMVCAdapter:CommitFromForm nao sobrescreve jValues via SetModel + WebExFormView minimizar padrao + limpeza de is-invalid
test("WebExMVCAdapter CommitFromForm preserves jValues and WebExFormView defaults collapsible + clears is-invalid", async () => {
    const fvSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.form.view.tlpp"), "utf8");
    const mvcSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.mvc.adapter.tlpp"), "utf8");

    // Regression guard: SetModel(oModel, .F.) before SetValues in CommitFromForm
    assert.match(fvSrc, /public data lCollapsible\s+as logical/);
    assert.match(fvSrc, /public method SetModel\(oModel as object,lSync as logical\) as object/);
    assert.match(fvSrc, /paramtype 2 var lSync\s+as logical optional default \.T\./);
    assert.match(fvSrc, /::lCollapsible\s*:=\s*\.T\./);
    assert.match(fvSrc, /data-fwwebex-fv-collapse-btn/);

    const commitBlock = mvcSrc.slice(mvcSrc.lastIndexOf("method CommitFromForm"), mvcSrc.lastIndexOf("method SetFieldState"));
    const idxSetModelNoSync = commitBlock.indexOf("oFormView:SetModel(::oModel,.F.)");
    const idxSetValues = commitBlock.indexOf("oFormView:SetValues(jValues)");
    assert.ok(idxSetModelNoSync > 0, "CommitFromForm must call oFormView:SetModel(::oModel,.F.)");
    assert.ok(idxSetValues > idxSetModelNoSync, "CommitFromForm must call SetValues AFTER SetModel(::oModel,.F.)");
    assert.ok(!commitBlock.includes("oFormView:SetModel(::oModel)"), "CommitFromForm must not call syncing SetModel(::oModel)");

    // Verify JS runtime clears is-invalid on input/change and toggles collapse button '-' <-> '+'
    const fvJs = await readResource("js/fw.webex.form.view.js");
    const jsMatch = [fvJs, fvJs];
    assert.ok(fvJs.length > 0, "FormView JS content must exist");
    const listeners = {};
    const fieldClassSet = new Set(["is-invalid"]);
    const fbEl = { textContent: "Erro anterior" };
    const inputEl = {
        id: "fv_test_C5_CLIENTE",
        value: "000001",
        classList: {
            contains: (c) => fieldClassSet.has(c),
            remove: (c) => fieldClassSet.delete(c),
            add: (c) => fieldClassSet.add(c)
        },
        getAttribute: (a) => (a === "data-fwwebex-fv-field" ? "C5_CLIENTE" : a === "data-fwwebex-fv-type" ? "C" : ""),
        addEventListener: (ev, fn) => { listeners["inp:" + ev] = fn; }
    };
    const collapseTarget = {
        addEventListener: (ev, fn) => { listeners["col:" + ev] = fn; }
    };
    const collapseBtn = {
        textContent: "-",
        attrs: { "data-bs-target": "#fv_test_collapse", "aria-expanded": "true" },
        getAttribute: function (a) { return this.attrs[a]; },
        setAttribute: function (a, v) { this.attrs[a] = v; }
    };
    const hostEl = {
        __fwwebexFvBound: false,
        querySelectorAll: (sel) => {
            if (sel === "[data-fwwebex-fv-field]") return [inputEl];
            if (sel === '[data-fwwebex-fv-collapse-btn="true"]') return [collapseBtn];
            return [];
        },
        querySelector: () => null
    };
    const fakeDoc = {
        getElementById: (id) => {
            if (id === "fv_test") return hostEl;
            if (id === "fv_test_C5_CLIENTE_fb") return fbEl;
            return null;
        },
        querySelector: (sel) => (sel === "#fv_test_collapse" ? collapseTarget : null)
    };
    const ctx = { window: { document: fakeDoc }, document: fakeDoc, console };
    vm.runInNewContext(jsMatch[1], ctx);
    assert.strictEqual(ctx.window.FWWebEx.FormView.bind("fv_test"), true);

    // Firing input (like F3 fill) clears is-invalid and error feedback text
    assert.ok(typeof listeners["inp:input"] === "function");
    listeners["inp:input"]();
    assert.strictEqual(fieldClassSet.has("is-invalid"), false);
    assert.strictEqual(fbEl.textContent, "");

    // Collapse events toggle '-' <-> '+'
    listeners["col:hidden.bs.collapse"]({ target: collapseTarget });
    assert.strictEqual(collapseBtn.textContent, "+");
    assert.strictEqual(collapseBtn.attrs["aria-expanded"], "false");
    listeners["col:shown.bs.collapse"]({ target: collapseTarget });
    assert.strictEqual(collapseBtn.textContent, "-");
    assert.strictEqual(collapseBtn.attrs["aria-expanded"], "true");
});

// 85) CommitToModel respeita CanSetValue(), HandleValidRequest retorna fieldStates e applyFieldStates formata mascara numerica
test("FormView CommitToModel respects CanSetValue and applyFieldStates formats trigger numeric values", async () => {
    const fvSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.form.view.tlpp"), "utf8");
    assert.ok(fvSrc.includes("oSubModel:CanSetValue(cFieldID)"), "CommitToModel must check CanSetValue()");
    assert.ok(fvSrc.includes('jResult["fieldStates"] := xRet["fieldStates"]'), "HandleValidRequest must forward fieldStates");

    const fvJs = await readResource("js/fw.webex.form.view.js");
    const jsMatch = [fvJs, fvJs];
    assert.ok(fvJs.length > 0);
    const valClassSet = new Set(["is-invalid"]);
    const totalInput = {
        value: "0,00",
        type: "text",
        classList: {
            remove: (c) => valClassSet.delete(c),
            add: (c) => valClassSet.add(c)
        },
        getAttribute: (a) => {
            if (a === "data-fwwebex-fv-type") return "N";
            if (a === "data-fwwebex-fv-picture") return "@E 999,999,999.99";
            if (a === "data-fwwebex-fv-decimals") return "2";
            return "";
        }
    };
    const hostEl = {
        querySelector: (sel) => (sel === '[data-fwwebex-fv-field="C6_VALOR"]' ? totalInput : null)
    };
    const fakeDoc = { getElementById: (id) => (id === "fv_trig" ? hostEl : null) };
    const ctx = { window: { document: fakeDoc }, document: fakeDoc, console };
    vm.runInNewContext(jsMatch[1], ctx);
    ctx.window.FWWebEx.FormView.applyFieldStates("fv_trig", { C6_VALOR: { value: 150000 } });
    assert.strictEqual(totalInput.value, "150.000,00");
    assert.strictEqual(valClassSet.has("is-invalid"), false);
});

// 86) FormView e Browse desabilitam autocomplete do browser e validam campo tanto no change quanto no blur
test("FormView and Browse editable cells disable browser autocomplete and validate on change and blur", async () => {
    const fvSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.form.view.tlpp"), "utf8");
    const brwSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.browse.tlpp"), "utf8");
    assert.ok(fvSrc.includes('oInput:SetAttr("autocomplete","off")'), "FormView must disable autocomplete");
    assert.ok(!fvSrc.includes('oInput:SetAttr("name",cFieldID)'), "FormView must not expose static name for browser autofill history");
    assert.ok(brwSrc.includes('autocomplete="off" spellcheck="false" data-lpignore="true" data-form-type="other" class="form-control form-control-sm fwwebex-grid-input'), "Browse editable cells must disable autocomplete");
    assert.ok(fvSrc.includes("el.addEventListener('change', function () { runValid(true); });"), "FormView must trigger validation on change");
});

// 87) Edicao inline de celula (__CELL_EDIT__) recarrega a propria tabela via table.ajax.reload (sem dt indefinido)
test("Browse __CELL_EDIT__ reloads grid via table.ajax.reload without undefined dt reference", async () => {
    const brwSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.browse.tlpp"), "utf8");
    assert.ok(!brwSrc.includes("dt.ajax.reload"), "Must not reference undefined dt variable");
    assert.ok(brwSrc.includes("table.ajax.reload(null, false);"), "Must reload current DataTable via table.ajax.reload(null, false)");
});

// 89) Toast flutuante com temporizador e posicao configuravel (FWWebEx.Toast) integrado ao FormView e Browse
test("FWWebEx.Toast displays timed floating banner at configurable position alongside fixed slot", async () => {
    const fvSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.form.view.tlpp"), "utf8");
    const brwSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.browse.tlpp"), "utf8");
    assert.ok(fvSrc.includes("method SetToastOptions(cPosition,nDurationMs,lEnabled) class WebExFormView"));
    assert.ok(brwSrc.includes("method SetToastOptions(cPosition,nDurationMs,lEnabled) class WebExBrowse"));

    const fvJs = await readResource("js/fw.webex.form.view.js");
    const jsMatch = [fvJs, fvJs];
    assert.ok(fvJs.length > 0);

    const containers = {};
    const makeEl = (tag) => {
        const attrs = {};
        const children = [];
        return {
            tagName: tag.toUpperCase(),
            id: "",
            innerHTML: "",
            style: {},
            children,
            parentNode: null,
            setAttribute(k, v) { attrs[k] = String(v); },
            getAttribute(k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
            appendChild(child) {
                child.parentNode = this;
                children.push(child);
                if (this === fakeDoc.body && child.id) containers[child.id] = child;
                return child;
            },
            removeChild(child) {
                const idx = children.indexOf(child);
                if (idx >= 0) children.splice(idx, 1);
                child.parentNode = null;
            },
            querySelector() { return null; },
            addEventListener() {}
        };
    };
    const slotEl = { innerHTML: "" };
    const hostEl = {
        getAttribute(k) {
            if (k === "data-fwwebex-fv-feedback-mode") return "HEADER";
            if (k === "data-fwwebex-toast-pos") return "bottom-right";
            if (k === "data-fwwebex-toast-duration") return "4000";
            return null;
        }
    };
    const fakeDoc = {
        body: {
            appendChild(el) {
                el.parentNode = this;
                if (el.id) containers[el.id] = el;
                return el;
            }
        },
        createElement: makeEl,
        getElementById(id) {
            if (id === "fv_toast") return hostEl;
            if (id === "fv_toast_feedback") return slotEl;
            return containers[id] || null;
        }
    };
    const scheduled = [];
    const ctx = {
        window: { document: fakeDoc },
        document: fakeDoc,
        console,
        setTimeout: (fn, ms) => { scheduled.push({ fn, ms }); return scheduled.length; },
        clearTimeout: () => {}
    };
    vm.runInNewContext(jsMatch[1], ctx);

    const ok = ctx.window.FWWebEx.FormView.showFeedback("fv_toast", "Pedido gravado com sucesso!", "success");
    assert.strictEqual(ok, true);
    assert.ok(slotEl.innerHTML.includes("Pedido gravado com sucesso!"), "Fixed HEADER slot must remain populated");
    const container = containers["fwwebex-toast-container-bottom-right"];
    assert.ok(container, "Floating toast container must be created at configured bottom-right position");
    assert.strictEqual(container.children.length, 1);
    assert.ok(container.children[0].innerHTML.includes("Pedido gravado com sucesso!"));
    assert.ok(scheduled.some((t) => t.ms === 4000), "Auto-dismiss timer must respect configured 4000ms duration");
});

// 89) Celula editavel da grade expoe data-fwwebex-lookup (habilita tecla F3) e toast so dispara em erro ou showToast=true
test("Browse editable cell exposes data-fwwebex-lookup for F3 and avoids toast spam on normal cell edits", async () => {
    const brwSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.browse.tlpp"), "utf8");
    assert.ok(brwSrc.includes('data-fwwebex-lookup="'), "Editable grid input must include data-fwwebex-lookup for F3");
    assert.ok(brwSrc.includes("if (res.ok === false || res.showToast === true)"), "Inline cell edit must only toast on error or explicit showToast");
});

// 90) FormView.showFeedback suporta override por resposta (toastPosition, toastDuration, feedbackMode) usado no Exemplo 070
test("FormView.showFeedback supports per-response toastPosition, toastDuration and feedbackMode overrides", async () => {
    const fvSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.form.view.tlpp"), "utf8");
    const fvJs = await readResource("js/fw.webex.form.view.js");
    const jsMatch = [fvJs, fvJs];
    assert.ok(fvJs.length > 0);

    const containers = {};
    const makeEl = (tag) => {
        const attrs = {};
        const children = [];
        return {
            tagName: tag.toUpperCase(),
            id: "",
            innerHTML: "",
            style: {},
            children,
            parentNode: null,
            setAttribute(k, v) { attrs[k] = String(v); },
            getAttribute(k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
            appendChild(child) {
                child.parentNode = this;
                children.push(child);
                if (this === fakeDoc.body && child.id) containers[child.id] = child;
                return child;
            },
            removeChild(child) {
                const idx = children.indexOf(child);
                if (idx >= 0) children.splice(idx, 1);
            },
            querySelector() { return null; },
            addEventListener() {}
        };
    };
    const slotEl = { innerHTML: "" };
    const hostEl = { getAttribute: () => null };
    const fakeDoc = {
        body: { appendChild(el) { if (el.id) containers[el.id] = el; return el; } },
        createElement: makeEl,
        getElementById(id) {
            if (id === "fv_070") return hostEl;
            if (id === "fv_070_feedback") return slotEl;
            return containers[id] || null;
        }
    };
    const scheduled = [];
    const ctx = {
        window: { document: fakeDoc },
        document: fakeDoc,
        console,
        setTimeout: (fn, ms) => { scheduled.push({ fn, ms }); return scheduled.length; },
        clearTimeout: () => {}
    };
    vm.runInNewContext(jsMatch[1], ctx);

    const ok = ctx.window.FWWebEx.FormView.showFeedback("fv_070", "Alerta centralizado!", "warning", {
        feedbackMode: "TOAST",
        toastPosition: "center",
        toastDuration: 2000,
        toastEnabled: true
    });
    assert.strictEqual(ok, true);
    assert.strictEqual(slotEl.innerHTML, "", "TOAST-only mode must not write to HEADER slot");
    assert.ok(containers["fwwebex-toast-container-center"], "Must create center toast container");
    assert.ok(scheduled.some((t) => t.ms === 2000), "Must use overridden 2000ms timer");
});

test("WebExExecAutoAdapter: implements SX3 normalization, FWVetByDic preserving LINPOS/AUTDELETA, transaction safety and GetAutoGRLog parser", async () => {
    const src = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.execauto.adapter.tlpp"), "utf8");
    assert.match(src, /class WebExExecAutoAdapter from ClassBase/);
    assert.match(src, /public method PrepareHeader\(/);
    assert.match(src, /public method PrepareItems\(/);
    assert.match(src, /public method SetHeader\(/);
    assert.match(src, /public method SetItems\(/);
    assert.match(src, /public method AddHeaderField\(/);
    assert.match(src, /public method OrderByDic\(/);
    assert.match(src, /public method ClearData\(/);
    assert.match(src, /public method SetExtraParam\(/);
    assert.match(src, /public method GetExtraParam\(/);
    assert.match(src, /public method HasExtraParam\(/);
    assert.match(src, /public method ClearExtraParams\(/);
    assert.match(src, /Eval\(::bExecAuto,self,::aHeader,::aItems,nOp\)/);
    assert.doesNotMatch(src, /\bMSExecAuto\(\s*::bExecAuto/);
    assert.match(src, /public method NormalizeValue\(/);
    assert.match(src, /public method BuildHeaderArray\(/);
    assert.match(src, /public method BuildItemsArray\(/);
    assert.match(src, /public method ParseAutoGRLog\(/);
    assert.match(src, /public method Execute\(/);
    assert.match(src, /public method ExecuteFromForm\(/);
    // Standard GetAutoGRLog & production MSExecAuto patterns
    assert.match(src, /FWVetByDic\(/);
    assert.match(src, /public method PutFileInEof\(/);
    assert.match(src, /::PutFileInEof\(/);
    assert.doesNotMatch(src, /FindFunction\("PutFileInEof"\)/);
    assert.match(src, /Begin Transaction[\s\S]*?::ExecuteCore\([\s\S]*?End Transaction/);
    assert.match(src, /private lAutoErrNoFile\s*:=\s*\.T\./);
    assert.match(src, /private lMsErroAuto\s*:=\s*\.F\./);
    assert.match(src, /private lMsHelpAuto\s*:=\s*\.T\./);
    assert.match(src, /Begin Transaction/);
    assert.match(src, /DisarmTransaction\(\)/);
    assert.match(src, /GetAutoGRLog\(\)/);
    assert.match(src, /"LINPOS"/);
    assert.match(src, /"AUTDELETA"/);
    assert.match(src, /< -- Invalido/);
    assert.match(src, /ERRO NO ITEM /);
    assert.match(src, /ERRO -->/);
    // Ensure FWVetByDic runs BEFORE LINPOS/AUTDELETA injection
    const idxVet = src.indexOf("FWVetByDic(aDicItem");
    const idxLin = src.indexOf("aAdd(aFinalItem,aLinPos)");
    const idxDel = src.indexOf('aAdd(aFinalItem,{"AUTDELETA","S",Nil})');
    assert.ok(idxVet > 0 && idxLin > idxVet && idxDel > idxLin, "FWVetByDic must run before LINPOS and AUTDELETA injection");
    // Ensure paramtype uses 'as block' (never 'as codeblock')
    assert.doesNotMatch(src, /paramtype\s+\d+\s+var\s+\w+\s+as\s+codeblock/i);
});

test("Example 071 (MATA410 ExecAuto): registered in Example 000 under ExecAuto and uses WebExExecAutoAdapter", async () => {
    const src071 = await readFile(resolve(__dirname, "../../../tests/fw.webex.examples/071/fw.webex.example.071.tlpp"), "utf8");
    const src000 = await readFile(resolve(__dirname, "../../../tests/fw.webex.examples/000/fw.webex.example.000.tlpp"), "utf8");
    assert.match(src071, /procedure U_FWWebExExample_071\(\)/);
    assert.match(src071, /WebExExecAutoAdapter\(\):New\("MATA410","SC5","SC6"/);
    assert.match(src071, /TCSQLToArr\(/);
    assert.match(src071, /PrepareHeader\(/);
    assert.match(src071, /PrepareItems\(/);
    assert.match(src071, /MSExecAuto\(\{\|a,b,c\| MATA410\(a,b,c\)\},aCab,aIt,nOp\)/);
    assert.match(src071, /ParseAutoGRLog\(/);
    assert.match(src071, /oAdapter:Execute\(/);
    assert.match(src071, /< -- Invalido/);
    assert.match(src000, /\["TOTVSFeatures"\]\["ExecAuto"\]:=JSONObject\(\):New\(\)/);
    assert.match(src000, /case \(cRight\$"071"\)/);
});

test("Browse Legend Quick Filter: WebExBrowseLegend builds filter bar/modal buttons and WebExBrowseFilter evaluates legend conditions", async () => {
    const legSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.browse.legend.tlpp"), "utf8");
    const fltSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.browse.filter.tlpp"), "utf8");
    const brwSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.browse.tlpp"), "utf8");
    assert.match(legSrc, /public method BuildFilterBar\(/);
    assert.match(legSrc, /data-fwwebex-legend-filter/);
    assert.match(legSrc, /data-fwwebex-legend-idx/);
    assert.match(fltSrc, /public data aLegendFilters as array/);
    assert.match(fltSrc, /public method SetLegendFilters\(/);
    assert.match(fltSrc, /public method GetActiveLegendIndices\(/);
    assert.match(brwSrc, /public data lLegendFilter\s+as logical/);
    assert.match(brwSrc, /public method SetLegendFilter\(/);
    assert.match(brwSrc, /legendOnly/);
    assert.match(brwSrc, /legendIndices/);
    assert.match(brwSrc, /syncLegendButtons/);
});

test("WebExBranchHelper & WebExFormBrowse SetBranchTree: implements GetUserID, SM0/PswRet access filter, safe ChangeFilAnt and collapsible branch tree", async () => {
    const brSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.branch.helper.tlpp"), "utf8");
    const fbSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.form.browse.tlpp"), "utf8");
    const ex071 = await readFile(resolve(__dirname, "../../../tests/fw.webex.examples/071/fw.webex.example.071.tlpp"), "utf8");
    assert.match(brSrc, /class WebExBranchHelper/);
    assert.match(brSrc, /static method GetUserID\(/);
    assert.match(brSrc, /static method GetUserAllowedBranches\(/);
    assert.match(brSrc, /static method HasBranchAccess\(/);
    assert.match(brSrc, /static method ChangeFilAnt\(/);
    assert.match(brSrc, /static method GetSQLBranchFilter\(/);
    assert.match(brSrc, /FWSQLUsrFilial\(/);
    assert.match(brSrc, /static method BuildBranchTree\(/);
    assert.match(brSrc, /FWLoadSM0\(/);
    assert.match(brSrc, /PswRet\(/);
    assert.match(brSrc, /RPCSetEmpFil\(/);
    assert.match(brSrc, /FWSM0Util\(\):setSM0PositionBycFilAnt\(\)/);
    assert.match(fbSrc, /public method SetBranchTree\(/);
    assert.match(fbSrc, /data-fwwebex-branch-toggle/);
    assert.match(ex071, /oBrwPed:SetBranchTree\(/);
    assert.match(ex071, /AddHeaderField\("C5_FILIAL",xFilial\("SC5"\)\)/);
});

test('FormView and Browse enforce SX3 field size via maxlength attribute', async () => {
    const fvSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.form.view.tlpp"), "utf8");
    assert.ok(fvSrc.includes('GetSX3Cache(jField["id"],"X3_TAMANHO")'), 'WebExFormViewStruct:AddField should auto-resolve X3_TAMANHO');
    assert.ok(fvSrc.includes('static method CalcInputMaxLen('), 'WebExFormView should expose CalcInputMaxLen');
    assert.ok(fvSrc.includes('oInput:SetAttr("maxlength",AllTrim(Str(nMaxLen)))'), 'WebExFormView should emit HTML maxlength');
    assert.ok(browseSource.includes('GetSX3Cache(Upper(AllTrim(oCol:GetField())),"X3_TAMANHO")'), 'WebExBrowse editable cell should auto-resolve X3_TAMANHO');

    const windowObj = { FWWebEx: {}, document: { getElementById: () => null } };
    vm.runInNewContext(runtimeCode, {
        window: windowObj, globalThis: windowObj, document: windowObj.document, setTimeout, clearTimeout,
        Promise, Date, Map, Object, Array, String, Number, Error, JSON
    });
    const htmlWithMax = windowObj.FWWebEx.Browse.renderEditableCell('brw_sz', '01', 'C5_NUM', 'C', '@X', '', 'pcpCE6', 6);
    assert.ok(htmlWithMax.includes('maxlength="6"'), 'renderEditableCell should render maxlength="6" for C5_NUM');
    const htmlDate = windowObj.FWWebEx.Browse.renderEditableCell('brw_sz', '01', 'C6_ENTREG', 'D', '', '', '2026-12-03', 8);
    assert.ok(!htmlDate.includes('maxlength='), 'renderEditableCell should not emit maxlength on date inputs');
});

test('F1 Field Help and Validation: BuildFieldHelp uses GetHlpSoluc/SX3 and JS toggles Ajuda/Validacao', async () => {
    const thSrc = await readFile(resolve(__dirname, "../../../../../include/fw.webex.totvs.features.th"), "utf8");
    const dispSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.dispatcher.tlpp"), "utf8");
    const fvSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.form.view.tlpp"), "utf8");

    assert.ok(thSrc.includes('#define FWWEBEX_FORMVIEW_EVT_HELP'), 'Header should define FWWEBEX_FORMVIEW_EVT_HELP');
    assert.ok(dispSrc.includes('case (cEvent == FWWEBEX_FORMVIEW_EVT_HELP)'), 'Dispatcher should map FWWEBEX_FORMVIEW_EVT_HELP');
    assert.ok(dispSrc.includes('WebExFormView():BuildFieldHelp(jRequest,oBrowse)'), 'Dispatcher should invoke WebExFormView():BuildFieldHelp');
    assert.ok(fvSrc.includes('GetHlpSoluc(cField)'), 'BuildFieldHelp should read official help via GetHlpSoluc');
    assert.ok(fvSrc.includes('GetSX3Cache(cField,"X3_VALID")'), 'BuildFieldHelp should read X3_VALID via GetSX3Cache');
    assert.ok(fvSrc.includes('X3Obrigat(cField)'), 'BuildFieldHelp should check X3Obrigat');

    const sent = [];
    const listeners = [];
    const appended = [];
    const fakeBody = {
        appendChild(node) { appended.push(node); node.parentNode = fakeBody; },
        removeChild(node) { const i = appended.indexOf(node); if (i >= 0) appended.splice(i, 1); node.parentNode = null; }
    };
    const fakeDoc = {
        body: fakeBody,
        addEventListener() {},
        getElementById(id) { return appended.find(n => n.id === id) || null; },
        createElement(tag) {
            return {
                tagName: tag.toUpperCase(), id: '', className: '', style: {}, innerHTML: '',
                setAttribute() {}, querySelector() { return null; }
            };
        }
    };
    const winObj = {
        document: fakeDoc,
        innerWidth: 1280,
        innerHeight: 720,
        FWWebEx: {
            TWebChannel: {
                onAdvplToJs(fn) { listeners.push(fn); return () => {}; },
                send(ev, payload) {
                    sent.push({ ev, payload: JSON.parse(payload) });
                    const req = JSON.parse(payload);
                    setTimeout(() => {
                        listeners.forEach(fn => fn('FWWEBEX_FORMVIEW_HELP_RESULT', JSON.stringify({
                            id: req.id,
                            ok: true,
                            field: 'C5_NUM',
                            title: 'Numero',
                            help: 'Numero do pedido de venda.',
                            summary: 'Tipo C Tamanho 6 Decimais 0 Uso Livre',
                            validFunc: 'Funcao: NaoVazio().And.ExistChav("SC5")',
                            validDesc: 'Bloqueia cadastramento de itens com o mesmo codigo e Bloqueia a entrada de campos vazios.'
                        })));
                    }, 1);
                }
            }
        }
    };
    vm.runInNewContext(formViewRuntimeCode, {
        window: winObj, globalThis: winObj, document: fakeDoc, setTimeout, clearTimeout,
        Promise, Date, Map, Object, Array, String, Number, Error, JSON
    });

    const resp = await winObj.FWWebEx.FormView.openFieldHelp(null, 'fv_071', 'C5_NUM');
    assert.equal(sent.length, 1);
    assert.equal(sent[0].ev, 'FWWEBEX_FORMVIEW_HELP');
    assert.equal(sent[0].payload.field, 'C5_NUM');
    assert.equal(resp.field, 'C5_NUM');
    assert.equal(appended.length, 1);
    assert.ok(appended[0].innerHTML.includes('Numero do pedido de venda.'));
    assert.ok(appended[0].innerHTML.includes('Validacao'));
    winObj.FWWebEx.FormView.renderFieldHelpPopover(null, resp, 'valid');
    assert.ok(appended[0].innerHTML.includes('Tipo C Tamanho 6 Decimais 0 Uso Livre'));
    assert.ok(appended[0].innerHTML.includes('NaoVazio().And.ExistChav(&quot;SC5&quot;)'));
});

test('WebExFormBrowse Ocultar Filiais hides LEFT column completely and expands CENTER col-md-*', async () => {
    const branchJs = await readResource("js/fw.webex.form.browse.branch.js");
    assert.ok(branchJs.length > 0, "fw.webex.form.browse.branch.js should exist");
    let js = branchJs
        .replace(/__BROWSE_ID__/g, "brw_071")
        .replace(/__EXP_CLS__/g, "col-md-10")
        .replace(/__BASE_CLS__/g, "col-md-7");

    function mkClassList(init) {
        const set = new Set(init);
        return {
            add(c) { set.add(c); },
            remove(c) { set.delete(c); },
            contains(c) { return set.has(c); },
            [Symbol.iterator]() { return set[Symbol.iterator](); }
        };
    }
    let clickFn = null;
    const btn = { textContent: "Ocultar Filiais", addEventListener(ev, fn) { if (ev === "click") clickFn = fn; } };
    const leftStyle = {};
    const leftCol = {
        classList: mkClassList(["col-md-3", "d-flex", "flex-column"]),
        style: { setProperty(k, v) { leftStyle[k] = v; }, removeProperty(k) { delete leftStyle[k]; } }
    };
    const centerCol = { classList: mkClassList(["col-md-7", "d-flex", "flex-column"]) };
    const host = {
        querySelector(sel) {
            if (sel.includes("branch-toggle")) return btn;
            if (sel.includes("LEFT")) return leftCol;
            if (sel.includes("CENTER")) return centerCol;
            return null;
        }
    };
    const doc = { readyState: "complete", getElementById(id) { return id === "brw_071" ? host : null; } };
    const win = { document: doc, dispatchEvent() {} };
    vm.runInNewContext(js, { window: win, document: doc, Array, RegExp, Event: function () {} });

    assert.equal(typeof clickFn, "function", "click listener should be bound");
    clickFn();
    assert.equal(leftCol.classList.contains("d-none"), true);
    assert.equal(leftCol.classList.contains("d-flex"), false);
    assert.equal(leftStyle.display, "none");
    assert.equal(centerCol.classList.contains("col-md-7"), false);
    assert.equal(centerCol.classList.contains("col-md-10"), true);
    assert.equal(btn.textContent, "Exibir Filiais");

    clickFn();
    assert.equal(leftCol.classList.contains("d-none"), false);
    assert.equal(leftCol.classList.contains("d-flex"), true);
    assert.equal(leftStyle.display, undefined);
    assert.equal(centerCol.classList.contains("col-md-10"), false);
    assert.equal(centerCol.classList.contains("col-md-7"), true);
    assert.equal(btn.textContent, "Ocultar Filiais");
});

test('WebExDictHelper: implements X3_CONTEXT, X3_VISUAL, X3_RELACAO, X3_INIBRW, X3_FOLDER/SXA and X3_TRIGGER/SX7', async () => {
    const dhSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.dict.helper.tlpp"), "utf8");
    const fvSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.form.view.tlpp"), "utf8");
    const bcSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.browse.column.tlpp"), "utf8");
    const eaSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.execauto.adapter.tlpp"), "utf8");

    assert.match(dhSrc, /static method IsVirtualField\(/);
    assert.match(dhSrc, /static method IsVisualOnly\(/);
    assert.match(dhSrc, /static method HasTrigger\(/);
    assert.match(dhSrc, /static method LoadFoldersFromSXA\(/);
    assert.match(dhSrc, /static method EvalRelacao\(/);
    assert.match(dhSrc, /static method EvalIniBrw\(/);
    assert.match(dhSrc, /static method RunSX7Triggers\(/);
    assert.ok(dhSrc.includes('"X3_CONTEXT"'), 'Should check X3_CONTEXT for virtual fields');
    assert.ok(dhSrc.includes('"X3_VISUAL"'), 'Should check X3_VISUAL for visual-only fields');
    assert.ok(dhSrc.includes('"X3_RELACAO"'), 'Should read X3_RELACAO');
    assert.ok(dhSrc.includes('"X3_INIBRW"'), 'Should read X3_INIBRW');
    assert.ok(dhSrc.includes('"X3_TRIGGER"'), 'Should check X3_TRIGGER');
    assert.ok(dhSrc.includes('dbSelectArea("SXA")'), 'Should load folders from SXA');
    assert.ok(dhSrc.includes('dbSelectArea("SX7")'), 'Should run triggers from SX7');

    assert.match(fvSrc, /public method LoadFoldersFromSXA\(/);
    assert.match(fvSrc, /public method EvalInitPad\(/);
    assert.ok(fvSrc.includes('WebExDictHelper():RunSX7Triggers('), 'WebExFormView should execute SX7 triggers in HandleValidRequest');
    assert.ok(fvSrc.includes('lVisualOnly'), 'WebExFormView should enforce X3_VISUAL == V as readonly');
    assert.ok(bcSrc.includes('WebExDictHelper():EvalIniBrw('), 'WebExBrowseColumn should evaluate X3_INIBRW');
    assert.ok(eaSrc.includes('WebExDictHelper():IsVirtualField('), 'WebExExecAutoAdapter should skip virtual fields');
});

test('FWWebEx.MessageCenter records messages, renders Ver detalhes button and shows full GetAutoGRLog drawer', async () => {
    const eaSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.execauto.adapter.tlpp"), "utf8");
    assert.ok(eaSrc.includes('jRes["details"]      := jParsed["rawLog"]'), 'ExecAutoAdapter should expose details in response');
    assert.ok(eaSrc.includes('Prioriza a mensagem real de AJUDA/HELP'), 'ParseAutoGRLog should prioritize AJUDA/HELP lines');

    const appended = [];
    const fakeBody = {
        appendChild(node) { appended.push(node); node.parentNode = fakeBody; },
        removeChild(node) { const i = appended.indexOf(node); if (i >= 0) appended.splice(i, 1); node.parentNode = null; }
    };
    const slot = { innerHTML: '', querySelector() { return null; } };
    const doc = {
        body: fakeBody,
        getElementById(id) {
            if (id === 'fv071_feedback') return slot;
            return appended.find(n => n.id === id) || null;
        },
        createElement(tag) {
            return {
                tagName: tag.toUpperCase(), id: '', type: '', style: {}, innerHTML: '',
                setAttribute() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }
            };
        }
    };
    const win = { document: doc, FWWebEx: {} };
    const fvCode = await readResource("js/fw.webex.form.view.js");
    vm.runInNewContext(fvCode, {
        window: win, globalThis: win, document: doc, setTimeout, clearTimeout,
        Promise, Date, Map, Object, Array, String, Number, Error, JSON
    });

    const rawLog = 'AJUDA:A410NATCLI\nO parametro MV_1DUPNAT nao foi informado no cliente.\nErro --> Inconsistencia na Linha de Itens';
    win.FWWebEx.FormView.showFeedback('fv071', 'AJUDA:A410NATCLI - MV_1DUPNAT', 'warning', {
        details: rawLog,
        source: 'MATA410',
        toastEnabled: false
    });
    assert.ok(slot.innerHTML.includes('Ver detalhes'), 'Inline alert should render Ver detalhes button');
    assert.equal(win.FWWebEx.MessageCenter.getMessages().length, 1);
    const drawer = win.FWWebEx.MessageCenter.open(1);
    assert.ok(drawer && drawer.innerHTML.includes('AJUDA:A410NATCLI'), 'Drawer should display full GetAutoGRLog details');
    assert.ok(drawer.innerHTML.includes('Copiar log'), 'Drawer should provide Copiar log button');
});

test('FWWebEx.MessageCenter: supports opt-in OS/Windows Notification API when hidden and focuses window on click', async () => {
    const fvSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.form.view.tlpp"), "utf8");
    const fvCode = await readResource("js/fw.webex.form.view.js");

    const appended = [];
    const fakeBody = {
        appendChild(node) { appended.push(node); node.parentNode = fakeBody; },
        removeChild(node) { const i = appended.indexOf(node); if (i >= 0) appended.splice(i, 1); node.parentNode = null; }
    };
    const doc = {
        hidden: false,
        visibilityState: 'visible',
        body: fakeBody,
        getElementById(id) { return appended.find(n => n.id === id) || null; },
        createElement(tag) {
            return {
                tagName: tag.toUpperCase(), id: '', type: '', style: {}, innerHTML: '',
                setAttribute() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }
            };
        }
    };
    const store = new Map();
    const dispatched = [];
    let focusCount = 0;
    function FakeNotification(title, opts) {
        this.title = title;
        this.opts = opts || {};
        this.closed = false;
        this.close = () => { this.closed = true; };
        dispatched.push(this);
    }
    FakeNotification.permission = 'default';
    FakeNotification.requestPermission = async () => {
        FakeNotification.permission = 'granted';
        return 'granted';
    };

    const win = {
        document: doc,
        FWWebEx: {},
        isSecureContext: true,
        Notification: FakeNotification,
        localStorage: {
            getItem(k) { return store.has(k) ? store.get(k) : null; },
            setItem(k, v) { store.set(k, String(v)); }
        },
        focus() { focusCount++; }
    };

    vm.runInNewContext(fvCode, {
        window: win, globalThis: win, document: doc, setTimeout, clearTimeout,
        Promise, Date, Map, Object, Array, String, Number, Error, JSON
    });

    // Trigger lazy init via showFeedback
    win.FWWebEx.FormView.showFeedback('fv071', 'Inicial', 'info', { toastEnabled: false });
    const mc = win.FWWebEx.MessageCenter;
    assert.equal(mc.isDesktopSupported(), true);
    assert.equal(mc.isDesktopEnabled(), false);

    // Enable via opt-in toggle
    const enabled = await mc.toggleDesktopNotifications();
    assert.equal(enabled, true);
    assert.equal(mc.isDesktopEnabled(), true);
    assert.equal(store.get('fwwebex.msgcenter.desktop'), '1');
    // Confirmation notification fired
    assert.equal(dispatched.length, 1);

    // While tab is visible (hidden = false), push should NOT fire OS notification
    mc.push({ type: 'warning', message: 'Aviso em primeiro plano', source: 'MATA410' });
    assert.equal(dispatched.length, 1);

    // When tab is hidden (background), push MUST fire OS notification
    doc.hidden = true;
    doc.visibilityState = 'hidden';
    const rec = mc.push({ type: 'danger', message: 'Erro no Pedido WMS214', details: 'AJUDA:A410NATCLI', source: 'MATA410' });
    assert.equal(dispatched.length, 2);
    assert.ok(dispatched[1].title.includes('MATA410'));
    assert.ok(dispatched[1].opts.body.includes('WMS214'));

    // Clicking notification focuses window and opens drawer on that record
    dispatched[1].onclick();
    assert.equal(focusCount, 1);
    assert.equal(dispatched[1].closed, true);
    const drawer = doc.getElementById('fwwebex-msgcenter-drawer');
    assert.ok(drawer && drawer.innerHTML.includes('Alertas OS: ON'));
    assert.ok(drawer.innerHTML.includes('AJUDA:A410NATCLI'));

    // Disabling toggle turns it off
    const disabled = await mc.toggleDesktopNotifications();
    assert.equal(disabled, false);
    assert.equal(mc.isDesktopEnabled(), false);
    assert.equal(store.get('fwwebex.msgcenter.desktop'), '0');
    assert.equal(rec.id > 0, true);
});

test('FWWebEx.MessageCenter: FAB pill is draggable, clamps to viewport, persists in localStorage and suppresses click after drag', async () => {
    const fvSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.form.view.tlpp"), "utf8");
    const fvCode = await readResource("js/fw.webex.form.view.js");

    const appended = [];
    const winListeners = {};
    const store = new Map();
    const fakeBody = {
        appendChild(node) { appended.push(node); node.parentNode = fakeBody; },
        removeChild(node) { const i = appended.indexOf(node); if (i >= 0) appended.splice(i, 1); node.parentNode = null; }
    };
    const doc = {
        body: fakeBody,
        getElementById(id) { return appended.find(n => n.id === id) || null; },
        createElement(tag) {
            const listeners = {};
            return {
                tagName: tag.toUpperCase(), id: '', type: '', style: {}, innerHTML: '',
                setAttribute() {},
                getBoundingClientRect() { return { left: 1000, top: 650, width: 140, height: 34 }; },
                addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
                trigger(ev, payload) { (listeners[ev] || []).forEach(fn => fn(payload)); },
                querySelector() { return null; }, querySelectorAll() { return []; }
            };
        }
    };
    const win = {
        document: doc,
        FWWebEx: {},
        innerWidth: 1280,
        innerHeight: 720,
        addEventListener(ev, fn) { (winListeners[ev] = winListeners[ev] || []).push(fn); },
        localStorage: {
            getItem(k) { return store.has(k) ? store.get(k) : null; },
            setItem(k, v) { store.set(k, String(v)); }
        }
    };

    vm.runInNewContext(fvCode, {
        window: win, globalThis: win, document: doc, setTimeout, clearTimeout,
        Promise, Date, Map, Object, Array, String, Number, Math, Error, JSON
    });

    win.FWWebEx.FormView.showFeedback('fv071', 'Teste drag', 'info', { toastEnabled: false });
    const fab = doc.getElementById('fwwebex-msgcenter-fab');
    assert.ok(fab, 'FAB should be created');

    // Simulate mouse drag from (1020, 660) -> (200, 120)
    fab.trigger('mousedown', { type: 'mousedown', button: 0, clientX: 1020, clientY: 660 });
    (winListeners.mousemove || []).forEach(fn => fn({ clientX: 200, clientY: 120, preventDefault() {} }));
    (winListeners.mouseup || []).forEach(fn => fn({}));

    assert.equal(fab.style.left, '180px');
    assert.equal(fab.style.top, '110px');
    assert.equal(fab.style.right, 'auto');
    assert.equal(fab.style.bottom, 'auto');
    const saved = JSON.parse(store.get('fwwebex.msgcenter.fabpos'));
    assert.equal(saved.left, 180);
    assert.equal(saved.top, 110);

    // Click immediately after drag must NOT open drawer
    fab.trigger('click', {});
    assert.equal(doc.getElementById('fwwebex-msgcenter-drawer'), null);

    // Next normal click MUST open drawer
    fab.trigger('click', {});
    assert.ok(doc.getElementById('fwwebex-msgcenter-drawer'));
});

test('WebExFormView: auto-docks action bar into modal header and groups >2 user buttons into Outras Acoes', async () => {
    const fvSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.form.view.tlpp"), "utf8");
    const fvCode = await readResource("js/fw.webex.form.view.js");

    function makeClassList(initial = []) {
        const set = new Set(initial);
        return {
            add(...cls) { cls.forEach(c => set.add(c)); },
            remove(...cls) { cls.forEach(c => set.delete(c)); },
            toggle(c) { if (set.has(c)) set.delete(c); else set.add(c); },
            contains(c) { return set.has(c); }
        };
    }
    function makeEl(tag, classes = [], attrs = {}) {
        const children = [];
        const listeners = {};
        const el = {
            tagName: tag.toUpperCase(),
            classList: makeClassList(classes),
            attrs: { ...attrs },
            children,
            parentNode: null,
            style: {},
            innerHTML: '',
            setAttribute(k, v) { this.attrs[k] = String(v); },
            getAttribute(k) { return this.attrs[k] ?? null; },
            addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
            appendChild(ch) {
                if (ch.parentNode && ch.parentNode.children) {
                    const idx = ch.parentNode.children.indexOf(ch);
                    if (idx >= 0) ch.parentNode.children.splice(idx, 1);
                }
                ch.parentNode = el;
                children.push(ch);
                return ch;
            },
            insertBefore(ch, ref) {
                if (ch.parentNode && ch.parentNode.children) {
                    const idx = ch.parentNode.children.indexOf(ch);
                    if (idx >= 0) ch.parentNode.children.splice(idx, 1);
                }
                ch.parentNode = el;
                const pos = children.indexOf(ref);
                if (pos >= 0) children.splice(pos, 0, ch);
                else children.push(ch);
                return ch;
            },
            querySelector(sel) {
                if (sel === '[data-fwwebex-fv-actionbar="fv99"]') return actionBar.parentNode === el ? actionBar : null;
                if (sel === '[data-fwwebex-fv-cancel="fv99"]') return cancelBtn;
                if (sel === '[data-fwwebex-fv-submit="fv99"]') return submitBtn;
                if (sel === '[data-fwwebex-modal-expand]') return expBtn;
                if (sel === '.modal-header') return modalHeader;
                return null;
            },
            querySelectorAll(sel) {
                if (sel === '[data-fwwebex-fv-userbtn]') return [uBtn1, uBtn2, uBtn3];
                return [];
            }
        };
        return el;
    }

    const modalEl = makeEl('div', ['modal']);
    const modalHeader = makeEl('div', ['modal-header']);
    const titleEl = makeEl('h5', ['modal-title']);
    const ctrlGroup = makeEl('div', ['d-flex', 'ms-auto']);
    const expBtn = makeEl('button', [], { 'data-fwwebex-modal-expand': 'true' });
    ctrlGroup.appendChild(expBtn);
    modalHeader.appendChild(titleEl);
    modalHeader.appendChild(ctrlGroup);
    modalEl.appendChild(modalHeader);

    const host = makeEl('div', ['fwwebex-formview'], { id: 'fv99' });
    host.closest = (sel) => (sel === '.modal' ? modalEl : null);
    const actionBar = makeEl('div', ['d-flex', 'mt-3', 'pt-2', 'border-top'], { 'data-fwwebex-fv-actionbar': 'fv99' });
    const uBtn1 = makeEl('button', ['btn'], { 'data-fwwebex-fv-userbtn': 'b1' });
    const uBtn2 = makeEl('button', ['btn'], { 'data-fwwebex-fv-userbtn': 'b2' });
    const uBtn3 = makeEl('button', ['btn'], { 'data-fwwebex-fv-userbtn': 'b3' });
    const cancelBtn = makeEl('button', ['btn'], { 'data-fwwebex-fv-cancel': 'fv99' });
    const submitBtn = makeEl('button', ['btn'], { 'data-fwwebex-fv-submit': 'fv99' });
    [uBtn1, uBtn2, uBtn3, cancelBtn, submitBtn].forEach(b => actionBar.appendChild(b));
    host.appendChild(actionBar);

    const doc = {
        getElementById(id) { return id === 'fv99' ? host : null; },
        createElement(tag) { return makeEl(tag); },
        addEventListener() {},
        querySelector(sel) { return sel === '[data-fwwebex-fv-submit="fv99"]' ? submitBtn : null; }
    };
    const win = { document: doc, FWWebEx: {} };

    vm.runInNewContext(fvCode, {
        window: win, globalThis: win, document: doc, setTimeout, clearTimeout,
        Promise, Date, Map, Object, Array, String, Number, Math, Error, JSON
    });

    assert.equal(win.FWWebEx.FormView.bind('fv99'), true);
    assert.equal(actionBar.parentNode, modalHeader, 'Action bar should be docked into modal-header');
    assert.equal(modalHeader.children.indexOf(actionBar) < modalHeader.children.indexOf(ctrlGroup), true, 'Action bar should sit before expand/close controls');
    assert.equal(modalHeader.classList.contains('fwwebex-fv-has-actions'), true);
    assert.equal(ctrlGroup.classList.contains('ms-auto'), false);
    assert.equal(actionBar.classList.contains('fwwebex-fv-header-actions'), true);
    assert.equal(actionBar.classList.contains('border-top'), false);
    // 3rd user button should be moved into overflow menu
    assert.equal(uBtn3.parentNode.className, 'fwwebex-fv-overflow-menu');

    // setOperation(1) must still hide submitBtn even when docked in modal header
    win.FWWebEx.FormView.setOperation('fv99', 1);
    assert.equal(submitBtn.classList.contains('d-none'), true);
});

test('UX Excellence Standard: removes forced uppercase on headers, uses Exportar collection, dark scrollbar and accented Acoes', async () => {
    const brSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.browse.tlpp"), "utf8");
    const fvSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.form.view.tlpp"), "utf8");

    assert.equal(brSrc.includes('text-transform: uppercase;'), false, 'Browse thead th must preserve dictionary/user casing');
    const ghIdx = fvSrc.indexOf('.fwwebex-fv-group-hdr {');
    assert.equal(fvSrc.slice(ghIdx, ghIdx + 350).includes('text-transform: uppercase;'), false, 'FormView group header must preserve natural casing');
    assert.ok(brSrc.includes('jExport["extend"]      := "collection"'), 'Browse should group export buttons under Exportar collection');
    assert.ok(brSrc.includes('scrollbar-color: #475569 #0f172a;'), 'Browse should include dark-mode scrollbar styling');
    assert.ok(brSrc.includes('A&ccedil;&otilde;es'), 'Browse should use accented HTML entity for Acoes');
    assert.ok(fvSrc.includes('Outras A&ccedil;&otilde;es'), 'FormView should use accented HTML entity for Outras Acoes');
});

test('UX Keyboard Ergonomics: Ctrl+S submits form, Enter advances focus, submit shows Gravando spinner', async () => {
    const fvSrc = await readFile(resolve(__dirname, "../fw.webex.totvs.feature.form.view.tlpp"), "utf8");
    const fvCode = await readResource("js/fw.webex.form.view.js");

    const listeners = {};
    let submitClicked = 0;
    let f2Focused = 0;
    const f1 = { tagName: 'INPUT', type: 'text', disabled: false, readOnly: false, getAttribute() { return null; } };
    const f2 = { tagName: 'INPUT', type: 'text', disabled: false, readOnly: false, focus() { f2Focused++; }, select() {}, getAttribute() { return null; } };
    const submitBtn = { disabled: false, innerHTML: 'Confirmar', click() { submitClicked++; }, addEventListener() {}, classList: { contains() { return false; } } };
    const host = {
        addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
        querySelector(sel) { return sel === '[data-fwwebex-fv-submit="fvKB"]' ? submitBtn : null; },
        querySelectorAll(sel) { return sel === '[data-fwwebex-fv-field]' ? [f1, f2] : []; },
        closest() { return null; }
    };
    const doc = { getElementById(id) { return id === 'fvKB' ? host : null; } };
    const win = { document: doc, FWWebEx: {} };

    vm.runInNewContext(fvCode, {
        window: win, globalThis: win, document: doc, setTimeout, clearTimeout,
        Promise, Date, Map, Object, Array, String, Number, Math, Error, JSON
    });

    assert.equal(win.FWWebEx.FormView.bind('fvKB'), true);
    assert.ok(fvSrc.includes('Gravando...'), 'Submit button should show Gravando... spinner while saving');

    let prevented = false;
    (listeners.keydown || []).forEach(fn => fn({ key: 'Enter', target: f1, preventDefault() { prevented = true; } }));
    assert.equal(prevented, true);
    assert.equal(f2Focused, 1);

    let savePrevented = false;
    (listeners.keydown || []).forEach(fn => fn({ key: 's', ctrlKey: true, target: f2, preventDefault() { savePrevented = true; } }));
    assert.equal(savePrevented, true);
    assert.equal(submitClicked, 1);
});

test('105) WebExReport exports native offline OOXML .xlsx, GFM Markdown (.md), and openQuickReport modal', async () => {
    const rptSrc = await readFile(resolve(__dirname, '../../../core/component/fw.webex.report.tlpp'), 'utf8');
    assert.ok(rptSrc.includes('public method ReportRuntimeJS() as character'));
    assert.ok(!rptSrc.includes('public static method'));
    assert.ok(rptSrc.includes('oBtnXlsx:SetContent("Excel")'));
    assert.ok(rptSrc.includes('oBtnMd:SetContent("Markdown")'));

    assert.ok(rptSrc.includes('method GetRequiredResources()'), 'GetRequiredResources should exist in fw.webex.report.tlpp');
    const rptCode = await readFile(resolve(__dirname, '../../../../resource/js/fw.webex.report.js'), 'utf8');

    const elements = new Map();
    const makeEl = (id) => {
        const el = {
            id: id || '',
            className: '',
            innerHTML: '',
            textContent: '',
            value: '',
            attrs: {},
            listeners: {},
            setAttribute(k, v) { this.attrs[k] = String(v); },
            getAttribute(k) { return this.attrs[k] || null; },
            addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); },
            appendChild(child) { if (child && child.id) elements.set(child.id, child); return child; },
            removeChild() {},
            click() {}
        };
        if (id) elements.set(id, el);
        return el;
    };
    const headEl = makeEl('__head__');
    const bodyEl = makeEl('__body__');
    const doc = {
        head: headEl,
        body: bodyEl,
        getElementById(id) { return elements.get(id) || null; },
        createElement(tag) { const el = makeEl(''); el.tagName = tag.toUpperCase(); return el; }
    };
    let modalShown = 0;
    const win = {
        document: doc,
        FWWebEx: {},
        bootstrap: { Modal: { getOrCreateInstance() { return { show() { modalShown++; } }; } } }
    };

    vm.runInNewContext(rptCode, {
        window: win, globalThis: win, document: doc,
        Uint8Array, Uint32Array, DataView, ArrayBuffer, TextEncoder,
        setTimeout, clearTimeout, Promise, Date, Map, Object, Array, String, Number, Math, Error, JSON
    });

    const Report = win.FWWebEx.Report;
    assert.equal(typeof Report.buildXlsxBytes, 'function');
    assert.equal(typeof Report.exportXlsx, 'function');
    assert.equal(typeof Report.buildMarkdown, 'function');
    assert.equal(typeof Report.exportMarkdown, 'function');
    assert.equal(typeof Report.openQuickReport, 'function');

    const cfg = {
        id: 'rpt105',
        title: 'Posicao de Clientes',
        subtitle: 'Filial 01',
        company: 'Empresa 99',
        branch: '01',
        reportCode: 'BRW_SA1',
        reportFileName: 'Clientes_SA1',
        sections: [{
            id: 's1',
            title: 'Clientes Ativos',
            columns: [
                { title: 'Codigo', align: 'left', type: 'C' },
                { title: 'Nome', align: 'left', type: 'C' },
                { title: 'Limite', align: 'right', type: 'N' }
            ],
            rows: [
                ['000001', 'Alpha | Matriz', '1.234,56'],
                ['000002', 'Beta Ltda', 500]
            ],
            totals: { '2': '1.734,56' }
        }]
    };

    elements.set('rpt105_host', makeEl('rpt105_host'));
    Report.mount(cfg);

    const xlsx = Report.buildXlsxBytes('rpt105');
    assert.ok(xlsx instanceof Uint8Array && xlsx.length > 500, 'XLSX buffer should be non-empty');
    assert.equal(xlsx[0], 0x50);
    assert.equal(xlsx[1], 0x4B);
    assert.equal(xlsx[2], 0x03);
    assert.equal(xlsx[3], 0x04);
    const xlsxText = Buffer.from(xlsx).toString('utf8');
    assert.ok(xlsxText.includes('[Content_Types].xml'));
    assert.ok(xlsxText.includes('xl/workbook.xml'));
    assert.ok(xlsxText.includes('xl/styles.xml'));
    assert.ok(xlsxText.includes('xl/worksheets/sheet1.xml'));
    assert.ok(xlsxText.includes('t="n"><v>1234.56</v></c>'), 'Formatted BR numeric value should export as real Excel number');
    assert.ok(xlsxText.includes('t="n"><v>500</v></c>'));
    assert.ok(xlsxText.includes('Alpha | Matriz'));

    const md = Report.buildMarkdown('rpt105');
    assert.ok(md.includes('# Posicao de Clientes'));
    assert.ok(md.includes('| Codigo | Nome | Limite |'));
    assert.ok(md.includes('| :--- | :--- | ---: |'));
    assert.ok(md.includes('| 000001 | Alpha \\| Matriz | 1.234,56 |'));
    assert.ok(md.includes('**1.734,56**'));

    const opened = Report.openQuickReport({ ...cfg, id: 'rpt105_q' });
    assert.equal(opened, true);
    assert.equal(modalShown, 1);
    const modal = elements.get('fwwebex_quick_report_modal');
    assert.ok(modal && modal.innerHTML.includes('rpt105_q_xlsx') && modal.innerHTML.includes('rpt105_q_md'));
});

test('106) WebExBrowse integrates native Relatorio toolbar button, __REPORT__ handler, and QuickReport runtime', async () => {
    const brwSrc = browseSource;
    assert.ok(brwSrc.includes('public method EnableReportPrint(lEnable as logical) as object'));
    assert.ok(brwSrc.includes('if (cActionID == "__REPORT__")'));
    assert.ok(brwSrc.includes('data-fwwebex-browse-report-btn'));
    assert.ok(brwSrc.includes('Relat&oacute;rio'));
    assert.ok(brwSrc.includes('::__ReportRuntimeJS()'));
    assert.ok(!brwSrc.includes('"Exportar PDF (Blob)"'), 'Browse Exportar dropdown keeps only Relatorio (Visualizar / PDF) so user can configure before exporting PDF');
    assert.ok(brwSrc.includes('P&aacute;gina atual'));
    assert.ok(!brwSrc.includes('Excel (.xlsx) - Todos'));
    assert.ok(!brwSrc.includes('SetExternalAssets(.T.)'), 'WebExBrowse must NEVER call SetExternalAssets(.T.) or WebExPage moves DataTables init async');
    assert.ok(brwSrc.includes('div.dt-button-collection .dropdown-item'));

    const sent = [];
    let openedCfg = null;
    const reportListeners = [];
    const reportBtn = {
        getAttribute(k) { return k === 'data-fwwebex-browse-report-btn' ? 'brwRpt' : null; },
        addEventListener(ev, fn) { if (ev === 'click') reportListeners.push(fn); }
    };
    const fakeDoc = {
        getElementById() { return null; },
        querySelector() { return null; },
        querySelectorAll(sel) {
            if (sel === '[data-fwwebex-browse-report-btn="brwRpt"]') return [reportBtn];
            return [];
        }
    };
    const listeners = new Set();
    const fakeRoot = {
        document: fakeDoc,
        FWWebEx: {
            TWebChannel: {
                onAdvplToJs(fn) { listeners.add(fn); return () => listeners.delete(fn); },
                send(type, raw) {
                    const payload = JSON.parse(raw);
                    sent.push({ type, payload });
                    setTimeout(() => {
                        const res = JSON.stringify({
                            id: payload.id, requestId: payload.requestId,
                            ok: true,
                            reportConfig: { id: 'brwRpt_qrep', title: 'Clientes', sections: [] }
                        });
                        listeners.forEach((fn) => fn('FWWEBEX_BROWSE_ACTION_RESULT', res));
                    }, 0);
                    return Promise.resolve(true);
                }
            },
            Report: {
                openQuickReport(cfg) { openedCfg = cfg; return true; }
            }
        }
    };

    vm.runInNewContext(runtimeCode, {
        window: fakeRoot, globalThis: fakeRoot, document: fakeDoc,
        setTimeout, clearTimeout, setInterval, clearInterval,
        Promise, Date, Map, Set, Object, Array, String, Number, Math, Error, JSON
    });

    const fakeTable = {
        search() { return 'ALPHA'; },
        order() { return [[2, 'desc']]; },
        ajax: { reload() {} },
        on() {}
    };
    fakeRoot.FWWebEx.Browse.bindEvents('brwRpt', fakeTable, null, null);
    assert.equal(reportListeners.length, 1);
    reportListeners[0]();
    await new Promise((r) => setTimeout(r, 25));

    assert.equal(sent.length, 1);
    assert.equal(sent[0].type, 'FWWEBEX_BROWSE_ACTION');
    assert.equal(sent[0].payload.actionId, '__REPORT__');
    assert.equal(sent[0].payload.search, 'ALPHA');
    assert.deepEqual(sent[0].payload.order, { column: 2, dir: 'desc' });
    assert.ok(openedCfg && openedCfg.id === 'brwRpt_qrep');

    // Regression guard: Exportar collection actions MUST use JSONObjectTools():ToJSFunctionToken(...)
    // so ToJSObjectString emits real JS functions (no SyntaxError on nested double quotes).
    const actionMatches = [...brwSrc.matchAll(/jBtn\w*\["action"\]\s*:=\s*(.+)/g)];
    assert.equal(actionMatches.length, 8);
    for (const m of actionMatches) {
        assert.match(m[1], /^JSONObjectTools\(\):ToJSFunctionToken\(/);
        const fnExpr = m[1]
            .replace(/^JSONObjectTools\(\):ToJSFunctionToken\("/, '')
            .replace(/"\)$/, '')
            .replace(/" \+ cBrowseID \+ "/g, 'WEBEXFORMBROWSE_0000000121');
        const compiled = new Function('return ({ action: ' + fnExpr + ' });')();
        assert.equal(typeof compiled.action, 'function');
    }
});

test('107) WebExReport decodes HTML entities for accents, supports orientation/font/size, clean print HTML, and PDF Blob', async () => {
    const runtimeCode = await readFile(resolve(__dirname, '../../../../resource/js/fw.webex.report.js'), 'utf8');

    const nodes = new Map();
    const makeEl = (tag) => {
        const el = {
            tagName: String(tag || 'DIV').toUpperCase(),
            id: '', className: '', innerHTML: '', textContent: '', value: '',
            style: { setProperty(k, v) { this[k] = v; } },
            attrs: {},
            children: [],
            setAttribute(k, v) { this.attrs[k] = v; },
            addEventListener() {},
            appendChild(c) { this.children.push(c); if (c && c.id) nodes.set(c.id, c); return c; },
            removeChild() {}
        };
        return el;
    };
    const head = makeEl('HEAD');
    const body = makeEl('BODY');
    const host = makeEl('DIV');
    host.id = 'rpt107_host';
    nodes.set(host.id, host);
    const fakeDoc = {
        head, body, title: 'Test',
        getElementById(id) { return nodes.get(id) || null; },
        createElement(tag) { return makeEl(tag); }
    };
    const ctx = {
        window: {}, globalThis: {}, document: fakeDoc,
        setTimeout, clearTimeout, Promise, Date, Map, Set, Object, Array, String, Number, Math, Error, JSON, Uint8Array, DataView, ArrayBuffer
    };
    ctx.addEventListener = () => {};
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.runInNewContext(runtimeCode, ctx);

    const rpt = ctx.FWWebEx.Report;
    assert.equal(rpt.decodeEntities('N&uacute;mero / Prc Unit&aacute;rio / Armaz&eacute;m / C&oacute;d. Fiscal / Se&ccedil;&atilde;o'), 'Número / Prc Unitário / Armazém / Cód. Fiscal / Seção');

    const cfg = {
        id: 'rpt107',
        title: 'Relat&oacute;rio do Browse',
        company: 'Empresa 99',
        branch: '01',
        reportCode: 'BRW01',
        user: 'naldo',
        orientation: 'PORTRAIT',
        fontFamily: 'courier',
        fontSize: '12pt',
        sections: [{
            id: 's1',
            title: 'Itens do Pedido',
            columns: [{ title: 'N&uacute;mero', align: 'left' }, { title: 'Prc Unit&aacute;rio', align: 'right', type: 'N' }],
            rows: [['000001', '20,00']]
        }]
    };
    rpt.mount(cfg);
    assert.ok(host.innerHTML.includes('Número'), 'HTML should show decoded accent, not literal &uacute;');
    assert.ok(!host.innerHTML.includes('&amp;uacute;'), 'HTML must not double-escape entities');
    assert.ok(host.innerHTML.includes('Retrato'), 'Portrait orientation should render as Retrato');
    assert.ok(host.style.fontFamily.includes('Courier'));
    assert.equal(host.style.fontSize, '12pt');

    const md = rpt.buildMarkdown('rpt107');
    assert.ok(md.includes('Relatório do Browse') && md.includes('Prc Unitário') && !md.includes('&aacute;'));

    const printHtml = rpt.buildPrintDocumentHtml(cfg, host.innerHTML);
    assert.ok(printHtml.includes('@page{size:A4 portrait;'));
    assert.ok(printHtml.includes('background:#ffffff !important;color:#111111 !important;'));
    assert.ok(printHtml.includes('Courier') && printHtml.includes('12pt'));

    assert.equal(rpt.openQuickReport({ ...cfg, id: 'rpt107_q' }), true);
    const modal = nodes.get('fwwebex_quick_report_modal');
    assert.ok(modal.innerHTML.includes('rpt107_q_pdf'), 'QuickReport modal must expose Exportar PDF (Blob) button');
    assert.ok(modal.innerHTML.includes('rpt107_q_orient') && modal.innerHTML.includes('rpt107_q_font') && modal.innerHTML.includes('rpt107_q_fsize'));
});

test('108) WebExReport exportPdfVector handles 585 rows via jsPDF without html2canvas, animates progress, widens zoom, and fixes dt-button-collection double border', async () => {
    const dtSrc = await readFile(resolve(__dirname, '../../fw.webex.features/features/fw.webex.feature.datatable.tlpp'), 'utf8');
    assert.ok(dtSrc.includes('div.dt-button-collection {') && dtSrc.includes('background: transparent !important;'), 'datatable.tlpp must reset outer div.dt-button-collection box');
    assert.ok(browseSource.includes('div.dt-button-collection {') && browseSource.includes('background: transparent !important;'), 'browse.tlpp must reset outer div.dt-button-collection box');
    assert.ok(!browseSource.includes('&#9656;'), 'browse.tlpp must not duplicate caret arrow in Pagina atual');
    assert.ok(browseSource.includes('fwwebex_browse_report_busy') && browseSource.includes('setReportBusy(true'), 'browse.tlpp must animate loading overlay during report fetch');
    assert.ok(browseSource.includes('FWSFAllUsers({cUserID},aFields)'), 'browse.tlpp must resolve current user name via FWSFAllUsers');

    const runtimeCode = await readFile(resolve(__dirname, '../../../../resource/js/fw.webex.report.js'), 'utf8');

    const nodes = new Map();
    const makeEl = (tag) => {
        const el = {
            tagName: String(tag || 'DIV').toUpperCase(),
            id: '', className: '', innerHTML: '', textContent: '', value: '',
            disabled: false, dataset: {},
            style: { setProperty(k, v) { this[k] = v; } },
            attrs: {}, children: [],
            setAttribute(k, v) { this.attrs[k] = v; },
            addEventListener() {},
            click() {},
            appendChild(c) { this.children.push(c); if (c && c.id) nodes.set(c.id, c); return c; },
            removeChild() {}
        };
        return el;
    };
    const head = makeEl('HEAD');
    const body = makeEl('BODY');
    const host = makeEl('DIV');
    host.id = 'rpt108_host';
    nodes.set(host.id, host);
    const fb = makeEl('DIV');
    fb.id = 'rpt108_feedback';
    nodes.set(fb.id, fb);
    const pdfBtn = makeEl('BUTTON');
    pdfBtn.id = 'rpt108_pdf';
    pdfBtn.innerHTML = 'Exportar PDF';
    nodes.set(pdfBtn.id, pdfBtn);

    const fakeDoc = {
        head, body, title: 'Test',
        getElementById(id) { return nodes.get(id) || null; },
        createElement(tag) { return makeEl(tag); }
    };
    let html2canvasCalls = 0;
    let jsPdfPages = 1;
    let jsPdfTextCalls = 0;
    const ctx = {
        window: {}, globalThis: {}, document: fakeDoc, Blob,
        URL: { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} },
        setTimeout, clearTimeout, Promise, Date, Map, Set, Object, Array, String, Number, Math, Error, JSON, Uint8Array, DataView, ArrayBuffer
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    ctx.html2canvas = async () => { html2canvasCalls++; throw new Error('must not be called for tabular 585-row report'); };
    ctx.jspdf = {
        jsPDF: class FakeJsPDF {
            constructor(){ this._pages = 1; }
            setFont(){}
            setFontSize(){}
            setTextColor(){}
            setFillColor(){}
            setDrawColor(){}
            setLineWidth(){}
            rect(){}
            line(){}
            text(){ jsPdfTextCalls++; }
            addPage(){ this._pages++; jsPdfPages = this._pages; }
            getNumberOfPages(){ return this._pages; }
            setPage(){}
            output(kind){ return kind === 'blob' ? new Blob(['%PDF-1.4']) : ''; }
        }
    };
    vm.runInNewContext(runtimeCode, ctx);

    const rpt = ctx.FWWebEx.Report;
    const rows = Array.from({ length: 585 }, (_, i) => ['01', 'WMS' + String(i + 1).padStart(3, '0'), 'N', '000001', '01', '001', '1.000,00']);
    const cfg = {
        id: 'rpt108',
        title: 'Pedidos de Venda',
        company: 'Empresa 99',
        branch: '01',
        reportCode: 'BRW108',
        user: 'naldo',
        orientation: 'LANDSCAPE',
        fontFamily: 'system',
        fontSize: '10pt',
        sections: [{
            id: 's1',
            title: 'Pedidos',
            columns: [
                { title: 'Filial', align: 'left' },
                { title: 'N&uacute;mero', align: 'left' },
                { title: 'Tipo', align: 'left' },
                { title: 'Cliente', align: 'left' },
                { title: 'Loja', align: 'left' },
                { title: 'Cond. Pagto', align: 'left' },
                { title: 'Total', align: 'right' }
            ],
            rows
        }]
    };
    rpt.mount(cfg);
    assert.equal(rpt.shouldUseVectorPdf(cfg), true, '585-row tabular report must use vector PDF');
    assert.equal(rpt.shouldUseVectorPdf({ ...cfg, logoUrl: 'x.png', sections: [{ id: 's1', title: 'Short', columns: [{ title: 'A' }], rows: [['1']] }] }), false, 'short visual report with logo should keep html2canvas');

    const t0 = Date.now();
    const blob = await rpt.exportPdf('rpt108');
    const elapsedMs = Date.now() - t0;
    assert.ok(blob, 'exportPdf must return a Blob');
    assert.equal(html2canvasCalls, 0, 'html2canvas must NOT be invoked for 585-row vector PDF');
    assert.ok(jsPdfPages > 5, '585 rows must paginate cleanly across multiple pages');
    assert.ok(jsPdfTextCalls > 4000, 'vector PDF must draw cell texts natively');
    assert.ok(elapsedMs < 2000, 'vector PDF generation for 585 rows must be fast');
    assert.equal(pdfBtn.disabled, false, 'PDF button must be re-enabled after export');
    assert.equal(pdfBtn.innerHTML, 'Exportar PDF', 'PDF button label must be restored after export');

    assert.equal(rpt.openQuickReport({ ...cfg, id: 'rpt108_q' }), true);
    const modal = nodes.get('fwwebex_quick_report_modal');
    assert.ok(modal.innerHTML.includes('id="rpt108_q_zoom" class="form-select form-select-sm" style="width:94px;"'), 'QuickReport zoom select must be 94px wide so 100% is not clipped');
    assert.ok(modal.className.includes('fwwebex-modal'), 'QuickReport modal must use fwwebex-modal class');
    assert.equal(modal.attrs['data-fwwebex-draggable'], 'true', 'QuickReport modal must be draggable');
    assert.equal(modal.attrs['data-fwwebex-expandable'], 'true', 'QuickReport modal must be expandable');
    assert.ok(modal.innerHTML.includes('data-fwwebex-modal-expand="true"'), 'QuickReport modal must include expand button');
});

test('109) WebExGroupGrid builds multilevel group tree, computes SUM/AVG subtotals, filters rows, and exports CSV/Markdown', async () => {
    const ggSrc = await readFile(resolve(__dirname, '../../../core/component/fw.webex.group.grid.tlpp'), 'utf8');
    const runtimeCode = await fsReadFile(resolve(resRootDir, 'js/fw.webex.group.grid.js'), 'utf8');

    const nodes = new Map();
    const makeEl = (tag) => ({
        tagName: String(tag || 'DIV').toUpperCase(),
        id: '', className: '', innerHTML: '', textContent: '', value: '', disabled: false,
        style: {}, attrs: {}, children: [],
        setAttribute(k, v) { this.attrs[k] = v; },
        addEventListener() {},
        appendChild(c) { this.children.push(c); if (c && c.id) nodes.set(c.id, c); return c; },
        removeChild() {}
    });
    const host = makeEl('DIV'); host.id = 'gg109_host'; nodes.set(host.id, host);
    const chips = makeEl('DIV'); chips.id = 'gg109_chips'; nodes.set(chips.id, chips);
    const addSel = makeEl('SELECT'); addSel.id = 'gg109_add_grp'; nodes.set(addSel.id, addSel);
    const fakeDoc = {
        head: makeEl('HEAD'), body: makeEl('BODY'),
        getElementById(id) { return nodes.get(id) || null; },
        createElement(tag) { return makeEl(tag); }
    };
    const ctx = {
        window: {}, globalThis: {}, document: fakeDoc,
        setTimeout, clearTimeout, Promise, Date, Map, Set, Object, Array, String, Number, Math, Error, JSON
    };
    ctx.window = ctx; ctx.globalThis = ctx;
    vm.runInNewContext(runtimeCode, ctx);

    const gg = ctx.FWWebEx.GroupGrid;
    const cfg = {
        id: 'gg109',
        title: 'Ficha Financeira',
        expandedDepth: 2,
        columns: [
            { field: 'RA_NOME', label: 'Funcion&aacute;rio', type: 'C', align: 'left' },
            { field: 'PROVENTO', label: 'Proventos', type: 'N', align: 'right', mask: 'R$', agg: 'SUM' },
            { field: 'DESCONTO', label: 'Descontos', type: 'N', align: 'right', mask: 'R$', agg: 'SUM' }
        ],
        groupLevels: ['CTT_DESC01', 'RJ_DESC'],
        groupOptions: [
            { field: 'CTT_DESC01', label: 'Centro de Custo' },
            { field: 'RJ_DESC', label: 'Fun&ccedil;&atilde;o' },
            { field: 'RA_NOME', label: 'Funcion&aacute;rio' }
        ],
        rowActions: [{ id: 'AUDITAR', label: 'Auditar', variant: 'outline-info' }],
        data: [
            { CTT_DESC01: 'Engenharia', RJ_DESC: 'Arquiteto', RA_NOME: 'Ana Paula', PROVENTO: 10000, DESCONTO: 1500 },
            { CTT_DESC01: 'Engenharia', RJ_DESC: 'Analista', RA_NOME: 'Carlos Silva', PROVENTO: 8000, DESCONTO: 1000 },
            { CTT_DESC01: 'Fiscal', RJ_DESC: 'Analista', RA_NOME: 'Fernanda Lima', PROVENTO: 7500, DESCONTO: 900 }
        ]
    };
    gg.mount(cfg);
    assert.ok(host.innerHTML.includes('Engenharia') && host.innerHTML.includes('Fiscal'), 'Group level 0 rows must render');
    assert.ok(host.innerHTML.includes('Total Geral (3)'), 'Grand total row must render with count');
    assert.ok(host.innerHTML.includes('25.500,00'), 'Grand total SUM of Proventos must be 25.500,00');
    assert.ok(chips.innerHTML.includes('Centro de Custo') && chips.innerHTML.includes('Função'), 'Group chips must render decoded accents');

    const csv = gg.buildCsv('gg109');
    assert.ok(csv.startsWith('﻿') && csv.includes('Ana Paula') && csv.includes('10.000,00'));
    const md = gg.buildMarkdown('gg109');
    assert.ok(md.includes('# Ficha Financeira') && md.includes('| Funcionário | Proventos | Descontos |'));
});

test('110) WebExGroupGrid sendAction uses FWWebEx.TWebChannel and Examples 072 (SRA/SRD/SRV/CTT/SRJ) & 073 (SC5/SC6/SA1/SB1/SE4) are registered', async () => {
    const ggSrc = await readFile(resolve(__dirname, '../../../core/component/fw.webex.group.grid.tlpp'), 'utf8');
    const ex072 = await readFile(resolve(__dirname, '../../../tests/fw.webex.examples/072/fw.webex.example.072.tlpp'), 'utf8');
    const ex073 = await readFile(resolve(__dirname, '../../../tests/fw.webex.examples/073/fw.webex.example.073.tlpp'), 'utf8');
    const ex000 = await readFile(resolve(__dirname, '../../../tests/fw.webex.examples/000/fw.webex.example.000.tlpp'), 'utf8');
    const dispSrc = await readFile(resolve(__dirname, '../fw.webex.totvs.feature.dispatcher.tlpp'), 'utf8');

    assert.ok(dispSrc.includes('FWWEBEX_GROUPGRID_EVT_ACTION') && dispSrc.includes('HandleGroupGridRequest'));
    assert.ok(ex000.includes('072') && ex000.includes('073'), 'Examples 072 and 073 must be registered in Example 000');
    assert.ok(ex072.includes('RetSQLName("SRD")') && ex072.includes('RetSQLName("SRA")') && ex072.includes('RetSQLName("SRV")') && ex072.includes('RetSQLName("CTT")') && ex072.includes('RetSQLName("SRJ")'));
    assert.ok(ex073.includes('RetSQLName("SC5")') && ex073.includes('RetSQLName("SC6")') && ex073.includes('RetSQLName("SA1")') && ex073.includes('RetSQLName("SB1")') && ex073.includes('RetSQLName("SE4")'));

    const ggJs = await readResource('js/fw.webex.group.grid.js');
    const listeners = new Set();
    const sent = [];
    const ctx = {
        window: {}, globalThis: {}, document: { getElementById: () => null },
        setTimeout, clearTimeout, Promise, Date, Map, Set, Object, Array, String, Number, Math, Error, JSON,
        FWWebEx: {
            TWebChannel: {
                onAdvplToJs(fn) { listeners.add(fn); return () => listeners.delete(fn); },
                send(evt, raw) {
                    sent.push({ evt, payload: JSON.parse(raw) });
                    const req = JSON.parse(raw);
                    listeners.forEach((fn) => fn('FWWEBEX_GROUPGRID_ACTION_RESULT', JSON.stringify({ id: req.id, ok: true, message: 'Auditado' })));
                }
            }
        }
    };
    ctx.window = ctx; ctx.globalThis = ctx;
    vm.runInNewContext(ggJs, ctx);
    const res = await ctx.FWWebEx.GroupGrid.sendAction('gg_folha_072', 'AUDITAR', { row: { RA_MAT: '000101' } });
    assert.equal(res.ok, true);
    assert.equal(sent[0].evt, 'FWWEBEX_GROUPGRID_ACTION');
    assert.equal(sent[0].payload.targetId, 'gg_folha_072');
    assert.equal(listeners.size, 0, 'TWebChannel listener must be cleaned up after response');
});

test('111) WebExGroupGrid v7 respects theme tokens, integrates WebExReport (.xlsx/.pdf/.csv/.md), supports full regrouping (drag/reorder/presets) and Example 074 Turnover + 072 ParamBox', async () => {
    const ggSrc = await readFile(resolve(__dirname, '../../../core/component/fw.webex.group.grid.tlpp'), 'utf8');
    const ex072 = await readFile(resolve(__dirname, '../../../tests/fw.webex.examples/072/fw.webex.example.072.tlpp'), 'utf8');
    const ex073 = await readFile(resolve(__dirname, '../../../tests/fw.webex.examples/073/fw.webex.example.073.tlpp'), 'utf8');
    const ex074 = await readFile(resolve(__dirname, '../../../tests/fw.webex.examples/074/fw.webex.example.074.tlpp'), 'utf8');
    const ex000 = await readFile(resolve(__dirname, '../../../tests/fw.webex.examples/000/fw.webex.example.000.tlpp'), 'utf8');

    // 1. Theme tokens (Light / Dark / SUNSET)
    assert.ok(ggSrc.includes('--fwwebex-gg-accent: var(--totvs-red, var(--bs-primary'), 'GroupGrid CSS must respect --totvs-red and --bs-primary');
    assert.ok(ggSrc.includes('[data-bs-theme="dark"] .fwwebex-groupgrid'), 'GroupGrid CSS must have dedicated dark theme override');
    assert.ok(ggSrc.includes('[data-bs-theme="dark"] #fwwebex_gg_detail_modal .modal-title'), 'Detail modal title must have explicit dark/light contrast');

    // 2. WebExReport integration (.xlsx, .pdf, .csv, .md, Preview)
    assert.ok(ggSrc.includes('__AttachReportAssets') && ggSrc.includes('ReportRuntimeJS') && ggSrc.includes('FWSFAllUsers'), 'GroupGrid must attach WebExReport assets and resolve user via FWSFAllUsers');
    assert.ok(ggSrc.includes('_xlsx') && ggSrc.includes('_pdf') && ggSrc.includes('_qrep'), 'GroupGrid dropdown must expose Preview, PDF and Excel (.xlsx)');

    // 3. Period selector on 072 and Turnover Example 074 registered in 000
    assert.ok(ex072.includes('ParamBox') && ex072.includes('RD_PERIODO') && ex072.includes('AddGroupPreset'), 'Example 072 must have ParamBox period selector and regroup presets');
    assert.ok(ex073.includes('AddGroupPreset'), 'Example 073 must define regroup presets');
    assert.ok(ex074.includes('ParamBox') && ex074.includes('RetSQLName("SRA")') && ex074.includes('Saudavel (< 2%)') && ex074.includes('Critico (> 5%)'), 'Example 074 must compute Turnover from SRA/CTT/SRJ with ParamBox');
    assert.ok(ex000.includes('072|073|074'), 'Example 074 must be registered in Example 000');

    // 4. Runtime regrouping + exportDirect delegation
    const ggJs = await readResource('js/fw.webex.group.grid.js');
    const makeEl = () => ({ innerHTML: '', value: '', disabled: false, addEventListener() {}, querySelectorAll: () => [] });
    const host = makeEl(), chips = makeEl(), addSel = makeEl(), prsMenu = makeEl();
    const els = { gg111_host: host, gg111_chips: chips, gg111_add_grp: addSel, gg111_presets_menu: prsMenu };
    const reportCalls = [];
    const ctx = {
        window: {}, globalThis: {},
        document: { getElementById: (id) => els[id] || null },
        setTimeout, clearTimeout, Promise, Date, Map, Set, Object, Array, String, Number, Math, Error, JSON,
        FWWebEx: {
            Report: {
                exportDirect(cfg, mode) { reportCalls.push({ cfg, mode }); return true; }
            }
        }
    };
    ctx.window = ctx; ctx.globalThis = ctx;
    vm.runInNewContext(ggJs, ctx);
    const gg = ctx.FWWebEx.GroupGrid;
    gg.mount({
        id: 'gg111',
        title: 'Turnover Anal&iacute;tico',
        company: 'Empresa 99',
        branch: '01',
        user: 'Marinaldo',
        expandedDepth: 1,
        columns: [
            { field: 'RJ_DESC', label: 'Fun&ccedil;&atilde;o', type: 'C', align: 'left' },
            { field: 'ATIVOS', label: 'Ativos', type: 'N', align: 'right', mask: 'INT', agg: 'SUM' },
            { field: 'TURNOVER', label: 'Turnover %', type: 'N', align: 'right', mask: '%', agg: 'AVG' }
        ],
        groupLevels: ['COMPETENCIA', 'CTT_DESC01'],
        groupOptions: [
            { field: 'COMPETENCIA', label: 'Compet&ecirc;ncia' },
            { field: 'CTT_DESC01', label: 'Centro de Custo' },
            { field: 'RJ_DESC', label: 'Fun&ccedil;&atilde;o' }
        ],
        groupPresets: [
            { label: 'Por Centro de Custo', levels: ['CTT_DESC01', 'COMPETENCIA'] }
        ],
        data: [
            { COMPETENCIA: '01/2026', CTT_DESC01: 'Engenharia', RJ_DESC: 'Dev TL++', ATIVOS: 40, TURNOVER: 2.5 },
            { COMPETENCIA: '01/2026', CTT_DESC01: 'Fiscal', RJ_DESC: 'Analista', ATIVOS: 20, TURNOVER: 1.0 }
        ]
    });

    assert.ok(chips.innerHTML.includes('draggable="true"'), 'Group chips must be draggable for regrouping');
    assert.ok(prsMenu.innerHTML.includes('Por Centro de Custo'), 'Presets menu must render configured presets');

    // Test reorderLevel and promoteGroupField
    gg.reorderLevel('gg111', 1, 0);
    assert.ok(chips.innerHTML.includes('1. Centro de Custo'), 'reorderLevel must move Centro de Custo to level 1');
    gg.promoteGroupField('gg111', 'RJ_DESC');
    assert.ok(chips.innerHTML.includes('1. Função'), 'promoteGroupField must promote column to level 1');

    // Test exportGrid delegation to FWWebEx.Report.exportDirect
    gg.exportGrid('gg111', 'xlsx');
    gg.exportGrid('gg111', 'pdf');
    assert.equal(reportCalls.length, 2);
    assert.equal(reportCalls[0].mode, 'xlsx');
    assert.equal(reportCalls[1].mode, 'pdf');
    assert.equal(reportCalls[0].cfg.user, 'Marinaldo');
    assert.ok(reportCalls[0].cfg.sections[0].rows.length >= 3, 'Exported rows must include grouped rows and Grand Total');
});

test('112) WebExGroupGrid v8 Enterprise: sort by subtotal, group/bulk actions, cascading selection, column chooser, dynamic agg, quick filters, summary-only, localStorage persistence and pagination', async () => {
    const ggSrc = await readFile(resolve(__dirname, '../../../core/component/fw.webex.group.grid.tlpp'), 'utf8');
    const ggJs = await readResource('js/fw.webex.group.grid.js');
    const makeEl = () => ({ innerHTML: '', className: '', value: '', disabled: false, addEventListener() {}, querySelectorAll: () => [] });
    const els = {};
    ['host','chips','add_grp','presets_menu','cols_menu','qfilters','bulkbar','lvl_bar','pager','summary_btn'].forEach((k) => { els['gg112_' + k] = makeEl(); });
    const store = {};
    const ctx = {
        window: {}, globalThis: {},
        document: { getElementById: (id) => els[id] || null },
        localStorage: {
            getItem: (k) => (k in store ? store[k] : null),
            setItem: (k, v) => { store[k] = String(v); },
            removeItem: (k) => { delete store[k]; }
        },
        setTimeout, clearTimeout, Promise, Date, Map, Set, Object, Array, String, Number, Math, Error, JSON,
        FWWebEx: {}
    };
    ctx.window = ctx; ctx.globalThis = ctx;
    vm.runInNewContext(ggJs, ctx);
    const gg = ctx.FWWebEx.GroupGrid;

    const badgeMap = { 'Saudavel (< 2%)': 'text-bg-success', 'Critico (> 5%)': 'text-bg-danger' };
    gg.mount({
        id: 'gg112',
        title: 'Enterprise Grid',
        selection: true,
        persistState: true,
        pageSize: 2,
        expandedDepth: 2,
        columns: [
            { field: 'NOME', label: 'Nome', type: 'C', align: 'left' },
            { field: 'STATUS', label: 'Status', type: 'C', align: 'center', badgeMap },
            { field: 'VALOR', label: 'Valor', type: 'N', align: 'right', mask: 'R$', agg: 'SUM' }
        ],
        groupLevels: ['DEPTO'],
        groupOptions: [{ field: 'DEPTO', label: 'Depto' }, { field: 'STATUS', label: 'Status' }],
        groupActions: [{ id: 'AUD_GRP', label: 'Auditar Grupo', variant: 'outline-secondary' }],
        bulkActions: [{ id: 'BULK_OK', label: 'Aprovar Lote', variant: 'primary' }],
        data: [
            { DEPTO: 'Alpha', NOME: 'Item 1', STATUS: 'Saudavel (< 2%)', VALOR: 100 },
            { DEPTO: 'Beta',  NOME: 'Item 2', STATUS: 'Critico (> 5%)',  VALOR: 500 },
            { DEPTO: 'Gamma', NOME: 'Item 3', STATUS: 'Critico (> 5%)',  VALOR: 300 }
        ]
    });

    // 1. Pagination (pageSize=2 on 3 root groups) & Global Grand Total (900,00)
    assert.ok(els.gg112_pager.innerHTML.includes('Pág. 1 / 2'), 'Pagination must split 3 root groups into 2 pages');
    assert.ok(els.gg112_host.innerHTML.includes('900,00'), 'Grand total must always reflect all 3 filtered records');
    gg.setPage('gg112', 2);
    assert.ok(els.gg112_host.innerHTML.includes('Gamma'), 'Page 2 must show Gamma group');
    gg.setPageSize('gg112', 0);

    // 2. Sort by subtotal descending (Beta=500 -> Gamma=300 -> Alpha=100)
    gg.toggleSort('gg112', 'VALOR'); // asc
    gg.toggleSort('gg112', 'VALOR'); // desc
    const idxBeta = els.gg112_host.innerHTML.indexOf('Beta');
    const idxGamma = els.gg112_host.innerHTML.indexOf('Gamma');
    const idxAlpha = els.gg112_host.innerHTML.indexOf('Alpha');
    assert.ok(idxBeta < idxGamma && idxGamma < idxAlpha, 'Sort desc by subtotal must order Beta > Gamma > Alpha');

    // 3. Group actions rendered
    assert.ok(els.gg112_host.innerHTML.includes('data-gg-grp-act="AUD_GRP"'), 'Group actions button must render on group rows');

    // 4. Cascading selection + bulk bar
    gg.toggleSelectGroup('gg112', '0:Beta');
    assert.equal(gg.getSelectedRows('gg112').length, 1);
    assert.ok(els.gg112_bulkbar.innerHTML.includes('1 registro(s) selecionado(s)') && els.gg112_bulkbar.innerHTML.includes('Aprovar Lote'));
    gg.toggleSelectAll('gg112');
    assert.equal(gg.getSelectedRows('gg112').length, 3);

    // 5. Column chooser (hide STATUS) reflected in table & CSV export
    gg.toggleColumnVisibility('gg112', 'STATUS');
    assert.ok(!gg.buildCsv('gg112').includes('"Status"'), 'Hidden column must be omitted from CSV export');

    // 6. Dynamic aggregator cycle (SUM -> AVG -> MIN -> MAX -> COUNT)
    gg.setColumnAgg('gg112', 'VALOR', 'MAX');
    assert.ok(els.gg112_host.innerHTML.includes('500,00'), 'Grand total with MAX agg must show 500,00');

    // 7. Quick filter by badge
    assert.ok(els.gg112_qfilters.innerHTML.includes('Critico (&gt; 5%)'), 'Quick filter chips must render badge values');
    gg.setColumnFilter('gg112', 'STATUS', 'Critico (> 5%)');
    assert.ok(els.gg112_host.innerHTML.includes('Total Geral (2)'), 'Quick filter must narrow to 2 Critico rows');
    gg.setColumnFilter('gg112', 'STATUS', '');

    // 8. Summary-only mode hides leaf rows
    gg.setSummaryOnly('gg112', true);
    assert.ok(!els.gg112_host.innerHTML.includes('fwwebex-gg-leaf-row'), 'Summary-only mode must hide leaf rows');

    // 9. Persistence saved to localStorage and cleared by resetLayout
    assert.ok(store['fwwebex_gg_state_gg112'] && store['fwwebex_gg_state_gg112'].includes('"summaryOnly":true'), 'Layout state must persist to localStorage');
    gg.resetLayout('gg112');
    assert.equal(store['fwwebex_gg_state_gg112'], undefined, 'resetLayout must clear persisted state');
    // 10. Duplicate mount() must be idempotent (prevents double-bound checkbox/toggle listeners)
    assert.ok(ggSrc.includes('.fwwebex-groupgrid .card-header h6'), 'Card header h6 must respect theme foreground color');
    let bindCount = 0;
    const h2 = { innerHTML: '', addEventListener() { bindCount++; }, querySelectorAll: () => [] };
    els.gg112_dup_host = h2;
    gg.mount({ id: 'gg112_dup', title: 'Dup', columns: [{ field: 'A', label: 'A', type: 'C' }], data: [] });
    const firstMountBinds = bindCount;
    assert.ok(firstMountBinds >= 1, 'First mount() must bind host listeners');
    gg.mount({ id: 'gg112_dup', title: 'Dup', columns: [{ field: 'A', label: 'A', type: 'C' }], data: [] });
    assert.equal(bindCount, firstMountBinds, 'Second mount() on same host must not re-bind listeners');
});

test('113) Numeric cell edit preserves decimals for 1,50 / 1,5 / 1.5 / 1.234,56 without stripping JSON decimal point', async () => {
    const ex071 = await readFile(resolve(__dirname, '../../../tests/fw.webex.examples/071/fw.webex.example.071.tlpp'), 'utf8');
    const brwFlt = await readFile(resolve(__dirname, '../fw.webex.totvs.feature.browse.filter.tlpp'), 'utf8');
    const brwSrc = await readFile(resolve(__dirname, '../fw.webex.totvs.feature.browse.tlpp'), 'utf8');

    assert.ok(ex071.includes('B71ToNum(xVal)') && ex071.includes('if (ValType(xVal) == "N")'), 'Example 071 must preserve numeric xVal without stripping decimal dot');
    assert.ok(!ex071.includes('Val(StrTran(StrTran(cVal,".",""),",","."))'), 'Example 071 must not blindly strip dots from JSON numeric strings');
    assert.ok(brwFlt.includes('At(",",cRowVal) > 0'), 'WebExBrowseFilter must only strip thousand dots when comma decimal separator is present');
    assert.ok(brwSrc.includes("_ns.indexOf(',') > -1"), 'WebExBrowse JS fallback must preserve dot decimals when no comma is present');
});

test('114) FormView.Picture runtime formats and unformats PT-BR decimals (1,50 / 1,5 / 0,05 / 1.234,56 / 1.5) and masks (@!, CPF, CNPJ) accurately', () => {
    const windowObj = { FWWebEx: {} };
    vm.runInNewContext(formViewRuntimeCode, {
        window: windowObj, globalThis: windowObj, document: undefined, setTimeout, clearTimeout,
        Promise, Date, Object, Array, String, Number, Error, JSON, Intl
    });
    const fv = windowObj.FWWebEx.FormView;

    // Numeric PT-BR & JSON round-trips (regression guard against 1,5 -> 15)
    assert.equal(fv.unformatByPicture('1,50', 'N', '@E 999,999.99'), 1.5);
    assert.equal(fv.unformatByPicture('1,5', 'N', '@E 999,999.99'), 1.5);
    assert.equal(fv.unformatByPicture('0,05', 'N', '@E 999,999.99'), 0.05);
    assert.equal(fv.unformatByPicture('1.234,56', 'N', '@E 999,999.99'), 1234.56);
    assert.equal(fv.unformatByPicture(1.5, 'N', '@E 999,999.99'), 1.5);

    assert.equal(fv.formatByPicture(1.5, 'N', '@E 999,999.99'), '1,50');
    assert.equal(fv.formatByPicture(0.05, 'N', '@E 999,999.99'), '0,05');
    assert.equal(fv.formatByPicture(1234.56, 'N', '@E 999,999.99'), '1.234,56');

    // Text & @R pictures
    assert.equal(fv.formatByPicture('abc123', 'C', '@!'), 'ABC123');
    assert.equal(fv.formatByPicture('12345678901', 'C', '@R 999.999.999-99'), '123.456.789-01');
    assert.equal(fv.formatByPicture('12345678000199', 'C', '@R 99.999.999/9999-99'), '12.345.678/0001-99');
});

test("115) WebExBrowse gear preferences menu defaults to compact, updates density/striped/bordered/wrap and resets cleanly", async () => {
    const brwTlpp = await fsReadFile(resolve(__dirname, "../fw.webex.totvs.feature.browse.tlpp"), "utf8");
    assert.ok(brwTlpp.includes('::cDensity       := "compact"'), "WebExBrowse must default cDensity to compact");
    assert.ok(brwTlpp.includes("method SetDensity(cDensity) class WebExBrowse"), "SetDensity method must exist");
    assert.ok(brwTlpp.includes('data-fwwebex-browse-prefs-toggle'), "Header must render discreet gear preferences toggle");
    assert.ok(brwTlpp.includes('<svg xmlns="http://www.w3.org/2000/svg"'), "Preferences toggle must use inline SVG gear icon");
    const fbTlpp = await fsReadFile(resolve(__dirname, "../fw.webex.totvs.feature.form.browse.tlpp"), "utf8");
    assert.ok(fbTlpp.includes('__BuildPrefsDropdown(cBrowseID)'), "WebExFormBrowse must also render preferences gear dropdown");

    const classes = new Set(["fwwebex-browse", "fwwebex-density-compact"]);
    const attrs = { "data-fwwebex-browse-density": "compact" };
    const storage = new Map();
    const hostEl = {
        classList: {
            add: (c) => classes.add(c),
            remove: (c) => classes.delete(c),
            toggle: (c, force) => { if (force === undefined) { if (classes.has(c)) classes.delete(c); else classes.add(c); } else if (force) classes.add(c); else classes.delete(c); },
            contains: (c) => classes.has(c)
        },
        getAttribute: (k) => attrs[k] || null,
        setAttribute: (k, v) => { attrs[k] = v; }
    };
    const fakeWin = {
        FWWebEx: {},
        localStorage: {
            getItem: (k) => storage.has(k) ? storage.get(k) : null,
            setItem: (k, v) => storage.set(k, v),
            removeItem: (k) => storage.delete(k)
        },
        document: {
            getElementById: (id) => (id === "brw_dens" ? hostEl : null),
            querySelectorAll: () => []
        }
    };
    const brwJs = await readResource("js/fw.webex.browse.js");
    vm.runInNewContext(brwJs, { window: fakeWin, globalThis: fakeWin, document: fakeWin.document, Map, Set, Object, Array, String, Number, JSON, Date, Promise, setTimeout, clearTimeout });

    const p1 = fakeWin.FWWebEx.Browse.applyTablePrefs("brw_dens", { density: "comfortable", bordered: true, striped: false, wrap: true }, true);
    assert.equal(p1.density, "comfortable");
    assert.equal(classes.has("fwwebex-density-comfortable"), true);
    assert.equal(classes.has("fwwebex-browse-bordered"), true);
    assert.equal(classes.has("fwwebex-browse-no-striped"), true);
    assert.equal(classes.has("fwwebex-browse-wrap"), true);
    assert.ok(storage.get("fwwebex:browse:prefs:brw_dens").includes('"bordered":true'));

    const p2 = fakeWin.FWWebEx.Browse.resetTablePrefs("brw_dens");
    assert.equal(p2.density, "compact");
    assert.equal(p2.striped, true);
    assert.equal(p2.bordered, false);
    assert.equal(p2.wrap, false);
    assert.equal(classes.has("fwwebex-density-compact"), true);
    assert.equal(classes.has("fwwebex-browse-bordered"), false);
});

test("116) WebExFormView instala busca padrao de campos (datalist + filtro por ID/titulo + grupos)", async () => {
    const fvJs = await readResource("js/fw.webex.form.view.js");
    const fvCss = await readResource("css/fw.webex.form.view.css");
    assert.ok(fvCss.includes("fwwebex-fv-search-hidden"), "CSS do FormView deve definir fwwebex-fv-search-hidden");

    const makeWrap = (fid, labelText) => {
        const cls = new Set();
        const lbl = { textContent: labelText };
        const inp = { focused: false, focus() { this.focused = true; }, select() {}, getAttribute: () => fid };
        return {
            getAttribute: (a) => (a === "data-fwwebex-fv-field-wrap" ? fid : null),
            classList: {
                add: (c) => cls.add(c),
                remove: (c) => cls.delete(c),
                contains: (c) => cls.has(c)
            },
            querySelector: (sel) => {
                if (sel === "label") return lbl;
                if (sel === "[data-fwwebex-fv-field]") return inp;
                return null;
            },
            _inp: inp
        };
    };

    const w1 = makeWrap("A1_COD", "Codigo *");
    const w2 = makeWrap("A1_NOME", "Razao Social");
    const w3 = makeWrap("A1_EMAIL", "E-mail Principal");
    const wraps = [w1, w2, w3];
    const host = {
        id: "fv_search_1",
        querySelector: () => null,
        querySelectorAll: (sel) => (sel === "[data-fwwebex-fv-field-wrap]" ? wraps : [])
    };
    const fakeWin = {
        FWWebEx: {},
        document: {
            getElementById: (id) => (id === "fv_search_1" ? host : null),
            querySelectorAll: () => []
        }
    };
    vm.runInNewContext(fvJs, { window: fakeWin, globalThis: fakeWin, document: fakeWin.document, Set, Object, Array, String, Number, JSON, Promise, setTimeout, clearTimeout });

    assert.equal(fakeWin.FWWebEx.FormView.filterFields("fv_search_1", "email"), 1);
    assert.equal(w1.classList.contains("fwwebex-fv-search-hidden"), true);
    assert.equal(w2.classList.contains("fwwebex-fv-search-hidden"), true);
    assert.equal(w3.classList.contains("fwwebex-fv-search-hidden"), false);

    assert.equal(fakeWin.FWWebEx.FormView.focusFieldByTerm("fv_search_1", "A1_EMAIL"), true);
    assert.equal(w3._inp.focused, true);

    assert.equal(fakeWin.FWWebEx.FormView.filterFields("fv_search_1", ""), 3);
    assert.equal(w1.classList.contains("fwwebex-fv-search-hidden"), false);
    assert.ok(fvJs.includes("installFieldSearch") && fvJs.includes("data-fwwebex-fv-field-search") && fvJs.includes("<datalist>") || fvJs.includes("createElement('datalist')"), "FormView deve instalar input + datalist automaticamente");
});

test("117) WebExCustomDispatcher encapsula rotas customizadas e integra com WebExBrowseDispatcher", async () => {
    const customDispPath = resolve(__dirname, "../fw.webex.totvs.feature.custom.dispatcher.tlpp");
    const dispPath = resolve(__dirname, "../fw.webex.totvs.feature.dispatcher.tlpp");
    const customSrc = await fsReadFile(customDispPath, "utf8");
    const dispSrc = await fsReadFile(dispPath, "utf8");
    assert.ok(customSrc.includes("class WebExCustomDispatcher"), "Deve declarar WebExCustomDispatcher");
    assert.ok(customSrc.includes("RegisterRoute") && customSrc.includes("Dispatch") && customSrc.includes("SetFallbackHandler"), "Deve expor RegisterRoute, Dispatch e SetFallbackHandler");
    assert.ok(dispSrc.includes("WebExCustomDispatcher():Dispatch(oTWebChannel,cCodeType,cCodeContent)"), "WebExBrowseDispatcher deve delegar otherwise para WebExCustomDispatcher");
    assert.ok(customSrc.includes("static function __BuildRouteKey("), "__BuildRouteKey deve ser static function para resolucao direta no AppMap");
    assert.ok(!customSrc.includes("static method __BuildRouteKey"), "__BuildRouteKey nao deve ser static method chamado sem classe");
});

test("118) WebExAppRunner (NX-029) encapsula execucao de apps e FWExampleTools delega para ele", async () => {
    const runnerPath = resolve(__dirname, "../fw.webex.totvs.feature.app.runner.tlpp");
    const toolsPath = resolve(__dirname, "../../../tests/fw.webex.examples/000/fw.webex.example.tools.tlpp");
    const runnerSrc = await fsReadFile(runnerPath, "utf8");
    const toolsSrc = await fsReadFile(toolsPath, "utf8");
    assert.ok(runnerSrc.includes("class WebExAppRunner"), "Deve declarar WebExAppRunner");
    assert.ok(runnerSrc.includes("static method Execute(") && runnerSrc.includes("static method ShowHtml(") && runnerSrc.includes("static method ShowPage(") && runnerSrc.includes("static method Run("), "Deve expor Execute, ShowHtml, ShowPage e Run");
    assert.ok(!runnerSrc.includes("DNA_TECH_LOGO_BLACK_PANTER") && !runnerSrc.includes("FWExampleTools"), "WebExAppRunner nao deve depender de recursos ou classes de exemplo");
    assert.doesNotMatch(runnerSrc, /paramtype\s+\d+\s+var\s+\w+\s+as\s+(codeblock|variant)/i);
    assert.ok(toolsSrc.includes("WebExAppRunner():Execute(") && toolsSrc.includes("WebExAppRunner():ShowHtml("), "FWExampleTools deve delegar Execute e HtmlFileShow para WebExAppRunner");
});
