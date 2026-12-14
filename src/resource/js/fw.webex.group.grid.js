/*
 * FWWebEx :: WebExGroupGrid Runtime (Fase 17)
 * Compilar no RPO como resource: fw.webex.group.grid.js
 * Released to Public Domain.
 */
window.FWWebEx = window.FWWebEx || {};
window.FWWebEx.GroupGrid = window.FWWebEx.GroupGrid || (function(){
    const instances = {};
    const AGG_CYCLE = ['SUM', 'AVG', 'MIN', 'MAX', 'COUNT'];
    const entityMap = {
        aacute:'\u00e1', Aacute:'\u00c1', agrave:'\u00e0', Agrave:'\u00c0', acirc:'\u00e2', Acirc:'\u00c2', atilde:'\u00e3', Atilde:'\u00c3',
        eacute:'\u00e9', Eacute:'\u00c9', ecirc:'\u00ea', Ecirc:'\u00ca', iacute:'\u00ed', Iacute:'\u00cd',
        oacute:'\u00f3', Oacute:'\u00d3', ocirc:'\u00f4', Ocirc:'\u00d4', otilde:'\u00f5', Otilde:'\u00d5',
        uacute:'\u00fa', Uacute:'\u00da', ccedil:'\u00e7', Ccedil:'\u00c7', amp:'&', lt:'<', gt:'>', quot:'"', nbsp:' ', bull:'\u2022'
    };
    function decodeEntities(v){
        const s = String(v == null ? '' : v);
        if (s.indexOf('&') === -1) return s;
        return s.replace(/&([a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);/g, function(m, code){
            if (entityMap[code]) return entityMap[code];
            if (code.charAt(0) === '#') {
                const n = code.charAt(1) === 'x' || code.charAt(1) === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
                if (!isNaN(n)) return String.fromCharCode(n);
            }
            return m;
        });
    }
    function esc(v){ if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(v);
        return decodeEntities(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }
    function toNum(v){
        if (typeof v === 'number') return isFinite(v) ? v : 0;
        const s = String(v == null ? '' : v).trim().replace(/^R\$\s*/i, '').replace(/%$/, '').trim();
        if (!s) return 0;
        const norm = (s.indexOf(',') > -1 && s.indexOf('.') > -1)
            ? s.replace(/\./g, '').replace(',', '.')
            : (s.indexOf(',') > -1 ? s.replace(',', '.') : s);
        const n = Number(norm);
        return isFinite(n) ? n : 0;
    }
    function effectiveAgg(inst, col){
        if (!col) return '';
        if (inst && inst.aggOverrides && inst.aggOverrides[col.field] !== undefined) {
            return String(inst.aggOverrides[col.field] || '').toUpperCase();
        }
        return String(col.agg || '').toUpperCase();
    }
    function visibleColumns(inst){
        const cols = (inst && inst.cfg && inst.cfg.columns) || [];
        const hidden = (inst && inst.hiddenCols) || new Set();
        const vis = cols.filter(function(c){ return !hidden.has(c.field); });
        return vis.length ? vis : cols.slice(0, 1);
    }
    function formatValue(val, col, aggOverride){
        const mask = String((col && col.mask) || '');
        const typ = String((col && col.type) || 'C').toUpperCase();
        if (aggOverride === 'COUNT') {
            return Math.round(toNum(val)).toLocaleString('pt-BR');
        }
        if (typ === 'N' || mask) {
            const n = toNum(val);
            if (mask.indexOf('R$') === 0) {
                return 'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            }
            if (mask === 'INT' || mask === '0') {
                return Math.round(n).toLocaleString('pt-BR');
            }
            if (mask.indexOf('%') > -1) {
                return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';
            }
            return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        }
        return decodeEntities(val);
    }
    function aggregateRows(rows, col, aggOverride){
        const agg = String(aggOverride !== undefined ? aggOverride : ((col && col.agg) || '')).toUpperCase();
        if (!agg) return null;
        if (agg === 'COUNT') return rows.length;
        if (!rows.length) return 0;
        const vals = rows.map(function(r){ return toNum(r[col.field]); });
        if (agg === 'SUM') return vals.reduce(function(a, b){ return a + b; }, 0);
        if (agg === 'AVG') return vals.reduce(function(a, b){ return a + b; }, 0) / vals.length;
        if (agg === 'MIN') return Math.min.apply(null, vals);
        if (agg === 'MAX') return Math.max.apply(null, vals);
        return null;
    }
    function compareVals(a, b, isNum){
        if (isNum) return toNum(a) - toNum(b);
        return decodeEntities(a).localeCompare(decodeEntities(b), 'pt-BR', { numeric: true, sensitivity: 'base' });
    }
    function filterRows(rows, cols, query, colFilters){
        const q = String(query || '').trim().toLowerCase();
        const cf = colFilters || {};
        const cfKeys = Object.keys(cf).filter(function(k){ return cf[k] !== '' && cf[k] != null; });
        return rows.filter(function(r){
            for (let f = 0; f < cfKeys.length; f++) {
                const k = cfKeys[f];
                if (decodeEntities(r[k]) !== decodeEntities(cf[k])) return false;
            }
            if (!q) return true;
            for (let i = 0; i < cols.length; i++) {
                const v = decodeEntities(r[cols[i].field]).toLowerCase();
                if (v.indexOf(q) > -1) return true;
            }
            const keys = Object.keys(r || {});
            for (let k = 0; k < keys.length; k++) {
                const v2 = decodeEntities(r[keys[k]]).toLowerCase();
                if (v2.indexOf(q) > -1) return true;
            }
            return false;
        });
    }
    function buildGroupTree(rows, levels, cols, depth, parentKey, sortCfg, aggOverrides){
        const d = depth || 0;
        const pKey = parentKey || '';
        const sc = sortCfg || null;
        const ao = aggOverrides || {};
        if (!levels || d >= levels.length) {
            const list = rows.slice();
            if (sc && sc.field && sc.dir) {
                const sCol = cols.find(function(c){ return c.field === sc.field; });
                const isNum = !!(sCol && (String(sCol.type || '').toUpperCase() === 'N' || sCol.mask));
                const mul = sc.dir === 'desc' ? -1 : 1;
                list.sort(function(r1, r2){ return compareVals(r1[sc.field], r2[sc.field], isNum) * mul; });
            }
            return { isLeafList: true, rows: list };
        }
        const field = levels[d];
        const map = new Map();
        rows.forEach(function(r){
            const label = decodeEntities(r[field] != null && r[field] !== '' ? r[field] : '(Sem valor)');
            if (!map.has(label)) map.set(label, []);
            map.get(label).push(r);
        });
        const nodes = [];
        map.forEach(function(gRows, label){
            const key = pKey ? (pKey + '||' + d + ':' + label) : (d + ':' + label);
            const aggs = {};
            cols.forEach(function(c){
                const aType = ao[c.field] !== undefined ? ao[c.field] : c.agg;
                if (aType) aggs[c.field] = aggregateRows(gRows, c, aType);
            });
            nodes.push({
                key: key,
                depth: d,
                field: field,
                label: label,
                count: gRows.length,
                rows: gRows,
                aggs: aggs,
                children: buildGroupTree(gRows, levels, cols, d + 1, key, sc, ao)
            });
        });
        if (sc && sc.field && sc.dir) {
            const mul = sc.dir === 'desc' ? -1 : 1;
            const sCol = cols.find(function(c){ return c.field === sc.field; });
            const hasAgg = !!(sCol && (ao[sCol.field] !== undefined ? ao[sCol.field] : sCol.agg));
            nodes.sort(function(n1, n2){
                if (hasAgg && n1.aggs[sc.field] !== undefined && n2.aggs[sc.field] !== undefined) {
                    return (toNum(n1.aggs[sc.field]) - toNum(n2.aggs[sc.field])) * mul;
                }
                return compareVals(n1.label, n2.label, false) * mul;
            });
        }
        return { isLeafList: false, nodes: nodes };
    }
    function resolveLabel(cfg, field){
        const opts = cfg.groupOptions || [];
        for (let i = 0; i < opts.length; i++) {
            if (opts[i].field === field) return decodeEntities(opts[i].label || field);
        }
        const cols = cfg.columns || [];
        for (let i = 0; i < cols.length; i++) {
            if (cols[i].field === field) return decodeEntities(cols[i].label || field);
        }
        return field;
    }
    function isGroupableField(cfg, field){
        const opts = cfg.groupOptions || [];
        for (let i = 0; i < opts.length; i++) {
            if (opts[i].field === field) return true;
        }
        return false;
    }
    function storageKey(id){ return 'fwwebex_gg_state_' + id; }
    function saveState(id){
        const inst = instances[id];
        if (!inst || !inst.cfg.persistState) return;
        const payload = {
            levels: inst.levels,
            sort: inst.sort,
            hiddenCols: Array.from(inst.hiddenCols),
            aggOverrides: inst.aggOverrides,
            summaryOnly: inst.summaryOnly,
            pageSize: inst.pageSize
        };
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem(storageKey(id), JSON.stringify(payload));
            }
        } catch(_) {}
        if (window.FWWebEx && window.FWWebEx.StateStore && typeof window.FWWebEx.StateStore.save === 'function') {
            try { window.FWWebEx.StateStore.save((inst.cfg && inst.cfg.stateKey) || ('groupgrid:' + id), payload); } catch(_) {}
        }
    }
    function loadState(id){
        const inst = instances[id];
        if (!inst || !inst.cfg.persistState) return;
        try {
            if (typeof localStorage === 'undefined') return;
            const raw = localStorage.getItem(storageKey(id));
            if (!raw) return;
            const st = JSON.parse(raw);
            if (!st || typeof st !== 'object') return;
            if (Array.isArray(st.levels)) inst.levels = st.levels.slice();
            if (st.sort && typeof st.sort === 'object') inst.sort = st.sort;
            if (Array.isArray(st.hiddenCols)) inst.hiddenCols = new Set(st.hiddenCols);
            if (st.aggOverrides && typeof st.aggOverrides === 'object') inst.aggOverrides = Object.assign({}, st.aggOverrides);
            if (typeof st.summaryOnly === 'boolean') inst.summaryOnly = st.summaryOnly;
            if (typeof st.pageSize === 'number' && st.pageSize >= 0) inst.pageSize = st.pageSize;
        } catch(_) {}
    }
    function clearSavedState(id){
        try {
            if (typeof localStorage !== 'undefined') localStorage.removeItem(storageKey(id));
            if (window.FWWebEx && window.FWWebEx.StateStore && typeof window.FWWebEx.StateStore.remove === 'function') window.FWWebEx.StateStore.remove((instances[id] && instances[id].cfg && instances[id].cfg.stateKey) || ('groupgrid:' + id));
        } catch(_) {}
    }
    function showFeedback(id, ok, msg){
        if (window.FWWebEx && window.FWWebEx.MessageCenter && typeof window.FWWebEx.MessageCenter.record === 'function') {
            window.FWWebEx.MessageCenter.record({ level: ok ? 'success' : 'danger', message: decodeEntities(msg), source: 'WebExGroupGrid' });
        }
        const fb = document.getElementById(id + '_feedback');
        if (!fb) return;
        fb.innerHTML = '<div class="alert alert-' + (ok ? 'success' : 'danger') + ' alert-dismissible fade show py-2 px-3 mb-0 small" role="alert">' +
            esc(msg) + '<button type="button" class="btn-close btn-sm" data-bs-dismiss="alert" aria-label="Fechar"></button></div>';
    }
    function openDetailModal(title, bodyHtml){
        if (!document || !document.body) return;
        let modalEl = document.getElementById('fwwebex_gg_detail_modal');
        if (!modalEl) {
            modalEl = document.createElement('div');
            modalEl.id = 'fwwebex_gg_detail_modal';
            modalEl.className = 'modal fade fwwebex-modal';
            modalEl.setAttribute('tabindex', '-1');
            modalEl.setAttribute('aria-hidden', 'true');
            modalEl.setAttribute('data-fwwebex-draggable', 'true');
            modalEl.setAttribute('data-fwwebex-expandable', 'true');
            document.body.appendChild(modalEl);
        }
        modalEl.innerHTML =
            '<div class="modal-dialog modal-lg modal-dialog-scrollable">' +
              '<div class="modal-content bg-body text-body border" style="resize:both;overflow:hidden;min-width:420px;min-height:260px;">' +
                '<div class="modal-header py-2 d-flex justify-content-between align-items-center gap-2" style="cursor:move;user-select:none;">' +
                  '<h6 class="modal-title mb-0 fw-semibold">' + esc(title || 'Detalhes') + '</h6>' +
                  '<div class="d-flex align-items-center gap-1">' +
                    '<button type="button" class="btn btn-sm btn-link p-1 fwwebex-modal-expand-btn" data-fwwebex-modal-expand="true" aria-label="Expandir" title="Expandir">&#x26F6;</button>' +
                    '<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Fechar"></button>' +
                  '</div>' +
                '</div>' +
                '<div class="modal-body small">' + bodyHtml + '</div>' +
              '</div>' +
            '</div>';
        const expBtn = modalEl.querySelector ? modalEl.querySelector('[data-fwwebex-modal-expand="true"]') : null;
        const dlgEl  = modalEl.querySelector ? modalEl.querySelector('.modal-dialog') : null;
        const hdrEl  = modalEl.querySelector ? modalEl.querySelector('.modal-header') : null;
        if (expBtn && dlgEl) {
            expBtn.addEventListener('click', function(){
                dlgEl.classList.toggle('modal-fullscreen');
                dlgEl.style.transform = '';
                const cnt = dlgEl.querySelector('.modal-content');
                if (cnt) { cnt.style.width = ''; cnt.style.height = ''; }
            });
        }
        if (hdrEl && dlgEl && !modalEl.__ggDragBound) {
            modalEl.__ggDragBound = true;
            let dx = 0, dy = 0, ox = 0, oy = 0, dragging = false;
            modalEl.addEventListener('mousedown', function(ev){
                const h = ev.target && ev.target.closest ? ev.target.closest('.modal-header') : null;
                if (!h || (ev.target.closest && ev.target.closest('button,.btn-close'))) return;
                const d = modalEl.querySelector('.modal-dialog');
                if (!d || d.classList.contains('modal-fullscreen')) return;
                dragging = true;
                ox = ev.clientX - dx;
                oy = ev.clientY - dy;
            });
            window.addEventListener('mousemove', function(ev){
                if (!dragging) return;
                dx = ev.clientX - ox;
                dy = ev.clientY - oy;
                const d = modalEl.querySelector('.modal-dialog');
                if (d) d.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
            });
            window.addEventListener('mouseup', function(){ dragging = false; });
        }
        if (window.bootstrap && window.bootstrap.Modal && typeof window.bootstrap.Modal.getOrCreateInstance === 'function') {
            window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
        }
    }
    function sendAction(id, actionId, payload){
        const bridge = window.FWWebEx && window.FWWebEx.TWebChannel;
        if (!bridge || typeof bridge.send !== 'function') {
            return Promise.resolve({ ok: false, message: 'Bridge TWebChannel indispon\u00edvel.' });
        }
        const reqId = 'gg_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
        const body = Object.assign({ id: reqId, targetId: id, gridId: id, actionId: actionId }, payload || {});
        return new Promise(function(resolve){
            let done = false;
            const timer = setTimeout(function(){
                if (done) return;
                done = true;
                if (off) off();
                resolve({ ok: false, message: 'Tempo esgotado na comunica\u00e7\u00e3o com o servidor.' });
            }, 30000);
            const off = typeof bridge.onAdvplToJs === 'function' ? bridge.onAdvplToJs(function(evt, raw){
                if (evt !== 'FWWEBEX_GROUPGRID_ACTION_RESULT') return;
                let res = null;
                try { res = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch(_) { return; }
                if (!res || (res.id && res.id !== reqId)) return;
                if (done) return;
                done = true;
                clearTimeout(timer);
                if (off) off();
                resolve(res);
            }) : null;
            bridge.send('FWWEBEX_GROUPGRID_ACTION', JSON.stringify(body));
        });
    }
    function dispatchActionResult(id, res){
        const inst = instances[id];
        if (!inst || !res) return;
        if (res.detailHtml) openDetailModal(res.detailTitle || 'Detalhes', res.detailHtml);
        if (res.message) showFeedback(id, !!res.ok, res.message);
        const targets = (Array.isArray(res.reloadTargets) ? res.reloadTargets : inst.cfg.reloadTargets) || [];
        if (targets.length && window.FWWebEx && window.FWWebEx.Browse && typeof window.FWWebEx.Browse.reloadTargets === 'function') {
            window.FWWebEx.Browse.reloadTargets(targets);
        }
    }
    function setLevels(id, newLevels){
        const inst = instances[id];
        if (!inst) return;
        inst.levels = Array.isArray(newLevels) ? newLevels.slice() : [];
        inst.page = 1;
        seedExpanded(id, inst.levels.length ? Number(inst.cfg.expandedDepth || 1) : 0);
        saveState(id);
        render(id);
    }
    function reorderLevel(id, fromIdx, toIdx){
        const inst = instances[id];
        if (!inst) return;
        if (fromIdx < 0 || toIdx < 0 || fromIdx >= inst.levels.length || toIdx >= inst.levels.length || fromIdx === toIdx) return;
        const moved = inst.levels.splice(fromIdx, 1)[0];
        inst.levels.splice(toIdx, 0, moved);
        inst.page = 1;
        seedExpanded(id, Number(inst.cfg.expandedDepth || 1));
        saveState(id);
        render(id);
    }
    function promoteGroupField(id, field){
        const inst = instances[id];
        if (!inst || !field) return;
        const pos = inst.levels.indexOf(field);
        if (pos === 0) return;
        if (pos > 0) inst.levels.splice(pos, 1);
        inst.levels.unshift(field);
        inst.page = 1;
        seedExpanded(id, 1);
        saveState(id);
        render(id);
    }
    function toggleSort(id, field){
        const inst = instances[id];
        if (!inst || !field) return;
        if (!inst.sort || inst.sort.field !== field) {
            inst.sort = { field: field, dir: 'asc' };
        } else if (inst.sort.dir === 'asc') {
            inst.sort = { field: field, dir: 'desc' };
        } else {
            inst.sort = null;
        }
        inst.page = 1;
        saveState(id);
        render(id);
    }
    function setColumnVisibility(id, field, visible){
        const inst = instances[id];
        if (!inst || !field) return;
        const cols = inst.cfg.columns || [];
        if (visible) {
            inst.hiddenCols.delete(field);
        } else if (cols.length - inst.hiddenCols.size > 1) {
            inst.hiddenCols.add(field);
        }
        saveState(id);
        render(id);
    }
    function toggleColumnVisibility(id, field){
        const inst = instances[id];
        if (!inst || !field) return;
        setColumnVisibility(id, field, inst.hiddenCols.has(field));
    }
    function setColumnAgg(id, field, agg){
        const inst = instances[id];
        if (!inst || !field) return;
        inst.aggOverrides[field] = String(agg || '').toUpperCase();
        saveState(id);
        render(id);
    }
    function cycleColumnAgg(id, field){
        const inst = instances[id];
        if (!inst || !field) return;
        const col = (inst.cfg.columns || []).find(function(c){ return c.field === field; });
        const cur = effectiveAgg(inst, col);
        const idx = AGG_CYCLE.indexOf(cur);
        const next = AGG_CYCLE[(idx + 1) % AGG_CYCLE.length];
        setColumnAgg(id, field, next);
    }
    function setColumnFilter(id, field, value){
        const inst = instances[id];
        if (!inst || !field) return;
        if (!value) delete inst.colFilters[field];
        else inst.colFilters[field] = value;
        inst.page = 1;
        seedExpanded(id, Object.keys(inst.colFilters).length ? 99 : Number(inst.cfg.expandedDepth || 1));
        render(id);
    }
    function setSummaryOnly(id, flag){
        const inst = instances[id];
        if (!inst) return;
        inst.summaryOnly = !!flag;
        saveState(id);
        render(id);
    }
    function expandToLevel(id, depth){
        seedExpanded(id, Number(depth));
        render(id);
    }
    function setPage(id, page){
        const inst = instances[id];
        if (!inst) return;
        inst.page = Math.max(1, Number(page) || 1);
        render(id);
    }
    function setPageSize(id, size){
        const inst = instances[id];
        if (!inst) return;
        inst.pageSize = Math.max(0, Number(size) || 0);
        inst.page = 1;
        saveState(id);
        render(id);
    }
    function resetLayout(id){
        const inst = instances[id];
        if (!inst) return;
        clearSavedState(id);
        inst.levels = inst.initialLevels.slice();
        inst.sort = null;
        inst.hiddenCols = new Set();
        inst.aggOverrides = {};
        inst.colFilters = {};
        inst.summaryOnly = false;
        inst.page = 1;
        inst.pageSize = Number(inst.cfg.pageSize || 100);
        seedExpanded(id, Number(inst.cfg.expandedDepth || 1));
        render(id);
    }
    function toggleSelectRow(id, rowUid){
        const inst = instances[id];
        if (!inst) return;
        if (inst.selected.has(rowUid)) inst.selected.delete(rowUid);
        else inst.selected.add(rowUid);
        render(id);
    }
    function toggleSelectGroup(id, key){
        const inst = instances[id];
        if (!inst || !inst.nodeMap || !inst.nodeMap[key]) return;
        const rows = inst.nodeMap[key].rows || [];
        const allSelected = rows.length > 0 && rows.every(function(r){ return inst.selected.has(r.__gg_uid); });
        rows.forEach(function(r){
            if (allSelected) inst.selected.delete(r.__gg_uid);
            else inst.selected.add(r.__gg_uid);
        });
        render(id);
    }
    function toggleSelectAll(id){
        const inst = instances[id];
        if (!inst) return;
        const rows = inst.lastFiltered || [];
        const allSelected = rows.length > 0 && rows.every(function(r){ return inst.selected.has(r.__gg_uid); });
        rows.forEach(function(r){
            if (allSelected) inst.selected.delete(r.__gg_uid);
            else inst.selected.add(r.__gg_uid);
        });
        render(id);
    }
    function getSelectedRows(id){
        const inst = instances[id];
        if (!inst) return [];
        return (inst.cfg.data || []).filter(function(r){ return inst.selected.has(r.__gg_uid); });
    }
    function renderPresetsMenu(id){
        const inst = instances[id];
        const menuEl = document.getElementById(id + '_presets_menu');
        if (!inst || !menuEl) return;
        const presets = inst.cfg.groupPresets || [];
        let html = '';
        presets.forEach(function(p, idx){
            html += '<li><button type="button" class="dropdown-item small" data-gg-preset="' + idx + '">' + esc(p.label || ('Vis\u00e3o ' + (idx + 1))) + '</button></li>';
        });
        if (presets.length) html += '<li><hr class="dropdown-divider"></li>';
        html += '<li><button type="button" class="dropdown-item small" data-gg-preset-reset="1">Restaurar padr\u00e3o</button></li>';
        html += '<li><button type="button" class="dropdown-item small" data-gg-preset-clear="1">Sem agrupamento (lista plana)</button></li>';
        menuEl.innerHTML = html;
    }
    function renderColumnsMenu(id){
        const inst = instances[id];
        const menuEl = document.getElementById(id + '_cols_menu');
        if (!inst || !menuEl) return;
        const cols = inst.cfg.columns || [];
        let html = '<div class="small fw-semibold text-body-secondary mb-1">Colunas vis\u00edveis</div>';
        cols.forEach(function(c){
            const checked = !inst.hiddenCols.has(c.field) ? ' checked' : '';
            html += '<label class="form-check small mb-1" style="cursor:pointer;">' +
                '<input type="checkbox" class="form-check-input" data-gg-col-vis="' + esc(c.field) + '"' + checked + '>' +
                '<span class="form-check-label">' + esc(c.label || c.field) + '</span>' +
            '</label>';
        });
        menuEl.innerHTML = html;
    }
    function renderQuickFilters(id){
        const inst = instances[id];
        const qfEl = document.getElementById(id + '_qfilters');
        if (!inst || !qfEl) return;
        const qfs = (inst.cfg.quickFilters && inst.cfg.quickFilters.length)
            ? inst.cfg.quickFilters
            : (inst.cfg.columns || []).filter(function(c){ return c.badgeMap && typeof c.badgeMap === 'object'; }).map(function(c){ return { field: c.field, label: c.label }; });
        if (!qfs.length) {
            qfEl.className = 'd-none';
            qfEl.innerHTML = '';
            return;
        }
        qfEl.className = 'd-flex flex-wrap align-items-center gap-2 mb-2';
        let html = '';
        qfs.forEach(function(qf){
            const vals = [];
            const seen = new Set();
            (inst.cfg.data || []).forEach(function(r){
                const v = decodeEntities(r[qf.field]);
                if (v && !seen.has(v)) { seen.add(v); vals.push(v); }
            });
            if (!vals.length) return;
            const active = inst.colFilters[qf.field] || '';
            html += '<span class="small text-body-secondary fw-semibold">' + esc(qf.label || qf.field) + ':</span>';
            html += '<button type="button" class="btn btn-sm fwwebex-gg-qf-btn ' + (!active ? 'btn-primary' : 'btn-outline-secondary') + '" data-gg-qf-field="' + esc(qf.field) + '" data-gg-qf-val="">Todos</button>';
            vals.slice(0, 8).forEach(function(v){
                const isAct = active === v;
                html += '<button type="button" class="btn btn-sm fwwebex-gg-qf-btn ' + (isAct ? 'btn-primary' : 'btn-outline-secondary') + '" data-gg-qf-field="' + esc(qf.field) + '" data-gg-qf-val="' + esc(v) + '">' + esc(v) + '</button>';
            });
        });
        qfEl.innerHTML = html;
    }
    function renderBulkBar(id){
        const inst = instances[id];
        const barEl = document.getElementById(id + '_bulkbar');
        if (!inst || !barEl) return;
        const count = inst.selected.size;
        if (!inst.cfg.selection || count === 0) {
            barEl.className = 'd-none';
            barEl.innerHTML = '';
            return;
        }
        barEl.className = 'd-flex align-items-center justify-content-between flex-wrap gap-2 mb-2 px-2 py-1 rounded border fwwebex-gg-bulkbar';
        let html = '<span class="small fw-semibold">' + count + ' registro(s) selecionado(s)</span><div class="d-flex flex-wrap gap-1">';
        (inst.cfg.bulkActions || []).forEach(function(act){
            html += '<button type="button" class="btn btn-sm btn-' + esc(act.variant || 'primary') + ' py-0 px-2" data-gg-bulk-act="' + esc(act.id) + '">' + esc(act.label) + '</button>';
        });
        html += '<button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" data-gg-bulk-clear="1">Limpar sele\u00e7\u00e3o</button></div>';
        barEl.innerHTML = html;
    }
    function renderLevelButtons(id){
        const inst = instances[id];
        const lvlEl = document.getElementById(id + '_lvl_bar');
        if (!inst || !lvlEl) return;
        if (!inst.levels.length) {
            lvlEl.innerHTML = '';
            return;
        }
        let html = '';
        for (let i = 1; i <= inst.levels.length; i++) {
            html += '<button type="button" class="btn btn-sm btn-outline-secondary" data-gg-exp-lvl="' + i + '" title="Expandir at\u00e9 o n\u00edvel ' + i + '">N' + i + '</button>';
        }
        lvlEl.innerHTML = html;
    }
    function renderChips(id){
        const inst = instances[id];
        if (!inst) return;
        const chipsEl = document.getElementById(id + '_chips');
        const addSel = document.getElementById(id + '_add_grp');
        const sumBtn = document.getElementById(id + '_summary_btn');
        const levels = inst.levels;
        if (sumBtn) {
            sumBtn.className = inst.summaryOnly ? 'btn btn-sm btn-primary' : 'btn btn-sm btn-outline-secondary';
        }
        if (chipsEl) {
            let html = '<span class="small text-body-secondary fw-semibold">Agrupar por:</span>';
            if (!levels.length) {
                html += '<span class="small text-body-secondary fst-italic">Sem agrupamento (lista plana)</span>';
            } else {
                levels.forEach(function(fld, idx){
                    html += '<span class="fwwebex-gg-chip" draggable="true" data-gg-chip-idx="' + idx + '" title="Arraste para reordenar ou use as setas">' +
                        '<span class="fwwebex-gg-chip-grip" aria-hidden="true">&#8942;&#8942;</span>' +
                        '<span>' + (idx + 1) + '. ' + esc(resolveLabel(inst.cfg, fld)) + '</span>' +
                        (idx > 0 ? '<button type="button" data-gg-move="' + idx + '" data-gg-dir="-1" title="Subir n\u00edvel">&#9664;</button>' : '') +
                        (idx < levels.length - 1 ? '<button type="button" data-gg-move="' + idx + '" data-gg-dir="1" title="Descer n\u00edvel">&#9654;</button>' : '') +
                        '<button type="button" data-gg-remove="' + idx + '" title="Remover n\u00edvel">&times;</button>' +
                    '</span>';
                });
            }
            chipsEl.innerHTML = html;
        }
        if (addSel) {
            const avail = (inst.cfg.groupOptions || []).filter(function(o){ return levels.indexOf(o.field) === -1; });
            let optsHtml = '<option value="">+ Adicionar agrupamento...</option>';
            avail.forEach(function(o){
                optsHtml += '<option value="' + esc(o.field) + '">' + esc(o.label || o.field) + '</option>';
            });
            addSel.innerHTML = optsHtml;
            addSel.disabled = avail.length === 0;
        }
    }
    function renderBadgeOrValue(val, col){
        const raw = decodeEntities(val);
        if (col && col.badgeMap && typeof col.badgeMap === 'object') {
            const cls = col.badgeMap[raw] || col.badgeMap[raw.toUpperCase()];
            if (cls) return '<span class="badge ' + esc(cls) + '">' + esc(raw) + '</span>';
        }
        return esc(formatValue(val, col));
    }
    function renderPager(id, totalUnits, startIdx, endIdx, totalPages){
        const inst = instances[id];
        const pagerEl = document.getElementById(id + '_pager');
        if (!inst || !pagerEl) return;
        if (totalUnits === 0 || (inst.pageSize === 0 && totalUnits <= 100)) {
            pagerEl.className = 'd-none';
            pagerEl.innerHTML = '';
            return;
        }
        pagerEl.className = 'd-flex flex-wrap align-items-center justify-content-between gap-2 mt-2 pt-2 border-top small';
        const unitLabel = inst.levels.length ? 'grupos raiz' : 'registros';
        let html = '<span class="text-body-secondary">Exibindo ' + (startIdx + 1) + ' a ' + endIdx + ' de ' + totalUnits + ' ' + unitLabel + ' (' + inst.lastFiltered.length + ' registros filtrados)</span>';
        html += '<div class="d-flex align-items-center gap-2">';
        html += '<select class="form-select form-select-sm" style="width:auto;" data-gg-pagesize="1" aria-label="Itens por p\u00e1gina">';
        [50, 100, 250, 500, 0].forEach(function(sz){
            const sel = inst.pageSize === sz ? ' selected' : '';
            html += '<option value="' + sz + '"' + sel + '>' + (sz === 0 ? 'Todos' : (sz + ' / p\u00e1g')) + '</option>';
        });
        html += '</select>';
        if (totalPages > 1) {
            html += '<button type="button" class="btn btn-sm btn-outline-secondary" data-gg-page="' + (inst.page - 1) + '"' + (inst.page <= 1 ? ' disabled' : '') + '>Anterior</button>';
            html += '<span>P\u00e1g. ' + inst.page + ' / ' + totalPages + '</span>';
            html += '<button type="button" class="btn btn-sm btn-outline-secondary" data-gg-page="' + (inst.page + 1) + '"' + (inst.page >= totalPages ? ' disabled' : '') + '>Pr\u00f3xima</button>';
        }
        html += '</div>';
        pagerEl.innerHTML = html;
    }
    function buildTableHtml(id){
        const inst = instances[id];
        const cfg = inst.cfg;
        const allCols = cfg.columns || [];
        const cols = visibleColumns(inst);
        const rowActs = cfg.rowActions || [];
        const grpActs = cfg.groupActions || [];
        const hasActCol = rowActs.length > 0 || grpActs.length > 0;
        const hasSel = !!cfg.selection;
        const filtered = filterRows(cfg.data || [], allCols, inst.query, inst.colFilters);
        const tree = buildGroupTree(filtered, inst.levels, allCols, 0, '', inst.sort, inst.aggOverrides);
        inst.lastFiltered = filtered;
        inst.lastTree = tree;
        inst.nodeMap = {};

        const indexNodes = function(nl){
            if (!nl || nl.isLeafList) return;
            nl.nodes.forEach(function(nd){
                inst.nodeMap[nd.key] = nd;
                indexNodes(nd.children);
            });
        };
        indexNodes(tree);

        const totalUnits = tree.isLeafList ? tree.rows.length : tree.nodes.length;
        const ps = inst.pageSize > 0 ? inst.pageSize : Math.max(1, totalUnits);
        const totalPages = Math.max(1, Math.ceil(totalUnits / ps));
        if (inst.page > totalPages) inst.page = totalPages;
        const startIdx = (inst.page - 1) * ps;
        const endIdx = Math.min(totalUnits, startIdx + ps);
        const pagedTree = tree.isLeafList
            ? { isLeafList: true, rows: tree.rows.slice(startIdx, endIdx) }
            : { isLeafList: false, nodes: tree.nodes.slice(startIdx, endIdx) };

        renderPager(id, totalUnits, startIdx, endIdx, totalPages);

        const allChecked = filtered.length > 0 && filtered.every(function(r){ return inst.selected.has(r.__gg_uid); });
        let html = '<table class="fwwebex-gg-table"><thead><tr>';
        if (hasSel) {
            html += '<th class="text-center" style="width:1%;"><input type="checkbox" class="form-check-input" data-gg-sel-all="1"' + (allChecked ? ' checked' : '') + ' aria-label="Selecionar todos"></th>';
        }
        cols.forEach(function(c){
            const cls = c.align === 'right' ? 'text-end' : (c.align === 'center' ? 'text-center' : 'text-start');
            const isSorted = inst.sort && inst.sort.field === c.field;
            const sortInd = isSorted ? ('<span class="fwwebex-gg-sort-ind">' + (inst.sort.dir === 'asc' ? '&#9650;' : '&#9660;') + '</span>') : '';
            const curAgg = effectiveAgg(inst, c);
            const aggBtn = (String(c.type || '').toUpperCase() === 'N' || curAgg)
                ? '<button type="button" class="fwwebex-gg-th-agg" data-gg-col-agg="' + esc(c.field) + '" title="Alterar agrega\u00e7\u00e3o (SUM/AVG/MIN/MAX/COUNT)">' + esc(curAgg || 'SUM') + '</button>'
                : '';
            const grpBtn = isGroupableField(cfg, c.field)
                ? '<button type="button" class="fwwebex-gg-th-grp" data-gg-col-grp="' + esc(c.field) + '" title="Agrupar por ' + esc(c.label || c.field) + '">&#8862;</button>'
                : '';
            html += '<th class="' + cls + '"><span class="fwwebex-gg-th-sort" data-gg-sort="' + esc(c.field) + '" title="Ordenar por ' + esc(c.label || c.field) + '">' + esc(c.label || c.field) + sortInd + '</span>' + aggBtn + grpBtn + '</th>';
        });
        if (hasActCol) {
            html += '<th class="text-center" style="width:1%;white-space:nowrap;">A\u00e7\u00f5es</th>';
        }
        html += '</tr></thead><tbody>';

        const colSpanTotal = cols.length + (hasSel ? 1 : 0) + (hasActCol ? 1 : 0);
        if (!filtered.length) {
            html += '<tr><td colspan="' + colSpanTotal + '" class="text-center text-body-secondary py-4">Nenhum registro encontrado.</td></tr>';
        } else {
            const renderLeaf = function(row, idx, indentPx){
                const isSel = inst.selected.has(row.__gg_uid);
                html += '<tr class="fwwebex-gg-leaf-row">';
                if (hasSel) {
                    html += '<td class="text-center"><input type="checkbox" class="form-check-input" data-gg-sel-row="' + row.__gg_uid + '"' + (isSel ? ' checked' : '') + '></td>';
                }
                cols.forEach(function(c, cIdx){
                    const cls = c.align === 'right' ? 'text-end' : (c.align === 'center' ? 'text-center' : 'text-start');
                    const pad = (cIdx === 0 && indentPx > 0) ? (' style="padding-left:' + (indentPx + 18) + 'px;"') : '';
                    html += '<td class="' + cls + '"' + pad + '>' + renderBadgeOrValue(row[c.field], c) + '</td>';
                });
                if (hasActCol) {
                    html += '<td class="text-center" style="white-space:nowrap;">';
                    rowActs.forEach(function(act){
                        html += '<button type="button" class="btn btn-sm btn-' + esc(act.variant || 'outline-primary') + ' py-0 px-2 me-1" data-gg-row-act="' + esc(act.id) + '" data-gg-row-idx="' + idx + '">' + esc(act.label) + '</button>';
                    });
                    html += '</td>';
                }
                html += '</tr>';
            };
            const walk = function(nodeList){
                if (nodeList.isLeafList) {
                    if (inst.summaryOnly && inst.levels.length > 0) return;
                    const indent = inst.levels.length * 16;
                    nodeList.rows.forEach(function(r){
                        const origIdx = filtered.indexOf(r);
                        renderLeaf(r, origIdx, indent);
                    });
                    return;
                }
                nodeList.nodes.forEach(function(nd){
                    const isOpen = inst.expanded.has(nd.key);
                    const indent = nd.depth * 18;
                    const lvlCls = 'lvl-' + Math.min(2, nd.depth);
                    const gSelCount = nd.rows.filter(function(r){ return inst.selected.has(r.__gg_uid); }).length;
                    const gAllSel = nd.rows.length > 0 && gSelCount === nd.rows.length;
                    const gIndet = gSelCount > 0 && gSelCount < nd.rows.length;
                    html += '<tr class="fwwebex-gg-group-row ' + lvlCls + '" data-gg-toggle="' + esc(nd.key) + '">';
                    if (hasSel) {
                        html += '<td class="text-center"><input type="checkbox" class="form-check-input" data-gg-sel-grp="' + esc(nd.key) + '"' + (gAllSel ? ' checked' : '') + (gIndet ? ' data-gg-indet="1"' : '') + '></td>';
                    }
                    cols.forEach(function(c, cIdx){
                        const cls = c.align === 'right' ? 'text-end' : (c.align === 'center' ? 'text-center' : 'text-start');
                        const curAgg = effectiveAgg(inst, c);
                        if (cIdx === 0) {
                            html += '<td class="' + cls + '" style="padding-left:' + (indent + 8) + 'px;">' +
                                '<span class="fwwebex-gg-caret">' + (isOpen ? '&#9662;' : '&#9656;') + '</span>' +
                                '<span class="text-body-secondary small me-1">' + esc(resolveLabel(cfg, nd.field)) + ':</span>' +
                                '<span>' + esc(nd.label) + '</span>' +
                                '<span class="badge text-bg-secondary ms-2">' + nd.count + '</span>' +
                            '</td>';
                        } else if (curAgg && nd.aggs[c.field] !== undefined) {
                            html += '<td class="' + cls + '">' + esc(formatValue(nd.aggs[c.field], c, curAgg)) + '</td>';
                        } else {
                            html += '<td></td>';
                        }
                    });
                    if (hasActCol) {
                        html += '<td class="text-center small text-body-secondary" style="white-space:nowrap;">';
                        grpActs.forEach(function(act){
                            html += '<button type="button" class="btn btn-sm btn-' + esc(act.variant || 'outline-secondary') + ' py-0 px-2 me-1" data-gg-grp-act="' + esc(act.id) + '" data-gg-grp-key="' + esc(nd.key) + '">' + esc(act.label) + '</button>';
                        });
                        if (!grpActs.length) html += nd.count + ' item(ns)';
                        html += '</td>';
                    }
                    html += '</tr>';
                    if (isOpen) walk(nd.children);
                });
            };
            walk(pagedTree);

            html += '<tr class="fwwebex-gg-total-row">';
            if (hasSel) html += '<td></td>';
            cols.forEach(function(c, cIdx){
                const cls = c.align === 'right' ? 'text-end' : (c.align === 'center' ? 'text-center' : 'text-start');
                const curAgg = effectiveAgg(inst, c);
                if (cIdx === 0) {
                    html += '<td class="' + cls + '">Total Geral (' + filtered.length + ')</td>';
                } else if (curAgg) {
                    html += '<td class="' + cls + '">' + esc(formatValue(aggregateRows(filtered, c, curAgg), c, curAgg)) + '</td>';
                } else {
                    html += '<td></td>';
                }
            });
            if (hasActCol) html += '<td></td>';
            html += '</tr>';
        }
        html += '</tbody></table>';
        return html;
    }
    function seedExpanded(id, depthLimit){
        const inst = instances[id];
        if (!inst) return;
        inst.expanded = new Set();
        if (depthLimit <= 0) return;
        const filtered = filterRows(inst.cfg.data || [], inst.cfg.columns || [], inst.query, inst.colFilters);
        const tree = buildGroupTree(filtered, inst.levels, inst.cfg.columns || [], 0, '', inst.sort, inst.aggOverrides);
        const walk = function(nl){
            if (!nl || nl.isLeafList) return;
            nl.nodes.forEach(function(nd){
                if (nd.depth < depthLimit) {
                    inst.expanded.add(nd.key);
                    walk(nd.children);
                }
            });
        };
        walk(tree);
    }
    function render(id){
        const inst = instances[id];
        const host = document.getElementById(id + '_host');
        if (!inst || !host) return;
        renderChips(id);
        renderLevelButtons(id);
        renderColumnsMenu(id);
        renderQuickFilters(id);
        renderBulkBar(id);
        host.innerHTML = buildTableHtml(id);
        if (typeof host.querySelectorAll === 'function') {
            const indets = host.querySelectorAll('[data-gg-indet="1"]');
            for (let i = 0; i < indets.length; i++) {
                indets[i].indeterminate = true;
            }
        }
    }
    function flattenForExport(id){
        const inst = instances[id];
        const cols = visibleColumns(inst);
        const filtered = inst.lastFiltered || inst.cfg.data || [];
        const tree = inst.lastTree || buildGroupTree(filtered, inst.levels, inst.cfg.columns || [], 0, '', inst.sort, inst.aggOverrides);
        const out = [];
        const walk = function(nl){
            if (!nl) return;
            if (nl.isLeafList) {
                if (inst.summaryOnly && inst.levels.length > 0) return;
                nl.rows.forEach(function(r){
                    out.push(cols.map(function(c){ return formatValue(r[c.field], c); }));
                });
                return;
            }
            nl.nodes.forEach(function(nd){
                const prefix = new Array(nd.depth + 1).join('  ');
                const grpRow = cols.map(function(c, cIdx){
                    const curAgg = effectiveAgg(inst, c);
                    if (cIdx === 0) return prefix + '[' + resolveLabel(inst.cfg, nd.field) + ': ' + nd.label + ' (' + nd.count + ')]';
                    if (curAgg && nd.aggs[c.field] !== undefined) return formatValue(nd.aggs[c.field], c, curAgg);
                    return '';
                });
                out.push(grpRow);
                walk(nd.children);
            });
        };
        walk(tree);
        if (filtered.length) {
            out.push(cols.map(function(c, cIdx){
                const curAgg = effectiveAgg(inst, c);
                if (cIdx === 0) return 'Total Geral (' + filtered.length + ')';
                if (curAgg) return formatValue(aggregateRows(filtered, c, curAgg), c, curAgg);
                return '';
            }));
        }
        return out;
    }
    function buildReportConfig(id){
        const inst = instances[id];
        if (!inst) return null;
        const cols = visibleColumns(inst);
        const filtered = inst.lastFiltered || inst.cfg.data || [];
        const grpDesc = inst.levels.length
            ? ('Agrupamento: ' + inst.levels.map(function(f){ return resolveLabel(inst.cfg, f); }).join(' > '))
            : 'Lista plana';
        const subParts = [];
        if (inst.cfg.subtitle) subParts.push(decodeEntities(inst.cfg.subtitle));
        subParts.push(grpDesc);
        if (inst.summaryOnly) subParts.push('Modo: Somente resumo');
        if (inst.query) subParts.push('Filtro: ' + inst.query);
        return {
            id: id + '_qrep',
            title: decodeEntities(inst.cfg.title || 'Grade Agrupada'),
            subtitle: subParts.join(' | '),
            company: decodeEntities(inst.cfg.company || 'TOTVS Protheus'),
            branch: decodeEntities(inst.cfg.branch || ''),
            user: decodeEntities(inst.cfg.user || ''),
            reportCode: String(id || 'GROUPGRID').toUpperCase(),
            orientation: cols.length > 6 ? 'landscape' : 'portrait',
            reportFileName: 'FWWebEx_' + (id || 'GroupGrid'),
            sections: [{
                id: 'gg_sec',
                title: decodeEntities(inst.cfg.title || 'Dados Agrupados') + ' (' + filtered.length + ' registros)',
                columns: cols.map(function(c){ return { title: decodeEntities(c.label || c.field), align: c.align || 'left', type: c.type || 'C' }; }),
                rows: flattenForExport(id)
            }]
        };
    }
    function buildCsv(id){
        const inst = instances[id];
        if (!inst) return '';
        const cols = visibleColumns(inst);
        const rows = flattenForExport(id);
        const qCell = function(v){ return '"' + decodeEntities(v).replace(/"/g, '""') + '"'; };
        const lines = [cols.map(function(c){ return qCell(c.label || c.field); }).join(';')];
        rows.forEach(function(r){
            lines.push(r.map(function(cell){ return qCell(cell); }).join(';'));
        });
        return '\uFEFF' + lines.join('\r\n');
    }
    function buildMarkdown(id){
        const inst = instances[id];
        if (!inst) return '';
        const cols = visibleColumns(inst);
        const rows = flattenForExport(id);
        const escMd = function(v){ return decodeEntities(v).replace(/\|/g, '\\|').replace(/\r?\n/g, ' '); };
        const lines = ['# ' + decodeEntities(inst.cfg.title || 'Grade Agrupada'), ''];
        lines.push('| ' + cols.map(function(c){ return escMd(c.label || c.field); }).join(' | ') + ' |');
        lines.push('| ' + cols.map(function(c){ return c.align === 'right' ? '---:' : (c.align === 'center' ? ':---:' : ':---'); }).join(' | ') + ' |');
        rows.forEach(function(r){
            lines.push('| ' + r.map(function(cell){ return escMd(cell); }).join(' | ') + ' |');
        });
        return lines.join('\n');
    }
    function downloadText(content, fileName, mime){
        if (typeof Blob !== 'function' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function' || !document.createElement) return;
        const blob = new Blob([content], { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function(){ try { URL.revokeObjectURL(url); } catch(_) {} }, 30000);
    }
    function exportGrid(id, mode){
        const run = function(){
            const rptCfg = buildReportConfig(id);
            if (!rptCfg) return false;
            const m = String(mode || 'preview').toLowerCase();
            const rpt = window.FWWebEx && window.FWWebEx.Report;
            if (rpt && typeof rpt.exportDirect === 'function') {
                rpt.exportDirect(rptCfg, m);
                if (m === 'xlsx') showFeedback(id, true, 'Excel (.xlsx) exportado.');
                if (m === 'csv') showFeedback(id, true, 'CSV (.csv) exportado.');
                if (m === 'md') showFeedback(id, true, 'Markdown (.md) exportado.');
                return true;
            }
            if (m === 'csv') {
                downloadText(buildCsv(id), (id || 'groupgrid') + '.csv', 'text/csv;charset=utf-8;');
                showFeedback(id, true, 'CSV (.csv) exportado.');
                return true;
            }
            if (m === 'md') {
                downloadText(buildMarkdown(id), (id || 'groupgrid') + '.md', 'text/markdown;charset=utf-8;');
                showFeedback(id, true, 'Markdown (.md) exportado.');
                return true;
            }
            return printGridFallback(id);
        };
        if (window.FWWebEx && window.FWWebEx.Loading && typeof window.FWWebEx.Loading.runAsync === 'function') {
            const inst = instances[id];
            const total = inst && inst.cfg && Array.isArray(inst.cfg.data) ? inst.cfg.data.length : 0;
            window.FWWebEx.Loading.runAsync('Gerando Relatorio do GroupGrid...', total ? (total + ' registros') : '', run);
            return true;
        }
        return run();
    }
    function printGridFallback(id){
        const inst = instances[id];
        const host = document.getElementById(id + '_host');
        if (!inst || !host || !document.createElement) return false;
        const iframe = document.createElement('iframe');
        iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
        document.body.appendChild(iframe);
        const doc = iframe.contentDocument || (iframe.contentWindow && iframe.contentWindow.document);
        if (!doc) return false;
        doc.open();
        doc.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(inst.cfg.title) + '</title><style>body{font-family:system-ui,Arial,sans-serif;font-size:10pt;color:#111;background:#fff;margin:12px;}table{width:100%;border-collapse:collapse;}th,td{border:1px solid #cbd5e1;padding:4px 6px;}th{background:#f1f5f9;text-align:left;}.text-end{text-align:right;}.text-center{text-align:center;}button{display:none;}</style></head><body><h3>' + esc(inst.cfg.title) + '</h3>' + host.innerHTML + '</body></html>');
        doc.close();
        setTimeout(function(){
            try { iframe.contentWindow.focus(); iframe.contentWindow.print(); } catch(_) {}
            setTimeout(function(){ if (iframe.parentNode) iframe.parentNode.removeChild(iframe); }, 1000);
        }, 120);
        return true;
    }
    function printGrid(id){ return exportGrid(id, 'preview'); }
    function mount(cfg){
        if (!cfg || !cfg.id) return;
        const id = cfg.id;
        const existingHost = document.getElementById(id + '_host');
        if (instances[id] && existingHost && existingHost.__ggMounted === true) {
            return;
        }
        if (existingHost) existingHost.__ggMounted = true;
        const data = Array.isArray(cfg.data) ? cfg.data : [];
        data.forEach(function(r, i){ if (r && typeof r === 'object') r.__gg_uid = i; });
        instances[id] = {
            cfg: cfg,
            initialLevels: Array.isArray(cfg.groupLevels) ? cfg.groupLevels.slice() : [],
            levels: Array.isArray(cfg.groupLevels) ? cfg.groupLevels.slice() : [],
            sort: null,
            hiddenCols: new Set(),
            aggOverrides: {},
            colFilters: {},
            summaryOnly: false,
            page: 1,
            pageSize: cfg.pageSize !== undefined ? Number(cfg.pageSize) : 100,
            selected: new Set(),
            nodeMap: {},
            query: '',
            dragIdx: -1,
            expanded: new Set(),
            lastFiltered: [],
            lastTree: null
        };
        loadState(id);
        renderPresetsMenu(id);
        seedExpanded(id, cfg.expandedDepth !== undefined ? Number(cfg.expandedDepth) : 1);
        render(id);

        const searchEl   = document.getElementById(id + '_search');
        const sumBtnEl   = document.getElementById(id + '_summary_btn');
        const colsMenuEl = document.getElementById(id + '_cols_menu');
        const expAllEl   = document.getElementById(id + '_expand_all');
        const colAllEl   = document.getElementById(id + '_collapse_all');
        const lvlBarEl   = document.getElementById(id + '_lvl_bar');
        const addSelEl   = document.getElementById(id + '_add_grp');
        const resetEl    = document.getElementById(id + '_reset_grp');
        const clearEl    = document.getElementById(id + '_clear_grp');
        const prsMenuEl  = document.getElementById(id + '_presets_menu');
        const chipsEl    = document.getElementById(id + '_chips');
        const qfEl       = document.getElementById(id + '_qfilters');
        const bulkEl     = document.getElementById(id + '_bulkbar');
        const hostEl     = document.getElementById(id + '_host');
        const pagerEl    = document.getElementById(id + '_pager');
        const printEl    = document.getElementById(id + '_print');
        const qrepEl     = document.getElementById(id + '_qrep');
        const pdfEl      = document.getElementById(id + '_pdf');
        const xlsxEl     = document.getElementById(id + '_xlsx');
        const csvEl      = document.getElementById(id + '_csv');
        const mdEl       = document.getElementById(id + '_md');

        if (searchEl) searchEl.addEventListener('input', function(){
            instances[id].query = searchEl.value || '';
            instances[id].page = 1;
            seedExpanded(id, instances[id].query ? 99 : Number(cfg.expandedDepth || 1));
            render(id);
        });
        if (sumBtnEl) sumBtnEl.addEventListener('click', function(){ setSummaryOnly(id, !instances[id].summaryOnly); });
        if (colsMenuEl) {
            colsMenuEl.addEventListener('click', function(ev){ ev.stopPropagation(); });
            colsMenuEl.addEventListener('change', function(ev){
                const fld = ev.target && ev.target.getAttribute ? ev.target.getAttribute('data-gg-col-vis') : null;
                if (fld) setColumnVisibility(id, fld, !!ev.target.checked);
            });
        }
        if (expAllEl) expAllEl.addEventListener('click', function(){ seedExpanded(id, 99); render(id); });
        if (colAllEl) colAllEl.addEventListener('click', function(){ seedExpanded(id, 0); render(id); });
        if (lvlBarEl) lvlBarEl.addEventListener('click', function(ev){
            const btn = ev.target && ev.target.closest ? ev.target.closest('[data-gg-exp-lvl]') : null;
            if (btn) expandToLevel(id, Number(btn.getAttribute('data-gg-exp-lvl')));
        });
        if (resetEl) resetEl.addEventListener('click', function(){ resetLayout(id); });
        if (clearEl) clearEl.addEventListener('click', function(){ setLevels(id, []); });
        if (prsMenuEl) prsMenuEl.addEventListener('click', function(ev){
            const btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
            if (!btn) return;
            const pIdx = btn.getAttribute('data-gg-preset');
            if (pIdx !== null) {
                const preset = (cfg.groupPresets || [])[Number(pIdx)];
                if (preset && Array.isArray(preset.levels)) setLevels(id, preset.levels);
                return;
            }
            if (btn.getAttribute('data-gg-preset-reset')) { resetLayout(id); return; }
            if (btn.getAttribute('data-gg-preset-clear')) { setLevels(id, []); }
        });
        if (addSelEl) addSelEl.addEventListener('change', function(){
            const f = addSelEl.value;
            if (!f) return;
            if (instances[id].levels.indexOf(f) === -1) {
                instances[id].levels.push(f);
                instances[id].page = 1;
                seedExpanded(id, 1);
                saveState(id);
                render(id);
            }
        });
        if (qfEl) qfEl.addEventListener('click', function(ev){
            const btn = ev.target && ev.target.closest ? ev.target.closest('[data-gg-qf-field]') : null;
            if (!btn) return;
            setColumnFilter(id, btn.getAttribute('data-gg-qf-field'), btn.getAttribute('data-gg-qf-val'));
        });
        if (bulkEl) bulkEl.addEventListener('click', function(ev){
            const clr = ev.target && ev.target.closest ? ev.target.closest('[data-gg-bulk-clear]') : null;
            if (clr) { instances[id].selected.clear(); render(id); return; }
            const act = ev.target && ev.target.closest ? ev.target.closest('[data-gg-bulk-act]') : null;
            if (act) {
                const rows = getSelectedRows(id);
                sendAction(id, act.getAttribute('data-gg-bulk-act'), {
                    scope: 'bulk',
                    selectedCount: rows.length,
                    rows: rows,
                    levels: instances[id].levels
                }).then(function(res){ dispatchActionResult(id, res); });
            }
        });
        if (pagerEl) {
            pagerEl.addEventListener('click', function(ev){
                const pBtn = ev.target && ev.target.closest ? ev.target.closest('[data-gg-page]') : null;
                if (pBtn && !pBtn.disabled) setPage(id, Number(pBtn.getAttribute('data-gg-page')));
            });
            pagerEl.addEventListener('change', function(ev){
                if (ev.target && ev.target.getAttribute && ev.target.getAttribute('data-gg-pagesize')) {
                    setPageSize(id, Number(ev.target.value));
                }
            });
        }
        if (chipsEl) {
            chipsEl.addEventListener('click', function(ev){
                const rem = ev.target && ev.target.getAttribute ? ev.target.getAttribute('data-gg-remove') : null;
                if (rem !== null) {
                    instances[id].levels.splice(Number(rem), 1);
                    instances[id].page = 1;
                    seedExpanded(id, 1);
                    saveState(id);
                    render(id);
                    return;
                }
                const mv = ev.target && ev.target.getAttribute ? ev.target.getAttribute('data-gg-move') : null;
                if (mv !== null) {
                    const idx = Number(mv);
                    const dir = Number(ev.target.getAttribute('data-gg-dir') || -1);
                    reorderLevel(id, idx, idx + dir);
                }
            });
            chipsEl.addEventListener('dragstart', function(ev){
                const chip = ev.target && ev.target.closest ? ev.target.closest('[data-gg-chip-idx]') : null;
                if (!chip) return;
                instances[id].dragIdx = Number(chip.getAttribute('data-gg-chip-idx'));
                chip.classList.add('fwwebex-gg-chip-dragging');
                if (ev.dataTransfer) {
                    ev.dataTransfer.effectAllowed = 'move';
                    try { ev.dataTransfer.setData('text/plain', String(instances[id].dragIdx)); } catch(_) {}
                }
            });
            chipsEl.addEventListener('dragover', function(ev){
                const chip = ev.target && ev.target.closest ? ev.target.closest('[data-gg-chip-idx]') : null;
                if (!chip) return;
                ev.preventDefault();
                chip.classList.add('fwwebex-gg-chip-over');
            });
            chipsEl.addEventListener('dragleave', function(ev){
                const chip = ev.target && ev.target.closest ? ev.target.closest('[data-gg-chip-idx]') : null;
                if (chip) chip.classList.remove('fwwebex-gg-chip-over');
            });
            chipsEl.addEventListener('drop', function(ev){
                const chip = ev.target && ev.target.closest ? ev.target.closest('[data-gg-chip-idx]') : null;
                if (!chip) return;
                ev.preventDefault();
                const toIdx = Number(chip.getAttribute('data-gg-chip-idx'));
                const fromIdx = instances[id].dragIdx;
                instances[id].dragIdx = -1;
                reorderLevel(id, fromIdx, toIdx);
            });
            chipsEl.addEventListener('dragend', function(){
                instances[id].dragIdx = -1;
                const all = chipsEl.querySelectorAll('.fwwebex-gg-chip');
                for (let i = 0; i < all.length; i++) {
                    all[i].classList.remove('fwwebex-gg-chip-dragging', 'fwwebex-gg-chip-over');
                }
            });
        }
        function activateGgCell(td, opts) {
            if (!td) return;
            const o = opts || {};
            const tbl = td.closest ? td.closest('.fwwebex-gg-table') : null;
            if (tbl) {
                tbl.querySelectorAll('td.fwwebex-gg-cell-selected').forEach(function(el){
                    el.classList.remove('fwwebex-gg-cell-selected');
                    if (el.removeAttribute) el.removeAttribute('tabindex');
                });
                tbl.querySelectorAll('tr.fwwebex-gg-row-selected').forEach(function(rEl){
                    rEl.classList.remove('fwwebex-gg-row-selected');
                });
            }
            const tr = td.parentElement || (td.closest ? td.closest('tr') : null);
            if (tr && tr.classList) tr.classList.add('fwwebex-gg-row-selected');
            if (td.classList) td.classList.add('fwwebex-gg-cell-selected');
            if (td.setAttribute) td.setAttribute('tabindex', '0');
            if (o.focus !== false && typeof td.focus === 'function') {
                try { td.focus({ preventScroll: true }); } catch (_e) { td.focus(); }
            }
            if (o.scroll !== false && typeof td.scrollIntoView === 'function') {
                try { td.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (_e2) { td.scrollIntoView(false); }
            }
        }
        if (hostEl) hostEl.addEventListener('keydown', function(ev){
            const curTd = ev.target && ev.target.closest ? ev.target.closest('.fwwebex-gg-table tbody td, .fwwebex-gg-table tfoot td') : null;
            if (!curTd) return;
            const tbl = curTd.closest ? curTd.closest('.fwwebex-gg-table') : null;
            const curTr = curTd.parentElement || (curTd.closest ? curTd.closest('tr') : null);
            if (!tbl || !curTr) return;
            if ((ev.key === 'Enter' || ev.key === ' ') && curTr.classList && curTr.classList.contains('fwwebex-gg-group-row')) {
                const gk = curTr.getAttribute('data-gg-key');
                if (gk) {
                    if (ev.preventDefault) ev.preventDefault();
                    toggleGroup(id, gk);
                    return;
                }
            }
            const rows = Array.prototype.slice.call(tbl.querySelectorAll('tbody tr, tfoot tr')).filter(function(r){ return r.children && r.children.length > 0; });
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
            if (nTd) activateGgCell(nTd, { focus: true, scroll: true });
        });
        if (hostEl) hostEl.addEventListener('click', function(ev){
            if (!ev.target || !ev.target.closest || !ev.target.closest('button, input, select, textarea, a')) {
                const ggTd = ev.target && ev.target.closest ? ev.target.closest('.fwwebex-gg-table tbody td, .fwwebex-gg-table tfoot td') : null;
                if (ggTd) activateGgCell(ggTd, { focus: true, scroll: true });
            }
            const selAll = ev.target && ev.target.closest ? ev.target.closest('[data-gg-sel-all]') : null;
            if (selAll) { toggleSelectAll(id); return; }
            const selGrp = ev.target && ev.target.closest ? ev.target.closest('[data-gg-sel-grp]') : null;
            if (selGrp) { ev.stopPropagation(); toggleSelectGroup(id, selGrp.getAttribute('data-gg-sel-grp')); return; }
            const selRow = ev.target && ev.target.closest ? ev.target.closest('[data-gg-sel-row]') : null;
            if (selRow) { ev.stopPropagation(); toggleSelectRow(id, Number(selRow.getAttribute('data-gg-sel-row'))); return; }
            const thSort = ev.target && ev.target.closest ? ev.target.closest('[data-gg-sort]') : null;
            if (thSort) { toggleSort(id, thSort.getAttribute('data-gg-sort')); return; }
            const thAgg = ev.target && ev.target.closest ? ev.target.closest('[data-gg-col-agg]') : null;
            if (thAgg) { cycleColumnAgg(id, thAgg.getAttribute('data-gg-col-agg')); return; }
            const thGrp = ev.target && ev.target.closest ? ev.target.closest('[data-gg-col-grp]') : null;
            if (thGrp) { promoteGroupField(id, thGrp.getAttribute('data-gg-col-grp')); return; }
            const grpAct = ev.target && ev.target.closest ? ev.target.closest('[data-gg-grp-act]') : null;
            if (grpAct) {
                ev.stopPropagation();
                const gKey = grpAct.getAttribute('data-gg-grp-key');
                const nd = instances[id].nodeMap[gKey];
                if (nd) {
                    sendAction(id, grpAct.getAttribute('data-gg-grp-act'), {
                        scope: 'group',
                        groupField: nd.field,
                        groupLabel: nd.label,
                        groupDepth: nd.depth,
                        groupCount: nd.count,
                        groupAggs: nd.aggs,
                        rows: nd.rows,
                        levels: instances[id].levels
                    }).then(function(res){ dispatchActionResult(id, res); });
                }
                return;
            }
            const actBtn = ev.target && ev.target.closest ? ev.target.closest('[data-gg-row-act]') : null;
            if (actBtn) {
                const actId = actBtn.getAttribute('data-gg-row-act');
                const rIdx = Number(actBtn.getAttribute('data-gg-row-idx'));
                const row = (instances[id].lastFiltered || [])[rIdx] || {};
                sendAction(id, actId, { scope: 'row', row: row, levels: instances[id].levels })
                    .then(function(res){ dispatchActionResult(id, res); });
                return;
            }
            const grpRow = ev.target && ev.target.closest ? ev.target.closest('[data-gg-toggle]') : null;
            if (grpRow) {
                const key = grpRow.getAttribute('data-gg-toggle');
                if (instances[id].expanded.has(key)) instances[id].expanded.delete(key);
                else instances[id].expanded.add(key);
                render(id);
            }
        });
        if (printEl) printEl.addEventListener('click', function(){ exportGrid(id, 'preview'); });
        if (qrepEl)  qrepEl.addEventListener('click',  function(){ exportGrid(id, 'preview'); });
        if (pdfEl)   pdfEl.addEventListener('click',   function(){ exportGrid(id, 'pdf'); });
        if (xlsxEl)  xlsxEl.addEventListener('click',  function(){ exportGrid(id, 'xlsx'); });
        if (csvEl)   csvEl.addEventListener('click',   function(){ exportGrid(id, 'csv'); });
        if (mdEl)    mdEl.addEventListener('click',    function(){ exportGrid(id, 'md'); });
    }
    return {
        mount, render, buildGroupTree, filterRows, aggregateRows, formatValue,
        buildCsv, buildMarkdown, buildReportConfig, flattenForExport,
        sendAction, printGrid, exportGrid, setLevels, reorderLevel, promoteGroupField,
        toggleSort, setColumnVisibility, toggleColumnVisibility, setColumnAgg, cycleColumnAgg, setColumnFilter,
        setSummaryOnly, expandToLevel, setPage, setPageSize, resetLayout, saveState,
        toggleSelectRow, toggleSelectGroup, toggleSelectAll, getSelectedRows, decodeEntities
    };
})();
