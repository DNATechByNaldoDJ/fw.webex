window.FWWebEx = window.FWWebEx || {};
window.FWWebEx.Pivot = window.FWWebEx.Pivot || (function(){
    const instances = {};
    let reqSeq = 0;
    function esc(v){ if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(v); return String(v == null ? '' : v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
    function aggValues(arr, agg){
        if (!arr || !arr.length) return 0;
        const mode = String(agg || 'SUM').toUpperCase();
        if (mode === 'COUNT') return arr.length;
        if (mode === 'MIN') return Math.min.apply(null, arr);
        if (mode === 'MAX') return Math.max.apply(null, arr);
        const sum = arr.reduce(function(a, b){ return a + b; }, 0);
        if (mode === 'AVG') return sum / arr.length;
        return sum;
    }
    function computePivot(rows, rowField, colField, valField, agg){
        const rSet = new Set();
        const cSet = new Set();
        const buckets = {};
        (Array.isArray(rows) ? rows : []).forEach(function(r){
            const rk = String(r && r[rowField] != null ? r[rowField] : '(Vazio)');
            const ck = String(r && r[colField] != null ? r[colField] : '(Vazio)');
            const v = Number(r && r[valField] != null ? r[valField] : 0);
            rSet.add(rk);
            cSet.add(ck);
            const k = rk + '\u0001' + ck;
            if (!buckets[k]) buckets[k] = [];
            buckets[k].push(Number.isFinite(v) ? v : 0);
        });
        const rowKeys = Array.from(rSet).sort();
        const colKeys = Array.from(cSet).sort();
        const matrix = {};
        const rowTotals = {};
        const colTotals = {};
        const allVals = [];
        colKeys.forEach(function(ck){ colTotals[ck] = []; });
        rowKeys.forEach(function(rk){
            matrix[rk] = {};
            const rArr = [];
            colKeys.forEach(function(ck){
                const list = buckets[rk + '\u0001' + ck] || [];
                matrix[rk][ck] = list.length ? aggValues(list, agg) : 0;
                list.forEach(function(n){ rArr.push(n); colTotals[ck].push(n); allVals.push(n); });
            });
            rowTotals[rk] = rArr.length ? aggValues(rArr, agg) : 0;
        });
        const colTotalVals = {};
        colKeys.forEach(function(ck){ colTotalVals[ck] = colTotals[ck].length ? aggValues(colTotals[ck], agg) : 0; });
        const grandTotal = allVals.length ? aggValues(allVals, agg) : 0;
        return { rowKeys: rowKeys, colKeys: colKeys, matrix: matrix, rowTotals: rowTotals, colTotals: colTotalVals, grandTotal: grandTotal };
    }
    function formatMeasure(val, mask, agg){
        const n = Number(val || 0);
        if (String(agg || '').toUpperCase() === 'COUNT' || String(mask || '').toUpperCase() === 'INT') {
            return String(Math.round(n));
        }
        const fixed = n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        if (String(mask || '').toUpperCase() === 'BRL') return 'R$ ' + fixed;
        return fixed;
    }
    function buildPivotMarkup(cfg, res){
        if (!res || !res.rowKeys.length) {
            return '<div class="text-body-secondary small py-2">Sem dados para tabular no Pivot.</div>';
        }
        const mask = cfg && cfg.measureMask || 'NUMBER';
        const agg = cfg && cfg.agg || 'SUM';
        const headCols = res.colKeys.map(function(ck){ return '<th class="text-end">' + esc(ck) + '</th>'; }).join('');
        const bodyRows = res.rowKeys.map(function(rk){
            const cells = res.colKeys.map(function(ck){
                const val = res.matrix[rk][ck];
                const selCls = (cfg && cfg.selectedRowKey === rk && cfg.selectedColKey === ck) ? ' is-selected' : '';
                return '<td class="text-end fwwebex-pivot-cell' + selCls + '" data-row-key="' + esc(rk) + '" data-col-key="' + esc(ck) + '">' + esc(formatMeasure(val, mask, agg)) + '</td>';
            }).join('');
            return '<tr><th scope="row">' + esc(rk) + '</th>' + cells + '<td class="text-end fwwebex-pivot-total">' + esc(formatMeasure(res.rowTotals[rk], mask, agg)) + '</td></tr>';
        }).join('');
        const footCols = res.colKeys.map(function(ck){
            return '<td class="text-end fwwebex-pivot-total">' + esc(formatMeasure(res.colTotals[ck], mask, agg)) + '</td>';
        }).join('');
        return '<div class="table-responsive"><table class="fwwebex-pivot-table">' +
            '<thead><tr><th>' + esc(cfg.rowField) + ' \\ ' + esc(cfg.colField) + '</th>' + headCols + '<th class="text-end fwwebex-pivot-total">Total</th></tr></thead>' +
            '<tbody>' + bodyRows + '</tbody>' +
            '<tfoot><tr><th class="fwwebex-pivot-total">Total Geral</th>' + footCols + '<td class="text-end fwwebex-pivot-total">' + esc(formatMeasure(res.grandTotal, mask, agg)) + '</td></tr></tfoot>' +
        '</table></div>';
    }
    function showFeedback(id, ok, msg){
        const slot = document.getElementById(id + '_feedback');
        if (!slot || !msg) return;
        const cls = ok ? 'alert-success' : 'alert-danger';
        slot.innerHTML = '<div class="alert ' + cls + ' alert-dismissible fade show py-2 px-3 small mb-2" role="alert">' + esc(msg) + '<button type="button" class="btn-close py-2" data-bs-dismiss="alert" aria-label="Fechar"></button></div>';
    }
    function sendDrillDown(id, cellInfo){
        const bridge = window.FWWebEx && window.FWWebEx.TWebChannel;
        if (!bridge) return Promise.resolve({ ok: false, error: 'TWebChannel indisponivel' });
        const reqId = 'pvt_' + (++reqSeq) + '_' + Date.now();
        const payload = Object.assign({ id: reqId, targetId: id, browseId: id, action: (cellInfo && cellInfo.action) || 'DRILLDOWN' }, cellInfo || {});
        return new Promise(function(resolve){
            let settled = false;
            const unsub = bridge.onAdvplToJs(function(evt, raw){
                if (evt !== 'FWWEBEX_PIVOT_ACTION_RESULT') return;
                let data = {};
                try { data = typeof raw === 'string' ? JSON.parse(raw) : (raw || {}); } catch(_) { return; }
                if (data.id !== reqId) return;
                settled = true;
                if (typeof unsub === 'function') unsub();
                resolve(data);
            });
            setTimeout(function(){ if (!settled) { settled = true; if (typeof unsub === 'function') unsub(); resolve({ ok: false, error: 'Timeout' }); } }, 15000);
            bridge.send('FWWEBEX_PIVOT_ACTION', JSON.stringify(payload));
        });
    }
    function buildReportConfig(id){
        const inst = instances[id];
        if (!inst || !inst.lastResult) return null;
        const res = inst.lastResult;
        const cfg = inst.cfg || {};
        const mask = cfg.measureMask || 'NUMBER';
        const agg = cfg.agg || 'SUM';
        const cols = [{ field: 'c0', title: (cfg.rowField || 'Linha') + ' \ ' + (cfg.colField || 'Coluna'), align: 'left' }];
        res.colKeys.forEach(function(ck, idx){
            cols.push({ field: 'c' + (idx + 1), title: String(ck), align: 'right' });
        });
        cols.push({ field: 'c_tot', title: 'Total', align: 'right' });
        const rows = res.rowKeys.map(function(rk){
            const line = [String(rk)];
            res.colKeys.forEach(function(ck){
                line.push(formatMeasure(res.matrix[rk][ck], mask, agg));
            });
            line.push(formatMeasure(res.rowTotals[rk], mask, agg));
            return line;
        });
        const foot = ['Total Geral'];
        res.colKeys.forEach(function(ck){
            foot.push(formatMeasure(res.colTotals[ck], mask, agg));
        });
        foot.push(formatMeasure(res.grandTotal, mask, agg));
        rows.push(foot);
        return {
            id: id + '_report',
            title: cfg.title ? ('Pivot - ' + cfg.title) : 'Tabela Dinamica (Pivot)',
            subtitle: 'Linhas: ' + (cfg.rowField || '') + ' | Colunas: ' + (cfg.colField || '') + ' | Medida: ' + (cfg.valueField || '') + ' (' + agg + ')',
            sections: [{ title: (cfg.rowField || 'Linhas') + ' x ' + (cfg.colField || 'Colunas'), columns: cols, rows: rows }]
        };
    }
    function openReport(id){
        const run = function(){
            const repCfg = buildReportConfig(id);
            if (!repCfg) return false;
            if (window.FWWebEx && window.FWWebEx.Report && typeof window.FWWebEx.Report.openQuickReport === 'function') {
                return !!window.FWWebEx.Report.openQuickReport(repCfg);
            }
            exportCsv(id);
            return true;
        };
        if (window.FWWebEx && window.FWWebEx.Loading && typeof window.FWWebEx.Loading.runAsync === 'function') {
            window.FWWebEx.Loading.runAsync('Gerando Relatorio da Pivot...', '', run);
            return true;
        }
        return run();
    }
    function exportCsv(id){
        const inst = instances[id];
        if (!inst || !inst.lastResult) return;
        const res = inst.lastResult;
        const lines = [];
        lines.push([inst.cfg.rowField].concat(res.colKeys).concat(['Total']).join(';'));
        res.rowKeys.forEach(function(rk){
            const row = [rk].concat(res.colKeys.map(function(ck){ return res.matrix[rk][ck]; })).concat([res.rowTotals[rk]]);
            lines.push(row.join(';'));
        });
        const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = id + '.csv';
        a.click();
        URL.revokeObjectURL(url);
    }
    function render(id){
        const inst = instances[id];
        if (!inst) return;
        const host = document.getElementById(id + '_host');
        if (!host) return;
        const res = computePivot(inst.cfg.data, inst.cfg.rowField, inst.cfg.colField, inst.cfg.valueField, inst.cfg.agg);
        inst.lastResult = res;
        host.innerHTML = buildPivotMarkup(inst.cfg, res);
        host.querySelectorAll('.fwwebex-pivot-cell').forEach(function(td){
            td.addEventListener('click', function(){
                const rowKey = td.getAttribute('data-row-key');
                const colKey = td.getAttribute('data-col-key');
                const isSame = (inst.cfg.selectedRowKey === rowKey && inst.cfg.selectedColKey === colKey);
                if (isSame) { clearFilter(id); return; }
                inst.cfg.selectedRowKey = rowKey;
                inst.cfg.selectedColKey = colKey;
                render(id);
                sendDrillDown(id, {
                    action: 'DRILLDOWN',
                    rowField: inst.cfg.rowField,
                    colField: inst.cfg.colField,
                    rowKey: rowKey,
                    colKey: colKey,
                    valueField: inst.cfg.valueField,
                    agg: inst.cfg.agg
                }).then(function(r){
                    if (r && r.message) showFeedback(id, !!r.ok, r.message);
                    const targets = (r && Array.isArray(r.reloadTargets) ? r.reloadTargets : inst.cfg.reloadTargets) || [];
                    if (targets.length && window.FWWebEx && window.FWWebEx.Browse && typeof window.FWWebEx.Browse.reloadTargets === 'function') {
                        window.FWWebEx.Browse.reloadTargets(targets);
                    }
                });
            });
        });
        if (!host._pivotCellNavBound) {
            host._pivotCellNavBound = true;
            function activatePivCell(td, opts) {
                if (!td) return;
                const o = opts || {};
                const tb = td.closest ? td.closest('tbody') : null;
                if (tb) {
                    tb.querySelectorAll('td.fwwebex-pivot-cell-selected, th.fwwebex-pivot-cell-selected').forEach(function(el){
                        el.classList.remove('fwwebex-pivot-cell-selected');
                        if (el.removeAttribute) el.removeAttribute('tabindex');
                    });
                }
                if (td.classList) td.classList.add('fwwebex-pivot-cell-selected');
                if (td.setAttribute) td.setAttribute('tabindex', '0');
                if (o.focus !== false && typeof td.focus === 'function') {
                    try { td.focus({ preventScroll: true }); } catch (_e) { td.focus(); }
                }
                if (o.scroll !== false && typeof td.scrollIntoView === 'function') {
                    try { td.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (_e2) { td.scrollIntoView(false); }
                }
            }
            host.addEventListener('click', function(ev){
                const cell = ev.target && ev.target.closest ? ev.target.closest('.fwwebex-pivot-table tbody td, .fwwebex-pivot-table tbody th') : null;
                if (cell) activatePivCell(cell, { focus: true, scroll: true });
            });
            host.addEventListener('keydown', function(ev){
                const cur = ev.target && ev.target.closest ? ev.target.closest('.fwwebex-pivot-table tbody td, .fwwebex-pivot-table tbody th') : null;
                if (!cur) return;
                const tb = cur.closest ? cur.closest('tbody') : null;
                const curTr = cur.parentElement || (cur.closest ? cur.closest('tr') : null);
                if (!tb || !curTr) return;
                const rows = Array.prototype.slice.call(tb.querySelectorAll('tr')).filter(function(r){ return r.children && r.children.length > 0; });
                const rowIdx = rows.indexOf(curTr);
                const cells = Array.prototype.slice.call(curTr.children || []);
                const colIdx = cells.indexOf(cur);
                if (rowIdx < 0 || colIdx < 0) return;
                if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'c' || ev.key === 'C')) {
                    const txt = String(cur.textContent || '').trim();
                    if (txt && typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                        try { navigator.clipboard.writeText(txt); } catch (_cp) {}
                    }
                    return;
                }
                let tRow = rowIdx, tCol = colIdx;
                if (ev.key === 'ArrowRight') tCol = Math.min(cells.length - 1, colIdx + 1);
                else if (ev.key === 'ArrowLeft') tCol = Math.max(0, colIdx - 1);
                else if (ev.key === 'ArrowDown') tRow = Math.min(rows.length - 1, rowIdx + 1);
                else if (ev.key === 'ArrowUp') tRow = Math.max(0, rowIdx - 1);
                else if (ev.key === 'Home') { tCol = 0; if (ev.ctrlKey) tRow = 0; }
                else if (ev.key === 'End') {
                    if (ev.ctrlKey) tRow = rows.length - 1;
                    const endCells = Array.prototype.slice.call((rows[tRow] && rows[tRow].children) || []);
                    tCol = Math.max(0, endCells.length - 1);
                } else { return; }
                if (ev.preventDefault) ev.preventDefault();
                const nTr = rows[tRow];
                if (!nTr) return;
                const nCells = Array.prototype.slice.call(nTr.children || []);
                const nCell = nCells[Math.min(tCol, Math.max(0, nCells.length - 1))];
                if (nCell) activatePivCell(nCell, { focus: true, scroll: true });
            });
        }
    }
    function clearFilter(id){
        const inst = instances[id];
        if (!inst) return Promise.resolve({ ok: false });
        inst.cfg.selectedRowKey = '';
        inst.cfg.selectedColKey = '';
        render(id);
        return sendDrillDown(id, { action: 'CLEAR' }).then(function(r){
            if (r && r.message) showFeedback(id, !!r.ok, r.message);
            const targets = (r && Array.isArray(r.reloadTargets) ? r.reloadTargets : inst.cfg.reloadTargets) || [];
            if (targets.length && window.FWWebEx && window.FWWebEx.Browse && typeof window.FWWebEx.Browse.reloadTargets === 'function') {
                window.FWWebEx.Browse.reloadTargets(targets);
            }
            return r;
        });
    }
    function mount(cfg){
        if (!cfg || !cfg.id) return;
        instances[cfg.id] = { cfg: cfg, lastResult: null };
        const rowEl = document.getElementById(cfg.id + '_row');
        const colEl = document.getElementById(cfg.id + '_col');
        const meaEl = document.getElementById(cfg.id + '_mea');
        const aggEl = document.getElementById(cfg.id + '_agg');
        const clrEl = document.getElementById(cfg.id + '_clear');
        const repEl = document.getElementById(cfg.id + '_report');
        const csvEl = document.getElementById(cfg.id + '_csv');
        if (rowEl) rowEl.addEventListener('change', function(){ cfg.rowField = rowEl.value; render(cfg.id); });
        if (colEl) colEl.addEventListener('change', function(){ cfg.colField = colEl.value; render(cfg.id); });
        if (meaEl) meaEl.addEventListener('change', function(){
            cfg.valueField = meaEl.value;
            const opt = meaEl.options[meaEl.selectedIndex];
            if (opt && opt.getAttribute('data-mask')) cfg.measureMask = opt.getAttribute('data-mask');
            render(cfg.id);
        });
        if (aggEl) aggEl.addEventListener('change', function(){ cfg.agg = aggEl.value; render(cfg.id); });
        if (clrEl) clrEl.addEventListener('click', function(){ clearFilter(cfg.id); });
        if (repEl) repEl.addEventListener('click', function(){ openReport(cfg.id); });
        if (csvEl) csvEl.addEventListener('click', function(){ exportCsv(cfg.id); });
        render(cfg.id);
    }
    return { mount, render, computePivot, formatMeasure, buildPivotMarkup, buildReportConfig, openReport, sendDrillDown, clearFilter, exportCsv };
})();
