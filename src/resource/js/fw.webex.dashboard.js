/*
 * FWWebEx :: WebExDashboard Runtime (Fase 16)
 * Compilar no RPO como resource: fw.webex.dashboard.js
 * Released to Public Domain.
 */
(function(){
    if (!window.FWWebEx) window.FWWebEx = {};
    if (window.FWWebEx.Dashboard) return;

    const instances = {};
    const PALETTE = [
        '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
        '#06b6d4', '#ec4899', '#84cc16', '#f97316', '#14b8a6'
    ];
    const COL_STEPS = [3, 4, 6, 8, 12];

    function ensureDashboardStyle(cssText) {
        if (!cssText || !document || !document.head || document.getElementById('fwwebex_dashboard_style')) return;
        const st = document.createElement('style');
        st.id = 'fwwebex_dashboard_style';
        st.textContent = cssText;
        document.head.appendChild(st);
    }

    function decodeEntities(v) {
        if (v == null) return '';
        let s = String(v);
        if (s.indexOf('&') === -1) return s;
        const map = {
            '&aacute;':'\u00e1','&agrave;':'\u00e0','&acirc;':'\u00e2','&atilde;':'\u00e3',
            '&eacute;':'\u00e9','&ecirc;':'\u00ea','&iacute;':'\u00ed','&oacute;':'\u00f3',
            '&ocirc;':'\u00f4','&otilde;':'\u00f5','&uacute;':'\u00fa','&ccedil;':'\u00e7',
            '&Aacute;':'\u00c1','&Acirc;':'\u00c2','&Atilde;':'\u00c3','&Eacute;':'\u00c9',
            '&Iacute;':'\u00cd','&Oacute;':'\u00d3','&Otilde;':'\u00d5','&Uacute;':'\u00da',
            '&Ccedil;':'\u00c7','&bull;':'\u2022','&middot;':'\u00b7','&rarr;':'\u2192',
            '&amp;':'&','&nbsp;':' '
        };
        return s.replace(/&[A-Za-z]+;/g, function(m){ return map[m] || m; });
    }

    function esc(v) { if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(v);
        return String(v == null ? '' : v)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function toNum(v) {
        if (typeof v === 'number') return isFinite(v) ? v : 0;
        let s = String(v == null ? '' : v).trim().replace(/^R\$\s*/i, '');
        if (!s) return 0;
        if (s.indexOf(',') !== -1) s = s.replace(/\./g, '').replace(',', '.');
        const n = Number(s);
        return isFinite(n) ? n : 0;
    }

    const _nfInt = (typeof Intl !== 'undefined' && Intl.NumberFormat) ? new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }) : null;
    const _nfDec1 = (typeof Intl !== 'undefined' && Intl.NumberFormat) ? new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : null;
    const _nfDec2 = (typeof Intl !== 'undefined' && Intl.NumberFormat) ? new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : null;

    function formatValue(val, mask, agg) {
        const a = String(agg || '').toUpperCase();
        const n = toNum(val);
        if (a === 'COUNT' || a === 'DISTINCT') {
            const r = Math.round(n);
            return _nfInt ? _nfInt.format(r) : r.toLocaleString('pt-BR');
        }
        const m = String(mask || '').trim();
        if (m === 'R$') {
            return 'R$ ' + (_nfDec2 ? _nfDec2.format(n) : n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
        }
        if (m === '%') {
            return (_nfDec1 ? _nfDec1.format(n) : n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })) + '%';
        }
        if (typeof val === 'number' || m === 'N') {
            return _nfDec2 ? _nfDec2.format(n) : n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        }
        return decodeEntities(val);
    }

    function formatCompact(val, mask, agg) {
        const n = toNum(val);
        const abs = Math.abs(n);
        const prefix = String(mask || '').trim() === 'R$' ? 'R$ ' : '';
        if (abs >= 1e9) return prefix + (n / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + 'B';
        if (abs >= 1e6) return prefix + (n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + 'M';
        if (abs >= 1e3) return prefix + (n / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'k';
        return formatValue(val, mask, agg);
    }

    function statusPill(val) {
        const s = decodeEntities(val || '').trim();
        const low = s.toLowerCase();
        if (low.indexOf('fatur') !== -1 || low.indexOf('aprov') !== -1 || low.indexOf('concl') !== -1) {
            return '<span class="fwwebex-dash-pill ok">' + esc(s) + '</span>';
        }
        if (low.indexOf('liber') !== -1 || low.indexOf('pend') !== -1 || low.indexOf('andam') !== -1) {
            return '<span class="fwwebex-dash-pill warn">' + esc(s) + '</span>';
        }
        return '<span class="fwwebex-dash-pill info">' + esc(s) + '</span>';
    }

    function aggregate(rows, field, agg) {
        const list = Array.isArray(rows) ? rows : [];
        const a = String(agg || 'SUM').toUpperCase();
        if (a === 'COUNT') return list.length;
        if (a === 'DISTINCT') {
            const set = new Set();
            list.forEach(function(r){
                const v = r && r[field] != null ? String(r[field]).trim() : '';
                if (v !== '') set.add(v);
            });
            return set.size;
        }
        if (!list.length) return 0;
        let sum = 0, min = Infinity, max = -Infinity;
        list.forEach(function(r){
            const n = toNum(r ? r[field] : 0);
            sum += n;
            if (n < min) min = n;
            if (n > max) max = n;
        });
        if (a === 'AVG') return sum / list.length;
        if (a === 'MIN') return min === Infinity ? 0 : min;
        if (a === 'MAX') return max === -Infinity ? 0 : max;
        return sum;
    }

    function filterData(rows, globalFilters, crossFilters, query, excludeField) {
        const list = Array.isArray(rows) ? rows : [];
        const gFlt = globalFilters || {};
        const cFlt = crossFilters || {};
        const q = String(query || '').trim().toLowerCase();
        return list.filter(function(r){
            if (!r || typeof r !== 'object') return false;
            const gKeys = Object.keys(gFlt);
            for (let i = 0; i < gKeys.length; i++) {
                const k = gKeys[i];
                const want = String(gFlt[k] || '').trim();
                if (!want) continue;
                const got = decodeEntities(r[k] != null ? r[k] : '').trim();
                if (got !== want) return false;
            }
            const cKeys = Object.keys(cFlt);
            for (let i = 0; i < cKeys.length; i++) {
                const k = cKeys[i];
                if (excludeField && k === excludeField) continue;
                const want = String(cFlt[k] || '').trim();
                if (!want) continue;
                const got = decodeEntities(r[k] != null ? r[k] : '').trim();
                if (got !== want) return false;
            }
            if (q) {
                const vals = Object.values(r);
                let hit = false;
                for (let i = 0; i < vals.length; i++) {
                    if (decodeEntities(vals[i] != null ? vals[i] : '').toLowerCase().indexOf(q) !== -1) {
                        hit = true;
                        break;
                    }
                }
                if (!hit) return false;
            }
            return true;
        });
    }

    function buildSeries(rows, dimField, valField, agg, topN) {
        const map = new Map();
        (Array.isArray(rows) ? rows : []).forEach(function(r){
            const k = decodeEntities(r && r[dimField] != null && String(r[dimField]).trim() !== '' ? r[dimField] : '(Sem valor)').trim();
            if (!map.has(k)) map.set(k, []);
            map.get(k).push(r);
        });
        const items = [];
        map.forEach(function(grpRows, label){
            items.push({ label: label, value: aggregate(grpRows, valField, agg), count: grpRows.length });
        });
        items.sort(function(a, b){ return b.value - a.value; });
        const limit = Number(topN || 8);
        return limit > 0 ? items.slice(0, limit) : items;
    }

    function buildTreeNodes(rows, groupFields, valField, depth, parentKey) {
        const d = depth || 0;
        const fields = Array.isArray(groupFields) ? groupFields : [];
        if (d >= fields.length) return { isLeaf: true, rows: rows };
        const field = fields[d];
        const map = new Map();
        (Array.isArray(rows) ? rows : []).forEach(function(r){
            const lbl = decodeEntities(r && r[field] != null && String(r[field]).trim() !== '' ? r[field] : '(Sem valor)').trim();
            if (!map.has(lbl)) map.set(lbl, []);
            map.get(lbl).push(r);
        });
        const nodes = [];
        map.forEach(function(gRows, label){
            const key = parentKey ? (parentKey + '||' + d + ':' + label) : (d + ':' + label);
            const totalVal = valField ? aggregate(gRows, valField, 'SUM') : gRows.length;
            nodes.push({
                key: key,
                field: field,
                label: label,
                depth: d,
                count: gRows.length,
                totalVal: totalVal,
                rows: gRows,
                children: buildTreeNodes(gRows, fields, valField, d + 1, key)
            });
        });
        nodes.sort(function(a, b){ return b.totalVal - a.totalVal; });
        return { isLeaf: false, nodes: nodes };
    }

    function storageKey(id) { return 'fwwebex_dash_v2_' + id; }

    function saveLayout(id) {
        const inst = instances[id];
        if (!inst || !inst.cfg.persistLayout) return;
        const payload = {
            order: inst.order,
            spans: inst.spans,
            hidden: Array.from(inst.hidden)
        };
        try {
            if (window.localStorage) {
                window.localStorage.setItem(storageKey(id), JSON.stringify(payload));
            }
        } catch (_) {}
        if (window.FWWebEx && window.FWWebEx.StateStore && typeof window.FWWebEx.StateStore.save === 'function') {
            try { window.FWWebEx.StateStore.save((inst.cfg && inst.cfg.stateKey) || ('dashboard:' + id), payload); } catch (_) {}
        }
    }

    function loadLayout(id) {
        const inst = instances[id];
        if (!inst || !inst.cfg.persistLayout) return;
        try {
            if (!window.localStorage) return;
            const raw = window.localStorage.getItem(storageKey(id));
            if (!raw) return;
            const saved = JSON.parse(raw);
            if (saved && Array.isArray(saved.order)) {
                const known = new Set(inst.order);
                const merged = saved.order.filter(function(w){ return known.has(w); });
                inst.order.forEach(function(w){ if (merged.indexOf(w) === -1) merged.push(w); });
                inst.order = merged;
            }
            if (saved && saved.spans && typeof saved.spans === 'object') {
                inst.spans = Object.assign({}, inst.spans, saved.spans);
            }
            if (saved && Array.isArray(saved.hidden)) {
                inst.hidden = new Set(saved.hidden);
            }
        } catch (_) {}
    }

    function showFeedback(id, ok, msg) {
        const el = document.getElementById(id + '_feedback');
        if (!el) return;
        const clean = decodeEntities(msg || '');
        if (!clean) { el.innerHTML = ''; return; }
        el.innerHTML = '<div class="alert alert-' + (ok ? 'success' : 'danger') + ' py-1 px-2 mb-0 small d-flex justify-content-between align-items-center">'
            + '<span>' + esc(clean) + '</span>'
            + '<button type="button" class="btn-close" style="font-size:0.65rem;" aria-label="Fechar" title="Fechar" onclick="this.parentElement.remove()"></button>'
            + '</div>';
    }

    function sendAction(id, actionId, payload) {
        const bridge = window.FWWebEx && window.FWWebEx.TWebChannel;
        if (!bridge || typeof bridge.send !== 'function') {
            return Promise.resolve({ ok: false, message: 'Bridge TWebChannel indispon\u00edvel.' });
        }
        const reqId = 'dash_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
        const body = Object.assign({ id: reqId, targetId: id, dashboardId: id, actionId: actionId }, payload || {});
        return new Promise(function(resolve){
            let done = false;
            const timer = setTimeout(function(){
                if (done) return;
                done = true;
                if (off) off();
                resolve({ ok: false, message: 'Tempo esgotado na comunica\u00e7\u00e3o com o servidor.' });
            }, 30000);
            const off = typeof bridge.onAdvplToJs === 'function' ? bridge.onAdvplToJs(function(evt, raw){
                if (evt !== 'FWWEBEX_DASHBOARD_ACTION_RESULT') return;
                let res = null;
                try { res = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (_) { return; }
                if (!res || (res.id && res.id !== reqId)) return;
                if (done) return;
                done = true;
                clearTimeout(timer);
                if (off) off();
                resolve(res);
            }) : null;
            bridge.send('FWWEBEX_DASHBOARD_ACTION', JSON.stringify(body));
        });
    }

    function toggleCrossFilter(id, field, value) {
        const inst = instances[id];
        if (!inst || !field) return;
        const v = String(value || '').trim();
        if (inst.crossFilters[field] === v) delete inst.crossFilters[field];
        else inst.crossFilters[field] = v;
        render(id);
    }

    function setGlobalFilter(id, field, value) {
        const inst = instances[id];
        if (!inst || !field) return;
        const v = String(value || '').trim();
        if (!v) delete inst.globalFilters[field];
        else inst.globalFilters[field] = v;
        render(id);
    }

    function setSearch(id, query) {
        const inst = instances[id];
        if (!inst) return;
        inst.query = String(query || '');
        render(id);
    }

    function clearFilters(id) {
        const inst = instances[id];
        if (!inst) return;
        inst.globalFilters = {};
        inst.crossFilters = {};
        inst.query = '';
        const qEl = document.getElementById(id + '_search');
        if (qEl) qEl.value = '';
        render(id);
    }

    function resizeWidget(id, widgetId, delta) {
        const inst = instances[id];
        if (!inst) return;
        const cur = Number(inst.spans[widgetId] || 6);
        let idx = COL_STEPS.indexOf(cur);
        if (idx === -1) idx = 2;
        const nextIdx = Math.max(0, Math.min(COL_STEPS.length - 1, idx + delta));
        inst.spans[widgetId] = COL_STEPS[nextIdx];
        saveLayout(id);
        render(id);
    }

    function moveWidget(id, fromWidgetId, toWidgetId) {
        const inst = instances[id];
        if (!inst || !fromWidgetId || !toWidgetId || fromWidgetId === toWidgetId) return;
        const fromIdx = inst.order.indexOf(fromWidgetId);
        const toIdx = inst.order.indexOf(toWidgetId);
        if (fromIdx === -1 || toIdx === -1) return;
        const moved = inst.order.splice(fromIdx, 1)[0];
        inst.order.splice(toIdx, 0, moved);
        saveLayout(id);
        render(id);
    }

    function toggleWidgetVisibility(id, widgetId) {
        const inst = instances[id];
        if (!inst) return;
        if (inst.hidden.has(widgetId)) inst.hidden.delete(widgetId);
        else inst.hidden.add(widgetId);
        saveLayout(id);
        render(id);
    }

    function toggleTreeNode(id, widgetId, nodeKey) {
        const inst = instances[id];
        if (!inst) return;
        if (!inst.treeExpanded[widgetId]) inst.treeExpanded[widgetId] = new Set();
        const set = inst.treeExpanded[widgetId];
        if (set.has(nodeKey)) set.delete(nodeKey);
        else set.add(nodeKey);
        render(id);
    }

    function expandAllTree(id, widgetId, expand) {
        const inst = instances[id];
        if (!inst) return;
        if (!expand) {
            inst.treeExpanded[widgetId] = new Set();
            render(id);
            return;
        }
        const w = (inst.cfg.widgets || []).find(function(x){ return x.id === widgetId; });
        if (!w) return;
        const rows = inst.lastFiltered || [];
        const valCol = (w.columns || []).find(function(c){ return c.mask === 'R$' || c.agg === 'SUM'; });
        const tree = buildTreeNodes(rows, w.groupFields, valCol ? valCol.field : '', 0, '');
        const set = new Set();
        const walk = function(branch) {
            if (!branch || branch.isLeaf) return;
            branch.nodes.forEach(function(n){ set.add(n.key); walk(n.children); });
        };
        walk(tree);
        inst.treeExpanded[widgetId] = set;
        render(id);
    }

    function toggleTreeViewMode(id, widgetId, mode) {
        const inst = instances[id];
        if (!inst) return;
        inst.treeViewMode[widgetId] = mode === 'table' ? 'table' : 'tree';
        render(id);
    }

    function applyPreset(id, presetIdx) {
        const inst = instances[id];
        if (!inst) return;
        const preset = (inst.cfg.presets || [])[presetIdx];
        if (!preset || !Array.isArray(preset.widgets)) return;
        const allIds = (inst.cfg.widgets || []).map(function(w){ return w.id; });
        const wanted = preset.widgets.filter(function(wid){ return allIds.indexOf(wid) !== -1; });
        inst.hidden = new Set(allIds.filter(function(wid){ return wanted.indexOf(wid) === -1; }));
        inst.order = wanted.concat(allIds.filter(function(wid){ return wanted.indexOf(wid) === -1; }));
        saveLayout(id);
        render(id);
    }

    function resetLayout(id) {
        const inst = instances[id];
        if (!inst) return;
        inst.order = (inst.cfg.widgets || []).map(function(w){ return w.id; });
        inst.spans = {};
        (inst.cfg.widgets || []).forEach(function(w){ inst.spans[w.id] = Number(w.colSpan || 6); });
        inst.hidden = new Set();
        try { if (window.localStorage) window.localStorage.removeItem(storageKey(id)); } catch (_) {}
        if (window.FWWebEx && window.FWWebEx.StateStore && typeof window.FWWebEx.StateStore.remove === 'function') { try { window.FWWebEx.StateStore.remove((inst.cfg && inst.cfg.stateKey) || ('dashboard:' + id)); } catch (_) {} }
        render(id);
    }

    function renderBarSvg(id, w, series, selectedVal) {
        if (!series.length) return '<div class="text-center text-body-secondary small py-4">Sem dados para o filtro atual.</div>';
        const maxV = Math.max.apply(null, series.map(function(s){ return s.value; })) || 1;
        const isHoriz = w.chartType === 'HBAR';
        if (isHoriz) {
            const rowH = 32, padL = 138, padR = 96, width = 480;
            const barMaxW = width - padL - padR;
            const height = series.length * rowH + 8;
            let svg = '<svg class="fwwebex-dash-svg" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="' + esc(decodeEntities(w.title)) + '">';
            series.forEach(function(s, i){
                const y = i * rowH + 5;
                const bw = Math.max(4, Math.round((s.value / maxV) * barMaxW));
                const color = PALETTE[i % PALETTE.length];
                const isSel = selectedVal && selectedVal === s.label;
                const cls = 'fwwebex-dash-bar-item' + (selectedVal ? (isSel ? ' is-selected' : ' is-dimmed') : '');
                const lbl = s.label.length > 18 ? s.label.slice(0, 17) + '\u2026' : s.label;
                svg += '<g class="' + cls + '" data-dash-cf-field="' + esc(w.dimField) + '" data-dash-cf-val="' + esc(s.label) + '">'
                    + '<title>' + esc(s.label + ': ' + formatValue(s.value, w.mask, w.agg) + ' (' + s.count + ' reg.)') + '</title>'
                    + '<text x="' + (padL - 8) + '" y="' + (y + 13.5) + '" text-anchor="end" fill="currentColor" font-size="10.5" opacity="0.9">' + esc(lbl) + '</text>'
                    + '<rect x="' + padL + '" y="' + y + '" width="' + barMaxW + '" height="18" rx="5" fill="currentColor" opacity="0.08"></rect>'
                    + '<rect x="' + padL + '" y="' + y + '" width="' + bw + '" height="18" rx="5" fill="' + color + '"></rect>'
                    + '<text x="' + (padL + barMaxW + 8) + '" y="' + (y + 13.5) + '" fill="currentColor" font-size="10.5" font-weight="600" opacity="0.9">' + esc(formatCompact(s.value, w.mask, w.agg)) + '</text>'
                    + '</g>';
            });
            svg += '</svg>';
            return svg;
        }
        const isWide = Number(w.colSpan || 6) >= 8;
        const width = isWide ? 820 : 460, height = 195, padB = 34, padT = 24, padX = 16;
        const chartH = height - padB - padT;
        const slotW = (width - padX * 2) / series.length;
        const barW = Math.max(16, Math.min(48, slotW * 0.52));
        let svg = '<svg class="fwwebex-dash-svg" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="' + esc(decodeEntities(w.title)) + '">';
        [0.25, 0.5, 0.75, 1].forEach(function(f){
            const gy = padT + chartH * (1 - f);
            svg += '<line x1="' + padX + '" y1="' + gy.toFixed(1) + '" x2="' + (width - padX) + '" y2="' + gy.toFixed(1) + '" stroke="currentColor" opacity="0.09" stroke-dasharray="3 3"></line>';
        });
        series.forEach(function(s, i){
            const bh = Math.max(5, Math.round((s.value / maxV) * chartH));
            const x = padX + i * slotW + (slotW - barW) / 2;
            const y = padT + (chartH - bh);
            const color = PALETTE[i % PALETTE.length];
            const isSel = selectedVal && selectedVal === s.label;
            const cls = 'fwwebex-dash-bar-item' + (selectedVal ? (isSel ? ' is-selected' : ' is-dimmed') : '');
            const maxLbl = isWide ? 18 : 11; const lbl = s.label.length > maxLbl ? s.label.slice(0, maxLbl - 1) + '\u2026' : s.label;
            svg += '<g class="' + cls + '" data-dash-cf-field="' + esc(w.dimField) + '" data-dash-cf-val="' + esc(s.label) + '">'
                + '<title>' + esc(s.label + ': ' + formatValue(s.value, w.mask, w.agg) + ' (' + s.count + ' reg.)') + '</title>'
                + '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + bh + '" rx="5" fill="' + color + '"></rect>'
                + '<text x="' + (x + barW / 2).toFixed(1) + '" y="' + (y - 6).toFixed(1) + '" text-anchor="middle" fill="currentColor" font-size="9.5" font-weight="600" opacity="0.85">' + esc(formatCompact(s.value, w.mask, w.agg)) + '</text>'
                + '<text x="' + (x + barW / 2).toFixed(1) + '" y="' + (height - 10) + '" text-anchor="middle" fill="currentColor" font-size="9.5" opacity="0.85">' + esc(lbl) + '</text>'
                + '</g>';
        });
        svg += '</svg>';
        return svg;
    }

    function renderDonutSvg(id, w, series, selectedVal) {
        if (!series.length) return '<div class="text-center text-body-secondary small py-4">Sem dados para o filtro atual.</div>';
        const total = series.reduce(function(acc, s){ return acc + Math.max(0, s.value); }, 0) || 1;
        const r = 60, cx = 85, cy = 85, circ = 2 * Math.PI * r;
        let offset = 0;
        let svg = '<div class="fwwebex-dash-donut-wrap">'
            + '<svg style="width:162px;height:162px;flex-shrink:0;" viewBox="0 0 170 170" role="img" aria-label="' + esc(decodeEntities(w.title)) + '">';
        series.forEach(function(s, i){
            const frac = Math.max(0, s.value) / total;
            const dash = frac * circ;
            const color = PALETTE[i % PALETTE.length];
            const isSel = selectedVal && selectedVal === s.label;
            const cls = 'fwwebex-dash-bar-item' + (selectedVal ? (isSel ? ' is-selected' : ' is-dimmed') : '');
            svg += '<circle class="' + cls + '" cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="transparent" stroke="' + color + '" stroke-width="20" '
                + 'stroke-dasharray="' + dash.toFixed(2) + ' ' + circ.toFixed(2) + '" '
                + 'stroke-dashoffset="' + (-offset).toFixed(2) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')" '
                + 'data-dash-cf-field="' + esc(w.dimField) + '" data-dash-cf-val="' + esc(s.label) + '">'
                + '<title>' + esc(s.label + ': ' + formatValue(s.value, w.mask, w.agg) + ' (' + (frac * 100).toFixed(1) + '%)') + '</title></circle>';
            offset += dash;
        });
        svg += '<text x="85" y="81" text-anchor="middle" fill="currentColor" font-size="10" opacity="0.65">TOTAL</text>'
            + '<text x="85" y="99" text-anchor="middle" fill="currentColor" font-size="13" font-weight="700">' + esc(formatCompact(total, w.mask, w.agg)) + '</text>'
            + '</svg><div class="fwwebex-dash-legend">';
        series.forEach(function(s, i){
            const color = PALETTE[i % PALETTE.length];
            const pct = ((Math.max(0, s.value) / total) * 100).toFixed(1);
            const isSel = selectedVal && selectedVal === s.label;
            const cls = 'fwwebex-dash-leg-item' + (selectedVal ? (isSel ? ' fw-bold' : ' is-dimmed') : '');
            svg += '<div class="' + cls + '" data-dash-cf-field="' + esc(w.dimField) + '" data-dash-cf-val="' + esc(s.label) + '" title="' + esc(s.label + ': ' + formatValue(s.value, w.mask, w.agg)) + '">'
                + '<span class="fwwebex-dash-leg-left"><span class="fwwebex-dash-leg-dot" style="background:' + color + '"></span><span>' + esc(s.label) + '</span></span>'
                + '<span class="text-nowrap"><strong>' + pct + '%</strong> <span class="text-body-secondary">(' + esc(formatCompact(s.value, w.mask, w.agg)) + ')</span></span></div>';
        });
        svg += '</div></div>';
        return svg;
    }

    function renderLineSvg(id, w, series, selectedVal) {
        if (!series.length) return '<div class="text-center text-body-secondary small py-4">Sem dados para o filtro atual.</div>';
        const maxV = Math.max.apply(null, series.map(function(s){ return s.value; })) || 1;
        const width = 460, height = 200, padL = 24, padR = 24, padT = 22, padB = 30;
        const chartW = width - padL - padR, chartH = height - padT - padB;
        const pts = series.map(function(s, i){
            const x = series.length === 1 ? padL + chartW / 2 : padL + (i / (series.length - 1)) * chartW;
            const y = padT + chartH - (s.value / maxV) * chartH;
            return { x: x, y: y, s: s };
        });
        const poly = pts.map(function(p){ return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ');
        let svg = '<svg class="fwwebex-dash-svg" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="' + esc(decodeEntities(w.title)) + '">'
            + '<polyline fill="none" stroke="' + PALETTE[0] + '" stroke-width="2.5" points="' + poly + '"></polyline>';
        pts.forEach(function(p){
            const isSel = selectedVal && selectedVal === p.s.label;
            const cls = 'fwwebex-dash-bar-item' + (selectedVal ? (isSel ? ' is-selected' : ' is-dimmed') : '');
            svg += '<g class="' + cls + '" data-dash-cf-field="' + esc(w.dimField) + '" data-dash-cf-val="' + esc(p.s.label) + '">'
                + '<title>' + esc(p.s.label + ': ' + formatValue(p.s.value, w.mask, w.agg)) + '</title>'
                + '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (isSel ? 6 : 4.5) + '" fill="' + PALETTE[0] + '"></circle>'
                + '<text x="' + p.x.toFixed(1) + '" y="' + (height - 8) + '" text-anchor="middle" fill="currentColor" font-size="9.5">' + esc(p.s.label.slice(0, 10)) + '</text>'
                + '</g>';
        });
        svg += '</svg>';
        return svg;
    }

    function renderTableWidget(inst, w, rows) {
        const cols = (Array.isArray(w.columns) ? w.columns : []).map(function(c){ return typeof c === 'string' ? { field: c, label: c } : c; });
        const sort = inst.tableSorts[w.id] || null;
        const list = rows.slice();
        if (sort && sort.field) {
            const sCol = cols.find(function(c){ return c.field === sort.field; });
            const isNum = !!(sCol && (String(sCol.type || '').toUpperCase() === 'N' || sCol.mask === 'R$'));
            const mul = sort.dir === 'desc' ? -1 : 1;
            list.sort(function(a, b){
                if (isNum) return (toNum(a[sort.field]) - toNum(b[sort.field])) * mul;
                return decodeEntities(a[sort.field] || '').localeCompare(decodeEntities(b[sort.field] || '')) * mul;
            });
        }
        const maxRows = Number(w.maxRows || 25);
        const shown = maxRows > 0 ? list.slice(0, maxRows) : list;
        let html = '<div class="table-responsive"><table class="fwwebex-dash-tbl"><thead><tr>';
        cols.forEach(function(c){
            const align = c.align === 'right' ? 'text-end' : (c.align === 'center' ? 'text-center' : 'text-start');
            const arrow = (sort && sort.field === c.field) ? (sort.dir === 'asc' ? ' &#9650;' : ' &#9660;') : '';
            html += '<th class="' + align + '" data-dash-sort-w="' + esc(w.id) + '" data-dash-sort-f="' + esc(c.field) + '">' + esc(decodeEntities(c.label || c.field)) + arrow + '</th>';
        });
        html += '</tr></thead><tbody>';
        if (!shown.length) {
            html += '<tr><td colspan="' + Math.max(1, cols.length) + '" class="text-center text-body-secondary py-3">Nenhum registro encontrado.</td></tr>';
        } else {
            shown.forEach(function(r, idx){
                html += '<tr data-dash-row-w="' + esc(w.id) + '" data-dash-row-idx="' + idx + '">';
                cols.forEach(function(c){
                    const align = c.align === 'right' ? 'text-end' : (c.align === 'center' ? 'text-center' : 'text-start');
                    const isStatus = String(c.field || '').toUpperCase() === 'STATUS';
                    const cellHtml = isStatus
                        ? statusPill(r[c.field])
                        : esc((String(c.type || '').toUpperCase() === 'N' || c.mask) ? formatValue(r[c.field], c.mask, '') : decodeEntities(r[c.field]));
                    html += '<td class="' + align + '">' + cellHtml + '</td>';
                });
                html += '</tr>';
            });
        }
        html += '</tbody>';
        const hasAgg = cols.some(function(c){ return !!c.agg; });
        if (hasAgg && list.length) {
            html += '<tfoot><tr>';
            cols.forEach(function(c, i){
                const align = c.align === 'right' ? 'text-end' : (c.align === 'center' ? 'text-center' : 'text-start');
                if (i === 0 && !c.agg) {
                    html += '<td class="' + align + '">Total (' + list.length + ')</td>';
                } else if (c.agg) {
                    html += '<td class="' + align + '">' + esc(formatValue(aggregate(list, c.field, c.agg), c.mask, c.agg)) + '</td>';
                } else {
                    html += '<td></td>';
                }
            });
            html += '</tr></tfoot>';
        }
        html += '</table></div>';
        return html;
    }

    function renderTreeWidget(inst, w, rows) {
        if (inst.treeViewMode[w.id] === 'table') {
            return renderTableWidget(inst, w, rows);
        }
        if (!rows.length) {
            return '<div class="text-center text-body-secondary small py-4">Nenhum registro para o filtro atual.</div>';
        }
        const cols = (Array.isArray(w.columns) ? w.columns : []).map(function(c){ return typeof c === 'string' ? { field: c, label: c } : c; });
        const valCol = cols.find(function(c){ return c.mask === 'R$'; }) || cols.find(function(c){ return c.agg === 'SUM'; });
        const qtyCol = cols.find(function(c){ return c.agg === 'SUM' && (!valCol || c.field !== valCol.field); });
        const codeCol = cols[0];
        const descCol = cols.find(function(c){ return c.field !== (codeCol && codeCol.field) && String(c.type || 'C').toUpperCase() === 'C' && String(c.field || '').toUpperCase() !== 'STATUS' && (w.groupFields || []).indexOf(c.field) === -1; }) || cols[1] || codeCol;
        const grandVal = valCol ? aggregate(rows, valCol.field, 'SUM') : rows.length;
        const grandQty = qtyCol ? aggregate(rows, qtyCol.field, 'SUM') : 0;
        const tree = buildTreeNodes(rows, w.groupFields, valCol ? valCol.field : '', 0, '');

        if (!inst.treeExpanded[w.id]) {
            const initSet = new Set();
            const depthLimit = Number(w.expandedDepth != null ? w.expandedDepth : 1);
            const seed = function(branch) {
                if (!branch || branch.isLeaf) return;
                branch.nodes.forEach(function(n){
                    if (n.depth < depthLimit) {
                        initSet.add(n.key);
                        seed(n.children);
                    }
                });
            };
            seed(tree);
            inst.treeExpanded[w.id] = initSet;
        }
        const expSet = inst.treeExpanded[w.id];

        const renderBranch = function(branch) {
            if (!branch) return '';
            if (branch.isLeaf) {
                return branch.rows.map(function(r){
                    const globalIdx = rows.indexOf(r);
                    const code = codeCol ? decodeEntities(r[codeCol.field] || '') : '';
                    const desc = descCol ? decodeEntities(r[descCol.field] || '') : '';
                    const stHtml = r.STATUS != null ? statusPill(r.STATUS) : '';
                    const qTxt = qtyCol ? ('Qtd ' + formatValue(r[qtyCol.field], qtyCol.mask, '')) : '';
                    const vTxt = valCol ? formatValue(r[valCol.field], valCol.mask, '') : '';
                    return '<div class="fwwebex-dash-tree-leaf" data-dash-row-w="' + esc(w.id) + '" data-dash-row-idx="' + globalIdx + '" title="Clique para drill-down no Protheus">'
                        + '<div class="fwwebex-dash-tree-leaf-meta">'
                        + (code ? '<span class="fwwebex-dash-tree-leaf-code" data-dash-tree-cell="1">' + esc(code) + '</span>' : '')
                        + '<span class="fwwebex-dash-tree-leaf-desc" data-dash-tree-cell="1">' + esc(desc) + '</span>'
                        + '</div>'
                        + '<div class="fwwebex-dash-tree-right">'
                        + (stHtml ? '<span data-dash-tree-cell="1">' + stHtml + '</span>' : '')
                        + (qTxt ? '<span class="text-body-secondary small" data-dash-tree-cell="1">' + esc(qTxt) + '</span>' : '')
                        + (vTxt ? '<span class="fwwebex-dash-tree-val" data-dash-tree-cell="1">' + esc(vTxt) + '</span>' : '')
                        + '</div></div>';
                }).join('');
            }
            return branch.nodes.map(function(n){
                const isOpen = expSet.has(n.key);
                const pct = grandVal > 0 ? Math.min(100, Math.round((n.totalVal / grandVal) * 100)) : 0;
                const valTxt = valCol ? formatValue(n.totalVal, valCol.mask, 'SUM') : (n.count + ' itens');
                const isStatusNode = String(n.field || '').toUpperCase() === 'STATUS';
                const labelHtml = isStatusNode ? statusPill(n.label) : ('<span class="fwwebex-dash-tree-label">' + esc(n.label) + '</span>');
                return '<div class="fwwebex-dash-tree-node depth-' + n.depth + '">'
                    + '<div class="fwwebex-dash-tree-row" data-dash-tree-w="' + esc(w.id) + '" data-dash-tree-key="' + esc(n.key) + '">'
                    + '<div class="fwwebex-dash-tree-left" data-dash-tree-cell="1">'
                    + '<span class="fwwebex-dash-tree-chev' + (isOpen ? ' open' : '') + '">&#9654;</span>'
                    + labelHtml
                    + '<span class="badge rounded-pill text-bg-secondary">' + n.count + '</span>'
                    + '</div>'
                    + '<div class="fwwebex-dash-tree-right">'
                    + '<div class="fwwebex-dash-tree-bar" title="' + pct + '% do total"><span style="width:' + pct + '%"></span></div>'
                    + '<span class="small text-body-secondary" data-dash-tree-cell="1">' + pct + '%</span>'
                    + '<span class="fwwebex-dash-tree-val" data-dash-tree-cell="1">' + esc(valTxt) + '</span>'
                    + '</div></div>'
                    + (isOpen ? ('<div class="fwwebex-dash-tree-children">' + renderBranch(n.children) + '</div>') : '')
                    + '</div>';
            }).join('');
        };

        return '<div class="fwwebex-dash-tree">' + renderBranch(tree) + '</div>'
            + '<div class="fwwebex-dash-tree-summary">'
            + '<span>Total Geral (' + rows.length + ' itens)</span>'
            + '<span class="d-flex gap-3">'
            + (qtyCol ? ('<span class="text-body-secondary">Qtd: ' + esc(formatValue(grandQty, qtyCol.mask, 'SUM')) + '</span>') : '')
            + (valCol ? ('<span>' + esc(formatValue(grandVal, valCol.mask, 'SUM')) + '</span>') : '')
            + '</span></div>';
    }

    function buildReportConfig(id, opts) {
        const inst = instances[id];
        if (!inst) return null;
        const slidesOnly = !!(opts && opts.slidesOnly);
        const rows = filterData(inst.cfg.data, inst.globalFilters, inst.crossFilters, inst.query, null);
        if (slidesOnly) {
            return {
                id: id + '_quickreport',
                title: decodeEntities(inst.cfg.title || 'Dashboard BI'),
                subtitle: decodeEntities(inst.cfg.subtitle || '') + ' | ' + rows.length + ' registros filtrados',
                company: 'FWWebEx BI',
                branch: '',
                reportCode: id.toUpperCase(),
                reportFileName: 'FWWebEx_Dashboard_' + id,
                orientation: 'landscape',
                summary: [],
                sections: [],
                carouselSlides: buildPresentationSlides(id)
            };
        }
        const summary = [];
        const sections = [];
        const widgetMap = {};
        (inst.cfg.widgets || []).forEach(function(w){ widgetMap[w.id] = w; });

        inst.order.forEach(function(wid){
            if (inst.hidden.has(wid)) return;
            const w = widgetMap[wid];
            if (!w) return;
            if (w.kind === 'KPI') {
                summary.push({
                    label: decodeEntities(w.title),
                    value: formatValue(aggregate(rows, w.field, w.agg), w.mask, w.agg),
                    color: w.color || 'primary'
                });
            } else if (w.kind === 'CHART') {
                const ser = buildSeries(rows, w.dimField, w.valField, w.agg, w.topN);
                const tot = ser.reduce(function(a, s){ return a + s.value; }, 0);
                sections.push({
                    id: 'sec_' + w.id,
                    title: decodeEntities(w.title),
                    columns: [
                        { field: 'DIM', title: decodeEntities(w.dimField), align: 'left' },
                        { field: 'CNT', title: 'Registros', align: 'right' },
                        { field: 'VAL', title: decodeEntities(w.valField), align: 'right' }
                    ],
                    rows: ser.map(function(s){ return [s.label, String(s.count), formatValue(s.value, w.mask, w.agg)]; }),
                    totals: ['Total', String(rows.length), formatValue(tot, w.mask, w.agg)]
                });
            } else if (w.kind === 'TABLE' || w.kind === 'TREE') {
                const cols = (Array.isArray(w.columns) ? w.columns : []).map(function(c){ return typeof c === 'string' ? { field: c, label: c } : c; });
                sections.push({
                    id: 'sec_' + w.id,
                    title: decodeEntities(w.title),
                    columns: cols.map(function(c){ return { field: c.field, title: decodeEntities(c.label || c.field), align: c.align || 'left' }; }),
                    rows: rows.map(function(r){
                        return cols.map(function(c){
                            return (String(c.type || '').toUpperCase() === 'N' || c.mask) ? formatValue(r[c.field], c.mask, '') : decodeEntities(r[c.field]);
                        });
                    })
                });
            }
        });

        return {
            id: id + '_quickreport',
            title: decodeEntities(inst.cfg.title || 'Dashboard BI'),
            subtitle: decodeEntities(inst.cfg.subtitle || '') + ' | ' + rows.length + ' registros filtrados',
            company: 'FWWebEx BI',
            branch: '',
            reportCode: id.toUpperCase(),
            reportFileName: 'FWWebEx_Dashboard_' + id,
            orientation: 'landscape',
            summary: summary,
            sections: sections,
            carouselSlides: buildPresentationSlides(id)
        };
    }


    function buildPresentationSlides(id) {
        const inst = instances[id];
        if (!inst) return [];
        const totalRows = Array.isArray(inst.cfg.data) ? inst.cfg.data : [];
        const rows = filterData(totalRows, inst.globalFilters, inst.crossFilters, inst.query, null);
        const widgetMap = {};
        (inst.cfg.widgets || []).forEach(function(w){ widgetMap[w.id] = w; });
        const visible = inst.order.filter(function(wid){ return !inst.hidden.has(wid) && widgetMap[wid]; }).map(function(wid){ return widgetMap[wid]; });
        const slides = [];

        // Active filters summary
        const filterParts = [];
        Object.keys(inst.globalFilters).forEach(function(k){ filterParts.push(k + ': ' + inst.globalFilters[k]); });
        Object.keys(inst.crossFilters).forEach(function(k){ filterParts.push(k + ': ' + inst.crossFilters[k]); });
        if (inst.query && inst.query.trim()) filterParts.push('Busca: ' + inst.query.trim());
        const filterLine = filterParts.length
            ? ('Recorte ativo: ' + filterParts.join(' | ') + ' (' + rows.length + ' de ' + totalRows.length + ' registros)')
            : ('Visao completa (' + rows.length + ' registros)');

        // Slide 1: Executive Cover + KPIs
        const kpis = visible.filter(function(w){ return w.kind === 'KPI'; });
        let kpiHtml = '<div class="fwwebex-dash-carousel-kpis">';
        kpis.forEach(function(w){
            const val = aggregate(rows, w.field, w.agg);
            const colorVar = 'var(--bs-' + esc(w.color || 'primary') + ')';
            kpiHtml += '<div class="fwwebex-dash-carousel-kpi">'
                + '<div class="fwwebex-dash-kpi-accent" style="background:' + colorVar + '"></div>'
                + '<div class="fwwebex-dash-carousel-kpi-body">'
                + '<div class="fwwebex-dash-w-title fwwebex-dash-w-title-kpi">' + esc(decodeEntities(w.title)) + '</div>'
                + '<div class="fwwebex-dash-kpi-val mt-2" style="color:' + colorVar + ';font-size:1.95rem;">' + esc(formatValue(val, w.mask, w.agg)) + '</div>'
                + (w.subtitle ? '<div class="fwwebex-dash-kpi-sub">' + esc(decodeEntities(w.subtitle)) + '</div>' : '')
                + '</div></div>';
        });
        kpiHtml += '</div>';
        slides.push({
            id: 'slide_kpis',
            kind: 'KPI',
            title: decodeEntities(inst.cfg.title || 'Dashboard Executivo'),
            subtitle: filterLine,
            html: '<div class="mb-2"><span class="badge text-bg-primary">Resumo Executivo</span></div>'
                + '<h3 class="fw-bold mb-1">' + esc(decodeEntities(inst.cfg.title || 'Dashboard Executivo')) + '</h3>'
                + '<div class="small text-body-secondary">' + esc(filterLine) + '</div>'
                + kpiHtml
        });

        // Slides 2..N: One slide per visible Chart with SVG + side ranking table
        visible.filter(function(w){ return w.kind === 'CHART'; }).forEach(function(w){
            const series = buildSeries(rows, w.dimField, w.valField, w.agg, w.topN);
            let chartSvg = '';
            if (w.chartType === 'DONUT' || w.chartType === 'PIE') chartSvg = renderDonutSvg(id, w, series, '');
            else if (w.chartType === 'LINE') chartSvg = renderLineSvg(id, w, series, '');
            else chartSvg = renderBarSvg(id, w, series, '');
            const totalVal = series.reduce(function(a, s){ return a + Math.max(0, s.value); }, 0) || 1;
            let tbl = '<div class="table-responsive"><table class="fwwebex-dash-tbl"><thead><tr>'
                + '<th>Categoria</th><th class="text-end">Reg.</th><th class="text-end">Part.</th><th class="text-end">Valor</th>'
                + '</tr></thead><tbody>';
            series.forEach(function(s, i){
                const pct = ((Math.max(0, s.value) / totalVal) * 100).toFixed(1);
                const color = PALETTE[i % PALETTE.length];
                tbl += '<tr><td><span class="fwwebex-dash-leg-dot me-2" style="display:inline-block;background:' + color + '"></span>' + esc(s.label) + '</td>'
                    + '<td class="text-end">' + s.count + '</td>'
                    + '<td class="text-end">' + pct + '%</td>'
                    + '<td class="text-end fw-semibold">' + esc(formatValue(s.value, w.mask, w.agg)) + '</td></tr>';
            });
            tbl += '</tbody></table></div>';
            slides.push({
                id: 'slide_' + w.id,
                kind: 'CHART',
                title: decodeEntities(w.title),
                subtitle: filterLine,
                html: '<div class="d-flex justify-content-between align-items-baseline mb-2">'
                    + '<div><h4 class="fw-bold mb-0">' + esc(decodeEntities(w.title)) + '</h4><div class="small text-body-secondary">' + esc(filterLine) + '</div></div>'
                    + '<span class="badge text-bg-secondary">' + esc(w.chartType || 'CHART') + '</span></div>'
                    + '<div class="fwwebex-dash-carousel-split"><div>' + chartSvg + '</div><div>' + tbl + '</div></div>'
            });
        });

        // Final Slide: Detail summary (Tree top groups or Table top rows)
        visible.filter(function(w){ return w.kind === 'TREE' || w.kind === 'TABLE'; }).forEach(function(w){
            let detailHtml = '';
            if (w.kind === 'TREE') {
                const cols = (Array.isArray(w.columns) ? w.columns : []).map(function(c){ return typeof c === 'string' ? { field: c, label: c } : c; });
                const valCol = cols.find(function(c){ return c.mask === 'R$'; }) || cols.find(function(c){ return c.agg === 'SUM'; });
                const grandVal = valCol ? aggregate(rows, valCol.field, 'SUM') : rows.length;
                const tree = buildTreeNodes(rows, (w.groupFields || []).slice(0, 1), valCol ? valCol.field : '', 0, '');
                detailHtml = '<div class="fwwebex-dash-tree mt-3">';
                (tree.nodes || []).forEach(function(n){
                    const pct = grandVal > 0 ? Math.min(100, Math.round((n.totalVal / grandVal) * 100)) : 0;
                    const valTxt = valCol ? formatValue(n.totalVal, valCol.mask, 'SUM') : (n.count + ' itens');
                    detailHtml += '<div class="fwwebex-dash-tree-node"><div class="fwwebex-dash-tree-row">'
                        + '<div class="fwwebex-dash-tree-left"><span class="fwwebex-dash-tree-label">' + esc(n.label) + '</span><span class="badge rounded-pill text-bg-secondary">' + n.count + '</span></div>'
                        + '<div class="fwwebex-dash-tree-right"><div class="fwwebex-dash-tree-bar"><span style="width:' + pct + '%"></span></div><span class="text-body-secondary small">' + pct + '%</span><span class="fwwebex-dash-tree-val">' + esc(valTxt) + '</span></div>'
                        + '</div></div>';
                });
                detailHtml += '</div><div class="fwwebex-dash-tree-summary"><span>Total Geral (' + rows.length + ' itens)</span><span>' + esc(valCol ? formatValue(grandVal, valCol.mask, 'SUM') : String(rows.length)) + '</span></div>';
            } else {
                detailHtml = '<div class="mt-3">' + renderTableWidget(inst, Object.assign({}, w, { maxRows: 10 }), rows) + '</div>';
            }
            slides.push({
                id: 'slide_' + w.id,
                kind: w.kind,
                title: decodeEntities(w.title),
                subtitle: filterLine,
                html: '<h4 class="fw-bold mb-0">' + esc(decodeEntities(w.title)) + '</h4>'
                    + '<div class="small text-body-secondary">' + esc(filterLine) + '</div>'
                    + detailHtml
            });
        });

        return slides;
    }

    function buildCarouselHtml(id) {
        const inst = instances[id];
        if (!inst) return '';
        const slides = buildPresentationSlides(id);
        const title = decodeEntities(inst.cfg.title || 'BI Executivo');
        const slidesMarkup = slides.map(function(sl, i){
            return '<section class="slide' + (i === 0 ? ' active' : '') + '" data-slide="' + i + '">' + sl.html + '</section>';
        }).join('');
        const dotsMarkup = slides.map(function(_, i){
            return '<button type="button" class="dot' + (i === 0 ? ' active' : '') + '" data-dot="' + i + '" aria-label="Slide ' + (i + 1) + '"></button>';
        }).join('');
        return '<!DOCTYPE html><html lang="pt-BR" data-theme="dark"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            + '<title>' + esc(title) + ' - Apresentacao Executiva</title><style>'
            + ':root{--bg:#0f172a;--card:#1e293b;--card2:#0f172a;--fg:#f1f5f9;--muted:#94a3b8;--bd:rgba(148,163,184,.25);--bs-body-bg:#1e293b;--bs-tertiary-bg:#0f172a;--bs-body-color:#f1f5f9;--bs-secondary-color:#94a3b8;--bs-border-color:rgba(148,163,184,.25);--bs-primary:#3b82f6;--bs-success:#10b981;--bs-info:#06b6d4;--bs-warning:#f59e0b;}'
            + '[data-theme="light"]{--bg:#f1f5f9;--card:#ffffff;--card2:#f8fafc;--fg:#0f172a;--muted:#475569;--bd:#cbd5e1;--bs-body-bg:#ffffff;--bs-tertiary-bg:#f8fafc;--bs-body-color:#0f172a;--bs-secondary-color:#475569;--bs-border-color:#cbd5e1;}'
            + '*{box-sizing:border-box;}body{margin:0;min-height:100vh;display:flex;flex-direction:column;background:var(--bg);color:var(--fg);font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;}'
            + '.topbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 24px;border-bottom:1px solid var(--bd);background:var(--card);}'
            + '.topbar-title{font-weight:700;font-size:15px;}.topbar-tools{display:flex;align-items:center;gap:8px;}'
            + '.btn{background:var(--card2);color:var(--fg);border:1px solid var(--bd);border-radius:8px;padding:6px 12px;font-size:13px;cursor:pointer;font-weight:500;}'
            + '.btn:hover{border-color:var(--bs-primary);color:var(--bs-primary);}.btn.on{background:var(--bs-primary);border-color:var(--bs-primary);color:#fff;}'
            + '.stage{flex:1;display:flex;align-items:center;justify-content:center;padding:24px 72px;position:relative;}'
            + '.slide{display:none;width:100%;max-width:1160px;background:var(--card);border:1px solid var(--bd);border-radius:16px;padding:28px 32px;box-shadow:0 20px 50px rgba(0,0,0,.28);}'
            + '.slide.active{display:block;animation:fadeIn .25s ease;}@keyframes fadeIn{from{opacity:0;transform:translateY(6px);}to{opacity:1;transform:none;}}'
            + '.nav{position:absolute;top:50%;transform:translateY(-50%);width:42px;height:42px;border-radius:50%;border:1px solid var(--bd);background:var(--card);color:var(--fg);font-size:20px;cursor:pointer;}'
            + '.nav:hover{background:var(--bs-primary);border-color:var(--bs-primary);color:#fff;}.nav.prev{left:16px;}.nav.next{right:16px;}'
            + '.dots{display:flex;justify-content:center;gap:8px;padding:14px;border-top:1px solid var(--bd);}'
            + '.dot{width:10px;height:10px;border-radius:999px;border:0;background:var(--muted);opacity:.4;cursor:pointer;padding:0;transition:all .18s;}'
            + '.dot.active{width:28px;background:var(--bs-primary);opacity:1;}'
            + '.badge{display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;background:rgba(59,130,246,.18);color:var(--bs-primary);}'
            + '.fw-bold{font-weight:700;}.fw-semibold{font-weight:600;}.small{font-size:13px;}.text-body-secondary{color:var(--muted);}.mb-0{margin-bottom:0;}.mb-1{margin-bottom:4px;}.mb-2{margin-bottom:8px;}.mt-2{margin-top:8px;}.mt-3{margin-top:14px;}.me-2{margin-right:8px;}.text-end{text-align:right;}.d-flex{display:flex;}.justify-content-between{justify-content:space-between;}.align-items-baseline{align-items:baseline;}'
            + '.fwwebex-dash-carousel-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:16px;margin-top:18px;}'
            + '.fwwebex-dash-carousel-kpi{background:var(--card2);border:1px solid var(--bd);border-radius:12px;overflow:hidden;}.fwwebex-dash-kpi-accent{height:3px;width:100%;}.fwwebex-dash-carousel-kpi-body{padding:16px 18px;}'
            + '.fwwebex-dash-w-title-kpi{text-transform:uppercase;font-size:12px;letter-spacing:.05em;color:var(--muted);font-weight:600;}.fwwebex-dash-kpi-val{font-weight:700;font-variant-numeric:tabular-nums;}.fwwebex-dash-kpi-sub{font-size:12px;color:var(--muted);margin-top:4px;}'
            + '.fwwebex-dash-carousel-split{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(260px,1fr);gap:24px;align-items:center;margin-top:16px;}'
            + '.fwwebex-dash-svg{width:100%;height:auto;display:block;overflow:visible;}.fwwebex-dash-donut-wrap{display:flex;align-items:center;justify-content:center;gap:18px;flex-wrap:wrap;}.fwwebex-dash-legend{display:flex;flex-direction:column;gap:6px;font-size:13px;flex:1;min-width:150px;}.fwwebex-dash-leg-item{display:flex;justify-content:space-between;gap:8px;}.fwwebex-dash-leg-left{display:inline-flex;align-items:center;gap:6px;}.fwwebex-dash-leg-dot{width:9px;height:9px;border-radius:50%;flex-shrink:0;}'
            + '.fwwebex-dash-tbl{width:100%;font-size:13px;border-collapse:collapse;}.fwwebex-dash-tbl th,.fwwebex-dash-tbl td{padding:7px 10px;border-bottom:1px solid var(--bd);}.fwwebex-dash-tbl th{font-size:11px;text-transform:uppercase;color:var(--muted);text-align:left;}'
            + '.fwwebex-dash-tree{display:flex;flex-direction:column;gap:8px;}.fwwebex-dash-tree-node{border:1px solid var(--bd);border-radius:10px;background:var(--card2);}.fwwebex-dash-tree-row{display:flex;justify-content:space-between;align-items:center;padding:10px 14px;gap:12px;}.fwwebex-dash-tree-left,.fwwebex-dash-tree-right{display:flex;align-items:center;gap:10px;}.fwwebex-dash-tree-bar{width:80px;height:6px;border-radius:999px;background:rgba(148,163,184,.25);overflow:hidden;}.fwwebex-dash-tree-bar>span{display:block;height:100%;background:var(--bs-primary);}.fwwebex-dash-tree-val{font-weight:700;min-width:120px;text-align:right;font-variant-numeric:tabular-nums;}.fwwebex-dash-tree-summary{display:flex;justify-content:space-between;padding:10px 14px;margin-top:8px;border-radius:10px;border:1px solid var(--bd);background:var(--card2);font-weight:700;}'
            + '@media(max-width:860px){.fwwebex-dash-carousel-split{grid-template-columns:1fr;}.stage{padding:16px;}}'
            + '@media print{.topbar,.nav,.dots{display:none!important;}.slide{display:block!important;box-shadow:none;page-break-after:always;margin:0 auto 20px;}}'
            + '</style></head><body>'
            + '<div class="topbar"><div class="topbar-title">' + esc(title) + '</div><div class="topbar-tools">'
            + '<span id="cnt" class="small text-body-secondary">1 / ' + slides.length + '</span>'
            + '<button id="btnAuto" type="button" class="btn">Auto-play (6s)</button>'
            + '<button id="btnTheme" type="button" class="btn">Tema</button>'
            + '<button type="button" class="btn" onclick="window.print()">Imprimir</button>'
            + '</div></div>'
            + '<div class="stage"><button id="btnPrev" type="button" class="nav prev" aria-label="Anterior">&#8249;</button>'
            + slidesMarkup
            + '<button id="btnNext" type="button" class="nav next" aria-label="Proximo">&#8250;</button></div>'
            + '<div class="dots">' + dotsMarkup + '</div>'
            + '<script>(function(){var idx=0,slides=document.querySelectorAll(".slide"),dots=document.querySelectorAll(".dot"),cnt=document.getElementById("cnt"),btnA=document.getElementById("btnAuto"),tmr=null;'
            + 'function go(n){if(!slides.length)return;idx=(n+slides.length)%slides.length;slides.forEach(function(s,i){s.classList.toggle("active",i===idx);});dots.forEach(function(d,i){d.classList.toggle("active",i===idx);});if(cnt)cnt.textContent=(idx+1)+" / "+slides.length;}'
            + 'function toggleAuto(){if(tmr){clearInterval(tmr);tmr=null;btnA.classList.remove("on");btnA.textContent="Auto-play (6s)";}else{tmr=setInterval(function(){go(idx+1);},6000);btnA.classList.add("on");btnA.textContent="Pausar";}}'
            + 'document.getElementById("btnPrev").onclick=function(){go(idx-1);};document.getElementById("btnNext").onclick=function(){go(idx+1);};'
            + 'btnA.onclick=toggleAuto;document.getElementById("btnTheme").onclick=function(){var h=document.documentElement;h.setAttribute("data-theme",h.getAttribute("data-theme")==="light"?"dark":"light");};'
            + 'dots.forEach(function(d){d.onclick=function(){go(Number(d.getAttribute("data-dot")));};});'
            + 'document.addEventListener("keydown",function(e){if(e.key==="ArrowRight")go(idx+1);else if(e.key==="ArrowLeft")go(idx-1);else if(e.key===" "){e.preventDefault();toggleAuto();}});'
            + '})();<\/script></body></html>';
    }

    function exportCarouselHtml(id) {
        const html = buildCarouselHtml(id);
        if (!html) return '';
        if (typeof Blob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && document.createElement) {
            const fileName = 'FWWebEx_Carrossel_' + id + '.html';
            const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            setTimeout(function(){ try { URL.revokeObjectURL(url); } catch(_) {} }, 60000);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            showFeedback(id, true, 'Carrossel executivo exportado: ' + fileName);
        }
        return html;
    }

    function openPresentationCarousel(id) {
        const inst = instances[id];
        if (!inst || !document || !document.body) return false;
        const slides = buildPresentationSlides(id);
        if (!slides.length) return false;

        let overlay = document.getElementById('fwwebex_dash_carousel_overlay');
        if (overlay) overlay.remove();

        overlay = document.createElement('div');
        overlay.id = 'fwwebex_dash_carousel_overlay';
        overlay.className = 'fwwebex-dash-carousel-overlay fwwebex-dash-modal';
        let cur = 0;
        let autoTimer = null;

        const closeOverlay = function() {
            if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
            document.removeEventListener('keydown', onKey);
            if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
        };

        const renderSlide = function() {
            const sl = slides[cur];
            const dots = slides.map(function(_, i){
                return '<button type="button" class="fwwebex-dash-carousel-dot' + (i === cur ? ' active' : '') + '" data-c-dot="' + i + '" aria-label="Ir para slide ' + (i + 1) + '"></button>';
            }).join('');
            overlay.innerHTML = '<div class="fwwebex-dash-carousel-top">'
                + '<div><strong>' + esc(decodeEntities(inst.cfg.title || 'Apresenta\u00e7\u00e3o Executiva')) + '</strong> <span class="small opacity-75 ms-2">' + (cur + 1) + ' / ' + slides.length + '</span></div>'
                + '<div class="d-flex align-items-center gap-2">'
                + '<button type="button" class="btn btn-sm ' + (autoTimer ? 'btn-primary' : 'btn-outline-light') + '" data-c-auto="1">' + (autoTimer ? 'Pausar' : 'Auto-play (6s)') + '</button>'
                + '<button type="button" class="btn btn-sm btn-outline-light" data-c-export="1">Exportar .html</button>'
                + '<button type="button" class="btn-close btn-close-white ms-2" aria-label="Fechar" title="Fechar" data-c-close="1"></button>'
                + '</div></div>'
                + '<div class="fwwebex-dash-carousel-stage">'
                + '<button type="button" class="fwwebex-dash-carousel-nav prev" aria-label="Anterior" data-c-prev="1">&#8249;</button>'
                + '<div class="fwwebex-dash-carousel-slide">' + sl.html + '</div>'
                + '<button type="button" class="fwwebex-dash-carousel-nav next" aria-label="Proximo" data-c-next="1">&#8250;</button>'
                + '</div>'
                + '<div class="fwwebex-dash-carousel-foot">' + dots + '</div>';
        };

        const go = function(n) {
            cur = (n + slides.length) % slides.length;
            renderSlide();
        };

        const toggleAuto = function() {
            if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
            else { autoTimer = setInterval(function(){ go(cur + 1); }, 6000); }
            renderSlide();
        };

        const onKey = function(ev) {
            if (ev.key === 'Escape') closeOverlay();
            else if (ev.key === 'ArrowRight') go(cur + 1);
            else if (ev.key === 'ArrowLeft') go(cur - 1);
            else if (ev.key === ' ') { ev.preventDefault(); toggleAuto(); }
        };

        overlay.addEventListener('click', function(ev){
            const t = ev.target;
            if (!t || !t.closest) return;
            if (t.closest('[data-c-close]')) { closeOverlay(); return; }
            if (t.closest('[data-c-prev]')) { go(cur - 1); return; }
            if (t.closest('[data-c-next]')) { go(cur + 1); return; }
            if (t.closest('[data-c-auto]')) { toggleAuto(); return; }
            if (t.closest('[data-c-export]')) { exportCarouselHtml(id); return; }
            const d = t.closest('[data-c-dot]');
            if (d) { go(Number(d.getAttribute('data-c-dot') || 0)); }
        });

        document.addEventListener('keydown', onKey);
        document.body.appendChild(overlay);
        renderSlide();
        return true;
    }

    function exportDashboard(id, mode) {
        const execExport = function () {
            if (mode === 'carousel') {
                const rCfg = buildReportConfig(id, { slidesOnly: true });
                if (rCfg && window.FWWebEx && window.FWWebEx.Report && typeof window.FWWebEx.Report.openCarousel === 'function') {
                    return window.FWWebEx.Report.openCarousel(rCfg);
                }
                return openPresentationCarousel(id);
            }
            if (mode === 'carousel-html') {
                const rCfg = buildReportConfig(id, { slidesOnly: true });
                if (rCfg && window.FWWebEx && window.FWWebEx.Report && typeof window.FWWebEx.Report.exportCarouselHtml === 'function') {
                    return window.FWWebEx.Report.exportCarouselHtml(rCfg);
                }
                return exportCarouselHtml(id);
            }
            const rptCfg = buildReportConfig(id);
            if (!rptCfg) return false;
            if (window.FWWebEx && window.FWWebEx.Report && typeof window.FWWebEx.Report.exportDirect === 'function') {
                return window.FWWebEx.Report.exportDirect(rptCfg, mode || 'preview');
            }
            showFeedback(id, false, 'M\u00f3dulo WebExReport indispon\u00edvel para exporta\u00e7\u00e3o.');
            return false;
        };
        const inst = instances[id];
        const total = inst && inst.cfg && Array.isArray(inst.cfg.data) ? inst.cfg.data.length : 0;
        const lbl = mode === 'carousel' ? 'Montando Carrossel Executivo...'
            : mode === 'carousel-html' ? 'Exportando Carrossel (.html)...'
            : mode === 'pdf' ? 'Gerando PDF do Dashboard...'
            : 'Gerando Relatorio / Exportacao...';
        if (window.FWWebEx && window.FWWebEx.Loading && typeof window.FWWebEx.Loading.runAsync === 'function') {
            window.FWWebEx.Loading.runAsync(lbl, total ? (total + ' registros') : '', execExport);
            return true;
        }
        return execExport();
    }

    function renderFiltersBar(id) {
        const inst = instances[id];
        const bar = document.getElementById(id + '_filters');
        if (!bar || !inst) return;
        const gDefs = Array.isArray(inst.cfg.globalFilters) ? inst.cfg.globalFilters : [];
        let html = '';
        gDefs.forEach(function(f){
            const vals = Array.from(new Set((inst.cfg.data || []).map(function(r){
                return decodeEntities(r && r[f.field] != null ? r[f.field] : '').trim();
            }).filter(Boolean))).sort();
            const cur = inst.globalFilters[f.field] || '';
            html += '<select class="form-select form-select-sm" aria-label="' + esc(decodeEntities(f.label)) + '" title="' + esc(decodeEntities(f.label)) + '" data-dash-gflt="' + esc(f.field) + '">'
                + '<option value="">' + esc(decodeEntities(f.label)) + ': Todos</option>';
            vals.forEach(function(v){
                html += '<option value="' + esc(v) + '"' + (cur === v ? ' selected' : '') + '>' + esc(v) + '</option>';
            });
            html += '</select>';
        });
        html += '<input id="' + esc(id + '_search') + '" type="search" class="form-control form-control-sm ms-auto" placeholder="Pesquisar no dashboard..." aria-label="Pesquisar no dashboard" value="' + esc(inst.query) + '">';
        bar.innerHTML = html;
    }

    function renderActiveChips(id, filteredCount, totalCount) {
        const inst = instances[id];
        const bar = document.getElementById(id + '_activebar');
        const meta = document.getElementById(id + '_meta');
        if (meta) meta.textContent = filteredCount + ' de ' + totalCount + ' registros';
        if (!bar || !inst) return;
        const chips = [];
        Object.keys(inst.globalFilters).forEach(function(k){
            chips.push({ kind: 'global', field: k, val: inst.globalFilters[k] });
        });
        Object.keys(inst.crossFilters).forEach(function(k){
            chips.push({ kind: 'cross', field: k, val: inst.crossFilters[k] });
        });
        if (inst.query.trim()) {
            chips.push({ kind: 'query', field: 'Busca', val: inst.query.trim() });
        }
        if (!chips.length) {
            bar.classList.remove('has-filters');
            bar.innerHTML = '';
            return;
        }
        bar.classList.add('has-filters');
        let html = '<span class="fw-semibold text-body-secondary me-1">Filtros ativos:</span>';
        chips.forEach(function(c){
            html += '<span class="fwwebex-dash-chip">' + esc(c.field + ': ' + c.val)
                + ' <button type="button" aria-label="Remover filtro" title="Remover filtro" data-dash-rm-kind="' + esc(c.kind) + '" data-dash-rm-field="' + esc(c.field) + '">&times;</button></span>';
        });
        html += '<button type="button" class="btn btn-sm btn-link text-decoration-none p-0 ms-2" aria-label="Limpar todos os filtros" title="Limpar todos os filtros" data-dash-clear-all="1">Limpar tudo</button>';
        bar.innerHTML = html;
    }

    function renderMenus(id) {
        const inst = instances[id];
        const wMenu = document.getElementById(id + '_widgets_menu');
        if (wMenu && inst) {
            let h = '';
            (inst.cfg.widgets || []).forEach(function(w){
                const checked = !inst.hidden.has(w.id);
                h += '<li><button type="button" class="dropdown-item small d-flex align-items-center gap-2" aria-label="Alternar widget" title="Alternar widget" data-dash-toggle-w="' + esc(w.id) + '">'
                    + '<span>' + (checked ? '&#9745;' : '&#9744;') + '</span><span>' + esc(decodeEntities(w.title)) + '</span></button></li>';
            });
            wMenu.innerHTML = h;
        }
        const pMenu = document.getElementById(id + '_presets_menu');
        if (pMenu && inst) {
            let h = '';
            (inst.cfg.presets || []).forEach(function(p, idx){
                h += '<li><button type="button" class="dropdown-item small" aria-label="Aplicar preset" title="Aplicar preset" data-dash-preset="' + idx + '">' + esc(decodeEntities(p.label)) + '</button></li>';
            });
            if (h) h += '<li><hr class="dropdown-divider"></li>';
            h += '<li><button type="button" class="dropdown-item small text-danger" aria-label="Restaurar layout padrao" title="Restaurar layout padrao" data-dash-reset="1">Restaurar padr\u00e3o</button></li>';
            pMenu.innerHTML = h;
        }
    }

    function render(id) {
        const inst = instances[id];
        if (!inst) return;
        const gridEl = document.getElementById(id + '_grid');
        const totalRows = Array.isArray(inst.cfg.data) ? inst.cfg.data : [];
        const filteredRows = filterData(totalRows, inst.globalFilters, inst.crossFilters, inst.query, null);
        inst.lastFiltered = filteredRows;

        renderActiveChips(id, filteredRows.length, totalRows.length);
        renderMenus(id);

        if (!gridEl) return;
        const widgetMap = {};
        (inst.cfg.widgets || []).forEach(function(w){ widgetMap[w.id] = w; });

        let html = '<div class="row g-3">';
        inst.order.forEach(function(wid){
            if (inst.hidden.has(wid)) return;
            const w = widgetMap[wid];
            if (!w) return;
            const span = Number(inst.spans[wid] || w.colSpan || 6);
            const colCls = 'col-12 col-md-' + Math.min(12, Math.max(6, span)) + ' col-lg-' + span;
            let bodyHtml = '';
            let topAccent = '';
            let extraTools = '';
            const isKpi = w.kind === 'KPI';

            if (isKpi) {
                const val = aggregate(filteredRows, w.field, w.agg);
                const colorVar = 'var(--bs-' + esc(w.color || 'primary') + ')';
                topAccent = '<div class="fwwebex-dash-kpi-accent" style="background:' + colorVar + '"></div>';
                bodyHtml = '<div class="fwwebex-dash-kpi-val" style="color:' + colorVar + '">' + esc(formatValue(val, w.mask, w.agg)) + '</div>'
                    + (w.subtitle ? '<div class="fwwebex-dash-kpi-sub">' + esc(decodeEntities(w.subtitle)) + '</div>' : '');
            } else if (w.kind === 'CHART') {
                const chartRows = filterData(totalRows, inst.globalFilters, inst.crossFilters, inst.query, w.dimField);
                const series = buildSeries(chartRows, w.dimField, w.valField, w.agg, w.topN);
                const selVal = inst.crossFilters[w.dimField] || '';
                if (w.chartType === 'DONUT' || w.chartType === 'PIE') bodyHtml = renderDonutSvg(id, w, series, selVal);
                else if (w.chartType === 'LINE') bodyHtml = renderLineSvg(id, w, series, selVal);
                else bodyHtml = renderBarSvg(id, w, series, selVal);
            } else if (w.kind === 'TREE') {
                const mode = inst.treeViewMode[w.id] || 'tree';
                extraTools = '<button type="button" class="fwwebex-dash-w-pillbtn' + (mode === 'tree' ? ' active' : '') + '" aria-label="Modo arvore" title="Modo arvore" data-dash-tmode="' + esc(wid) + '" data-dash-mode="tree">\u00c1rvore</button>'
                    + '<button type="button" class="fwwebex-dash-w-pillbtn' + (mode === 'table' ? ' active' : '') + '" aria-label="Modo tabela" title="Modo tabela" data-dash-tmode="' + esc(wid) + '" data-dash-mode="table">Tabela</button>'
                    + (mode === 'tree'
                        ? '<button type="button" class="fwwebex-dash-w-pillbtn" aria-label="Expandir tudo" title="Expandir tudo" data-dash-texp="' + esc(wid) + '" data-dash-exp="1">Expandir</button>'
                          + '<button type="button" class="fwwebex-dash-w-pillbtn" aria-label="Recolher tudo" title="Recolher tudo" data-dash-texp="' + esc(wid) + '" data-dash-exp="0">Recolher</button>'
                        : '');
                bodyHtml = renderTreeWidget(inst, w, filteredRows);
            } else if (w.kind === 'TABLE') {
                bodyHtml = renderTableWidget(inst, w, filteredRows);
            }

            const editTools = inst.cfg.editable
                ? '<div class="fwwebex-dash-w-tools">'
                    + '<button type="button" class="fwwebex-dash-w-btn" aria-label="Diminuir largura" title="Diminuir largura" data-dash-resize="' + esc(wid) + '" data-dash-delta="-1">&minus;</button>'
                    + '<button type="button" class="fwwebex-dash-w-btn" aria-label="Aumentar largura" title="Aumentar largura" data-dash-resize="' + esc(wid) + '" data-dash-delta="1">+</button>'
                    + '<button type="button" class="fwwebex-dash-w-btn" aria-label="Ocultar widget" title="Ocultar widget" data-dash-toggle-w="' + esc(wid) + '">&times;</button>'
                    + '</div>'
                : '';

            html += '<div class="' + colCls + '" data-dash-card="' + esc(wid) + '">'
                + '<div class="fwwebex-dash-widget" draggable="' + (inst.cfg.editable ? 'true' : 'false') + '" data-dash-widget="' + esc(wid) + '">'
                + topAccent
                + '<div class="fwwebex-dash-w-hdr">'
                + '<div class="fwwebex-dash-w-title' + (isKpi ? ' fwwebex-dash-w-title-kpi' : '') + '">'
                + (inst.cfg.editable ? '<span class="fwwebex-dash-drag" title="Arraste para reordenar">&#8942;&#8942;</span>' : '')
                + '<span>' + esc(decodeEntities(w.title)) + '</span></div>'
                + '<div class="d-flex align-items-center gap-1">' + extraTools + editTools + '</div>'
                + '</div>'
                + '<div class="fwwebex-dash-w-body">' + bodyHtml + '</div>'
                + '</div></div>';
        });
        html += '</div>';
        gridEl.innerHTML = html;
    }

    function mount(cfg) {
        if (!cfg || !cfg.id) return;
        ensureDashboardStyle(cfg && cfg.css ? cfg.css : '');
        const id = cfg.id;
        const root = document.getElementById(id);
        if (instances[id] && root && root.__dashMounted === true) return;
        if (root) root.__dashMounted = true;

        const widgets = Array.isArray(cfg.widgets) ? cfg.widgets : [];
        const spans = {};
        widgets.forEach(function(w){ spans[w.id] = Number(w.colSpan || 6); });

        instances[id] = {
            cfg: cfg,
            order: widgets.map(function(w){ return w.id; }),
            spans: spans,
            hidden: new Set(),
            globalFilters: {},
            crossFilters: {},
            query: '',
            tableSorts: {},
            treeExpanded: {},
            treeViewMode: {},
            lastFiltered: []
        };
        loadLayout(id);
        renderFiltersBar(id);
        render(id);

        if (!root) return;
        let dragSrcId = null;

        root.addEventListener('change', function(ev){
            const sel = ev.target && ev.target.closest ? ev.target.closest('[data-dash-gflt]') : null;
            if (sel) setGlobalFilter(id, sel.getAttribute('data-dash-gflt'), sel.value);
        });
        root.addEventListener('input', function(ev){
            if (ev.target && ev.target.id === id + '_search') setSearch(id, ev.target.value);
        });
        root.addEventListener('click', function(ev){
            const t = ev.target;
            if (!t || !t.closest) return;
            const cf = t.closest('[data-dash-cf-field]');
            if (cf) {
                toggleCrossFilter(id, cf.getAttribute('data-dash-cf-field'), cf.getAttribute('data-dash-cf-val'));
                return;
            }
            const tNode = t.closest('[data-dash-tree-w]');
            if (tNode) {
                toggleTreeNode(id, tNode.getAttribute('data-dash-tree-w'), tNode.getAttribute('data-dash-tree-key'));
                return;
            }
            const tExp = t.closest('[data-dash-texp]');
            if (tExp) {
                expandAllTree(id, tExp.getAttribute('data-dash-texp'), tExp.getAttribute('data-dash-exp') === '1');
                return;
            }
            const tMode = t.closest('[data-dash-tmode]');
            if (tMode) {
                toggleTreeViewMode(id, tMode.getAttribute('data-dash-tmode'), tMode.getAttribute('data-dash-mode'));
                return;
            }
            const rm = t.closest('[data-dash-rm-kind]');
            if (rm) {
                const kind = rm.getAttribute('data-dash-rm-kind');
                const f = rm.getAttribute('data-dash-rm-field');
                if (kind === 'global') { delete instances[id].globalFilters[f]; renderFiltersBar(id); }
                else if (kind === 'cross') delete instances[id].crossFilters[f];
                else if (kind === 'query') { instances[id].query = ''; const sEl = document.getElementById(id + '_search'); if (sEl) sEl.value = ''; }
                render(id);
                return;
            }
            if (t.closest('[data-dash-clear-all]')) {
                clearFilters(id);
                renderFiltersBar(id);
                return;
            }
            const rsz = t.closest('[data-dash-resize]');
            if (rsz) {
                resizeWidget(id, rsz.getAttribute('data-dash-resize'), Number(rsz.getAttribute('data-dash-delta') || 0));
                return;
            }
            const tw = t.closest('[data-dash-toggle-w]');
            if (tw) {
                toggleWidgetVisibility(id, tw.getAttribute('data-dash-toggle-w'));
                return;
            }
            const pr = t.closest('[data-dash-preset]');
            if (pr) {
                applyPreset(id, Number(pr.getAttribute('data-dash-preset') || 0));
                return;
            }
            if (t.closest('[data-dash-reset]')) {
                resetLayout(id);
                return;
            }
            const exp = t.closest('[data-dash-export]');
            if (exp) {
                exportDashboard(id, exp.getAttribute('data-dash-export'));
                return;
            }
            const srt = t.closest('[data-dash-sort-w]');
            if (srt) {
                const wid = srt.getAttribute('data-dash-sort-w');
                const f = srt.getAttribute('data-dash-sort-f');
                const cur = instances[id].tableSorts[wid];
                instances[id].tableSorts[wid] = (cur && cur.field === f && cur.dir === 'asc')
                    ? { field: f, dir: 'desc' }
                    : { field: f, dir: 'asc' };
                render(id);
                return;
            }
            const dashTd = t.closest('.fwwebex-dash-tbl tbody td');
            if (dashTd) {
                activateDashCell(dashTd, { focus: true, scroll: true });
            }
            const rowTr = t.closest('[data-dash-row-w]');
            if (rowTr) {
                const wid = rowTr.getAttribute('data-dash-row-w');
                const rIdx = Number(rowTr.getAttribute('data-dash-row-idx') || 0);
                const row = (instances[id].lastFiltered || [])[rIdx] || {};
                sendAction(id, 'ROW_CLICK', { widgetId: wid, row: row, crossFilters: instances[id].crossFilters }).then(function(res){
                    if (res && res.message) showFeedback(id, !!res.ok, res.message);
                });
            }
        });
        function activateDashCell(td, opts) {
            if (!td) return;
            const o = opts || {};
            const tb = td.closest ? td.closest('tbody') : null;
            if (tb) {
                tb.querySelectorAll('td.fwwebex-dash-cell-selected').forEach(function(el){
                    el.classList.remove('fwwebex-dash-cell-selected');
                    if (el.removeAttribute) el.removeAttribute('tabindex');
                });
                tb.querySelectorAll('tr.fwwebex-dash-row-selected').forEach(function(rEl){
                    rEl.classList.remove('fwwebex-dash-row-selected');
                });
            }
            const tr = td.parentElement || (td.closest ? td.closest('tr') : null);
            if (tr && tr.classList) tr.classList.add('fwwebex-dash-row-selected');
            if (td.classList) td.classList.add('fwwebex-dash-cell-selected');
            if (td.setAttribute) td.setAttribute('tabindex', '0');
            if (o.focus !== false && typeof td.focus === 'function') {
                try { td.focus({ preventScroll: true }); } catch (_e) { td.focus(); }
            }
            if (o.scroll !== false && typeof td.scrollIntoView === 'function') {
                try { td.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (_e2) { td.scrollIntoView(false); }
            }
        }
        root.addEventListener('keydown', function(ev){
            const curTd = ev.target && ev.target.closest ? ev.target.closest('.fwwebex-dash-tbl tbody td') : null;
            if (!curTd) return;
            const tb = curTd.closest ? curTd.closest('tbody') : null;
            const curTr = curTd.parentElement || (curTd.closest ? curTd.closest('tr') : null);
            if (!tb || !curTr) return;
            const rows = Array.prototype.slice.call(tb.querySelectorAll('tr')).filter(function(r){
                return r.children && r.children.length > 0;
            });
            const rowIdx = rows.indexOf(curTr);
            const cells = Array.prototype.slice.call(curTr.children || []);
            const colIdx = cells.indexOf(curTd);
            if (rowIdx < 0 || colIdx < 0) return;

            if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'c' || ev.key === 'C')) {
                const selTxt = (typeof window !== 'undefined' && window.getSelection) ? String(window.getSelection()).trim() : '';
                if (!selTxt) {
                    const txt = String(curTd.textContent || '').trim();
                    if (txt && typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                        try { navigator.clipboard.writeText(txt); } catch (_cp) {}
                    }
                }
                return;
            }

            let tRow = rowIdx;
            let tCol = colIdx;
            if (ev.key === 'ArrowRight') tCol = Math.min(cells.length - 1, colIdx + 1);
            else if (ev.key === 'ArrowLeft') tCol = Math.max(0, colIdx - 1);
            else if (ev.key === 'ArrowDown') tRow = Math.min(rows.length - 1, rowIdx + 1);
            else if (ev.key === 'ArrowUp') tRow = Math.max(0, rowIdx - 1);
            else if (ev.key === 'Home') { tCol = 0; if (ev.ctrlKey) tRow = 0; }
            else if (ev.key === 'End') {
                if (ev.ctrlKey) tRow = rows.length - 1;
                const endCells = Array.prototype.slice.call((rows[tRow] && rows[tRow].children) || []);
                tCol = Math.max(0, endCells.length - 1);
            } else {
                return;
            }
            if (ev.preventDefault) ev.preventDefault();
            const nTr = rows[tRow];
            if (!nTr) return;
            const nCells = Array.prototype.slice.call(nTr.children || []);
            const nTd = nCells[Math.min(tCol, Math.max(0, nCells.length - 1))];
            if (nTd) activateDashCell(nTd, { focus: true, scroll: true });
        });
        function activateTreeCell(cellEl, opts) {
            if (!cellEl) return;
            const o = opts || {};
            const treeEl = cellEl.closest ? cellEl.closest('.fwwebex-dash-tree') : null;
            if (treeEl) {
                treeEl.querySelectorAll('[data-dash-tree-cell].fwwebex-dash-tree-cell-selected').forEach(function(el){
                    el.classList.remove('fwwebex-dash-tree-cell-selected');
                    if (el.removeAttribute) el.removeAttribute('tabindex');
                });
                treeEl.querySelectorAll('.fwwebex-dash-tree-item-selected').forEach(function(rEl){
                    rEl.classList.remove('fwwebex-dash-tree-item-selected');
                });
            }
            const itemEl = cellEl.closest ? cellEl.closest('.fwwebex-dash-tree-row, .fwwebex-dash-tree-leaf') : null;
            if (itemEl && itemEl.classList) itemEl.classList.add('fwwebex-dash-tree-item-selected');
            if (cellEl.classList) cellEl.classList.add('fwwebex-dash-tree-cell-selected');
            if (cellEl.setAttribute) cellEl.setAttribute('tabindex', '0');
            if (o.focus !== false && typeof cellEl.focus === 'function') {
                try { cellEl.focus({ preventScroll: true }); } catch (_e) { cellEl.focus(); }
            }
            if (o.scroll !== false && typeof cellEl.scrollIntoView === 'function') {
                try { cellEl.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (_e2) { cellEl.scrollIntoView(false); }
            }
        }
        root.addEventListener('click', function(ev){
            const tCell = ev.target && ev.target.closest ? ev.target.closest('.fwwebex-dash-tree [data-dash-tree-cell]') : null;
            if (tCell) activateTreeCell(tCell, { focus: true, scroll: true });
        });
        root.addEventListener('keydown', function(ev){
            const curCell = ev.target && ev.target.closest ? ev.target.closest('.fwwebex-dash-tree [data-dash-tree-cell]') : null;
            if (!curCell) return;
            const treeEl = curCell.closest ? curCell.closest('.fwwebex-dash-tree') : null;
            const curItem = curCell.closest ? curCell.closest('.fwwebex-dash-tree-row, .fwwebex-dash-tree-leaf') : null;
            if (!treeEl || !curItem) return;
            if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'c' || ev.key === 'C')) {
                const selTxt = (typeof window !== 'undefined' && window.getSelection) ? String(window.getSelection()).trim() : '';
                if (!selTxt) {
                    const txt = String(curCell.textContent || '').trim();
                    if (txt && typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                        try { navigator.clipboard.writeText(txt); } catch (_cp) {}
                    }
                }
                return;
            }
            const items = Array.prototype.slice.call(treeEl.querySelectorAll('.fwwebex-dash-tree-row, .fwwebex-dash-tree-leaf'));
            const itemIdx = items.indexOf(curItem);
            const cells = Array.prototype.slice.call(curItem.querySelectorAll('[data-dash-tree-cell]'));
            const colIdx = cells.indexOf(curCell);
            if (itemIdx < 0 || colIdx < 0) return;
            if ((ev.key === 'Enter' || ev.key === ' ') && curItem.classList.contains('fwwebex-dash-tree-row')) {
                const tw = curItem.getAttribute('data-dash-tree-w');
                const tk = curItem.getAttribute('data-dash-tree-key');
                if (tw && tk) {
                    if (ev.preventDefault) ev.preventDefault();
                    toggleTreeNode(id, tw, tk);
                    return;
                }
            }
            let tItem = itemIdx;
            let tCol = colIdx;
            if (ev.key === 'ArrowRight') {
                if (colIdx < cells.length - 1) tCol = colIdx + 1;
                else if (curItem.classList.contains('fwwebex-dash-tree-row')) {
                    const chev = curItem.querySelector('.fwwebex-dash-tree-chev');
                    if (chev && !chev.classList.contains('open')) {
                        if (ev.preventDefault) ev.preventDefault();
                        toggleTreeNode(id, curItem.getAttribute('data-dash-tree-w'), curItem.getAttribute('data-dash-tree-key'));
                        return;
                    }
                }
            } else if (ev.key === 'ArrowLeft') {
                if (colIdx > 0) tCol = colIdx - 1;
                else if (curItem.classList.contains('fwwebex-dash-tree-row')) {
                    const chev = curItem.querySelector('.fwwebex-dash-tree-chev');
                    if (chev && chev.classList.contains('open')) {
                        if (ev.preventDefault) ev.preventDefault();
                        toggleTreeNode(id, curItem.getAttribute('data-dash-tree-w'), curItem.getAttribute('data-dash-tree-key'));
                        return;
                    }
                }
            } else if (ev.key === 'ArrowDown') tItem = Math.min(items.length - 1, itemIdx + 1);
            else if (ev.key === 'ArrowUp') tItem = Math.max(0, itemIdx - 1);
            else if (ev.key === 'Home') { tCol = 0; if (ev.ctrlKey) tItem = 0; }
            else if (ev.key === 'End') {
                if (ev.ctrlKey) tItem = items.length - 1;
                const endCells = Array.prototype.slice.call((items[tItem] && items[tItem].querySelectorAll('[data-dash-tree-cell]')) || []);
                tCol = Math.max(0, endCells.length - 1);
            } else {
                return;
            }
            if (ev.preventDefault) ev.preventDefault();
            const nItem = items[tItem];
            if (!nItem) return;
            const nCells = Array.prototype.slice.call(nItem.querySelectorAll('[data-dash-tree-cell]'));
            const nCell = nCells[Math.min(tCol, Math.max(0, nCells.length - 1))];
            if (nCell) activateTreeCell(nCell, { focus: true, scroll: true });
        });
        root.addEventListener('dragstart', function(ev){
            const w = ev.target && ev.target.closest ? ev.target.closest('[data-dash-widget]') : null;
            if (!w) return;
            dragSrcId = w.getAttribute('data-dash-widget');
            w.classList.add('is-dragging');
        });
        root.addEventListener('dragend', function(ev){
            const w = ev.target && ev.target.closest ? ev.target.closest('[data-dash-widget]') : null;
            if (w) w.classList.remove('is-dragging');
            dragSrcId = null;
        });
        root.addEventListener('dragover', function(ev){
            const w = ev.target && ev.target.closest ? ev.target.closest('[data-dash-widget]') : null;
            if (!w || !dragSrcId) return;
            ev.preventDefault();
            w.classList.add('drag-over');
        });
        root.addEventListener('dragleave', function(ev){
            const w = ev.target && ev.target.closest ? ev.target.closest('[data-dash-widget]') : null;
            if (w) w.classList.remove('drag-over');
        });
        root.addEventListener('drop', function(ev){
            const w = ev.target && ev.target.closest ? ev.target.closest('[data-dash-widget]') : null;
            if (!w || !dragSrcId) return;
            ev.preventDefault();
            w.classList.remove('drag-over');
            const targetId = w.getAttribute('data-dash-widget');
            moveWidget(id, dragSrcId, targetId);
        });
    }

    window.FWWebEx.Dashboard = {
        mount: mount,
        render: render,
        aggregate: aggregate,
        filterData: filterData,
        buildSeries: buildSeries,
        buildTreeNodes: buildTreeNodes,
        formatValue: formatValue,
        formatCompact: formatCompact,
        toggleCrossFilter: toggleCrossFilter,
        setGlobalFilter: setGlobalFilter,
        setSearch: setSearch,
        clearFilters: clearFilters,
        resizeWidget: resizeWidget,
        moveWidget: moveWidget,
        toggleWidgetVisibility: toggleWidgetVisibility,
        toggleTreeNode: toggleTreeNode,
        expandAllTree: expandAllTree,
        toggleTreeViewMode: toggleTreeViewMode,
        applyPreset: applyPreset,
        resetLayout: resetLayout,
        saveLayout: saveLayout,
        buildReportConfig: buildReportConfig,
        buildPresentationSlides: buildPresentationSlides,
        buildCarouselHtml: buildCarouselHtml,
        exportCarouselHtml: exportCarouselHtml,
        openPresentationCarousel: openPresentationCarousel,
        exportDashboard: exportDashboard,
        sendAction: sendAction,
        decodeEntities: decodeEntities
    };
})();
