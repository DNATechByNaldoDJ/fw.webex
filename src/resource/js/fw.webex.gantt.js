window.FWWebEx = window.FWWebEx || {};
window.FWWebEx.Gantt = window.FWWebEx.Gantt || (function(){
    const instances = {};
    let reqSeq = 0;
    const DAY_MS = 86400000;
    function esc(v){ if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(v); return String(v == null ? '' : v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
    function parseIsoDay(s){
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
        if (!m) return NaN;
        return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    }
    function formatIsoDay(ms){
        const d = new Date(ms);
        const y = d.getUTCFullYear();
        const m = String(d.getUTCMonth() + 1).padStart(2, '0');
        const dd = String(d.getUTCDate()).padStart(2, '0');
        return y + '-' + m + '-' + dd;
    }
    function formatBrDay(ms){
        const d = new Date(ms);
        return String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0');
    }
    function computeTimelineRange(tasks){
        let minMs = Infinity;
        let maxMs = -Infinity;
        (Array.isArray(tasks) ? tasks : []).forEach(function(t){
            const s = parseIsoDay(t.start);
            const e = parseIsoDay(t.end);
            if (!Number.isNaN(s) && s < minMs) minMs = s;
            if (!Number.isNaN(e) && e > maxMs) maxMs = e;
        });
        if (!Number.isFinite(minMs) || !Number.isFinite(maxMs)) {
            const today = parseIsoDay('2026-11-01');
            return { minMs: today, maxMs: today + 6 * DAY_MS, totalDays: 7 };
        }
        if (maxMs < minMs) maxMs = minMs;
        const totalDays = Math.max(1, Math.round((maxMs - minMs) / DAY_MS) + 1);
        return { minMs: minMs, maxMs: maxMs, totalDays: totalDays };
    }
    function computeBarGeometry(task, range){
        const s = parseIsoDay(task.start);
        const e = parseIsoDay(task.end);
        const r = range || { minMs: s, totalDays: 1 };
        const startOffset = Number.isNaN(s) ? 0 : Math.max(0, Math.round((s - r.minMs) / DAY_MS));
        const durDays = (Number.isNaN(s) || Number.isNaN(e)) ? 1 : Math.max(1, Math.round((e - s) / DAY_MS) + 1);
        const leftPct = Math.min(100, (startOffset / r.totalDays) * 100);
        const widthPct = Math.max(4, Math.min(100 - leftPct, (durDays / r.totalDays) * 100));
        const progress = Math.max(0, Math.min(100, Number(task.progress || 0)));
        return { leftPct: Number(leftPct.toFixed(2)), widthPct: Number(widthPct.toFixed(2)), durDays: durDays, progress: progress };
    }
    function buildScaleHeaders(range, viewMode){
        const step = viewMode === 'MONTH' ? 15 : (viewMode === 'WEEK' ? 7 : Math.max(1, Math.ceil(range.totalDays / 12)));
        const ticks = [];
        for (let d = 0; d < range.totalDays; d += step) {
            ticks.push(formatBrDay(range.minMs + d * DAY_MS));
        }
        return '<div class="d-flex justify-content-between small text-body-secondary px-1">' + ticks.map(function(lb){ return '<span>' + esc(lb) + '</span>'; }).join('') + '</div>';
    }
    function buildGanttMarkup(cfg, tasks, selectedId, query){
        const q = String(query || '').trim().toLowerCase();
        const filtered = (Array.isArray(tasks) ? tasks : []).filter(function(t){
            if (!q) return true;
            return (String(t.label || '') + ' ' + String(t.group || '') + ' ' + String(t.id || '')).toLowerCase().indexOf(q) !== -1;
        });
        if (!filtered.length) {
            return '<div class="text-body-secondary small py-2">' + esc(cfg && cfg.emptyText || 'Nenhuma tarefa encontrada.') + '</div>';
        }
        const range = computeTimelineRange(filtered);
        const viewMode = (cfg && cfg.viewMode) || 'DAY';
        const rowsHtml = filtered.map(function(t){
            const g = computeBarGeometry(t, range);
            const selCls = (selectedId && selectedId === t.id) ? ' is-selected' : '';
            const dep = t.dependsOn ? '<span class="badge text-bg-secondary ms-1">Dep: ' + esc(t.dependsOn) + '</span>' : '';
            const grp = t.group ? '<div class="small text-body-secondary">' + esc(t.group) + '</div>' : '';
            const color = t.color || '#0d6efd';
            return '<tr class="fwwebex-gantt-row' + selCls + '" data-task-id="' + esc(t.id) + '">' +
                '<td style="min-width: 220px;"><div class="fw-semibold d-flex align-items-center gap-2 flex-wrap"><span class="fwwebex-gantt-dot" style="background:' + esc(color) + ';"></span><span>' + esc(t.label) + '</span>' + dep + '</div>' + grp + '</td>' +
                '<td class="text-nowrap small text-center">' + esc(t.start) + ' -> ' + esc(t.end) + '</td>' +
                '<td style="min-width: 280px;">' +
                    '<div class="fwwebex-gantt-track">' +
                        '<div class="fwwebex-gantt-bar" data-task-id="' + esc(t.id) + '" style="left:' + g.leftPct + '%;width:' + g.widthPct + '%;background:' + esc(color) + ';" title="' + esc(t.label) + ' (' + g.progress + '%)">' +
                            '<div class="fwwebex-gantt-bar-fill" style="width:' + g.progress + '%;"></div>' +
                            '<span class="fwwebex-gantt-bar-txt">' + g.progress + '% (' + g.durDays + 'd)</span>' +
                        '</div>' +
                    '</div>' +
                '</td>' +
                '<td class="text-nowrap text-center">' +
                    '<div class="btn-group btn-group-sm">' +
                        '<button type="button" class="btn btn-outline-secondary py-0 px-2 fwwebex-gantt-shift" data-task-id="' + esc(t.id) + '" data-delta="-1" title="Antecipar 1 dia">-1d</button>' +
                        '<button type="button" class="btn btn-outline-secondary py-0 px-2 fwwebex-gantt-shift" data-task-id="' + esc(t.id) + '" data-delta="1" title="Adiar 1 dia">+1d</button>' +
                    '</div>' +
                '</td>' +
            '</tr>';
        }).join('');
        return '<div class="table-responsive"><table class="fwwebex-gantt-table">' +
            '<thead><tr><th>Tarefa / Grupo</th><th class="text-center">Periodo</th><th><div>Cronograma</div>' + buildScaleHeaders(range, viewMode) + '</th><th class="text-center">Ajuste</th></tr></thead>' +
            '<tbody>' + rowsHtml + '</tbody>' +
        '</table></div>';
    }
    function showFeedback(id, ok, msg){
        const slot = document.getElementById(id + '_feedback');
        if (!slot || !msg) return;
        const cls = ok ? 'alert-success' : 'alert-danger';
        slot.innerHTML = '<div class="alert ' + cls + ' alert-dismissible fade show py-2 px-3 small mb-2" role="alert">' + esc(msg) + '<button type="button" class="btn-close py-2" data-bs-dismiss="alert" aria-label="Fechar"></button></div>';
    }
    function sendAction(id, action, extra){
        const bridge = window.FWWebEx && window.FWWebEx.TWebChannel;
        if (!bridge) return Promise.resolve({ ok: false, error: 'TWebChannel indisponivel' });
        const reqId = 'gnt_' + (++reqSeq) + '_' + Date.now();
        const payload = Object.assign({ id: reqId, targetId: id, browseId: id, action: action }, extra || {});
        return new Promise(function(resolve){
            let settled = false;
            const unsub = bridge.onAdvplToJs(function(evt, raw){
                if (evt !== 'FWWEBEX_GANTT_ACTION_RESULT') return;
                let data = {};
                try { data = typeof raw === 'string' ? JSON.parse(raw) : (raw || {}); } catch(_) { return; }
                if (data.id !== reqId) return;
                settled = true;
                if (typeof unsub === 'function') unsub();
                resolve(data);
            });
            setTimeout(function(){ if (!settled) { settled = true; if (typeof unsub === 'function') unsub(); resolve({ ok: false, error: 'Timeout' }); } }, 15000);
            bridge.send('FWWEBEX_GANTT_ACTION', JSON.stringify(payload));
        });
    }
    function render(id){
        const inst = instances[id];
        if (!inst) return;
        const host = document.getElementById(id + '_host');
        const searchEl = document.getElementById(id + '_search');
        if (!host) return;
        host.innerHTML = buildGanttMarkup(inst.cfg, inst.cfg.tasks, inst.selectedId, searchEl ? searchEl.value : '');
        host.querySelectorAll('.fwwebex-gantt-bar').forEach(function(el){
            el.addEventListener('click', function(){ onSelectTask(id, el.getAttribute('data-task-id')); });
        });
        host.querySelectorAll('.fwwebex-gantt-shift').forEach(function(btn){
            btn.addEventListener('click', function(){ onShiftTask(id, btn.getAttribute('data-task-id'), Number(btn.getAttribute('data-delta') || 0)); });
        });
    }
    function onSelectTask(id, taskId){
        const inst = instances[id];
        if (!inst) return;
        inst.selectedId = taskId;
        render(id);
        return sendAction(id, 'CLICK', { taskId: taskId }).then(function(res){
            if (res && res.message) showFeedback(id, !!res.ok, res.message);
            if (res && !res.ok && res.error) showFeedback(id, false, res.error);
            const targets = (res && Array.isArray(res.reloadTargets) ? res.reloadTargets : inst.cfg.reloadTargets) || [];
            if (targets.length && window.FWWebEx && window.FWWebEx.Browse && typeof window.FWWebEx.Browse.reloadTargets === 'function') {
                window.FWWebEx.Browse.reloadTargets(targets);
            }
            return res;
        });
    }
    function onShiftTask(id, taskId, deltaDays){
        const inst = instances[id];
        if (!inst) return Promise.resolve({ ok: false });
        const task = (inst.cfg.tasks || []).find(function(t){ return t.id === taskId; });
        if (!task) return Promise.resolve({ ok: false });
        const sMs = parseIsoDay(task.start) + deltaDays * DAY_MS;
        const eMs = parseIsoDay(task.end) + deltaDays * DAY_MS;
        const newStart = formatIsoDay(sMs);
        const newEnd = formatIsoDay(eMs);
        return sendAction(id, 'RESCHEDULE', { taskId: taskId, start: newStart, end: newEnd, deltaDays: deltaDays }).then(function(res){
            if (res && res.ok) {
                task.start = newStart;
                task.end = newEnd;
                render(id);
                if (res.message) showFeedback(id, true, res.message);
                const targets = (Array.isArray(res.reloadTargets) ? res.reloadTargets : inst.cfg.reloadTargets) || [];
                if (targets.length && window.FWWebEx && window.FWWebEx.Browse && typeof window.FWWebEx.Browse.reloadTargets === 'function') {
                    window.FWWebEx.Browse.reloadTargets(targets);
                }
            } else if (res && res.error) {
                showFeedback(id, false, res.error);
            }
            return res;
        });
    }
    function showLegend(id){
        const inst = instances[id];
        const slot = document.getElementById(id + '_feedback');
        if (!inst || !slot) return;
        const legs = Array.isArray(inst.cfg.legends) ? inst.cfg.legends : [];
        if (!legs.length) return;
        const itemsHtml = legs.map(function(l){
            return '<span class="d-inline-flex align-items-center gap-1 me-3"><span class="fwwebex-gantt-dot" style="background:' + esc(l.color) + ';"></span><span>' + esc(l.label) + '</span></span>';
        }).join('');
        slot.innerHTML = '<div class="alert alert-secondary alert-dismissible fade show py-2 px-3 small mb-2 d-flex flex-wrap align-items-center justify-content-between" role="alert"><div><strong class="me-2">Legenda:</strong>' + itemsHtml + '</div><button type="button" class="btn-close py-2" data-bs-dismiss="alert" aria-label="Fechar"></button></div>';
    }
    function mount(cfg){
        if (!cfg || !cfg.id) return;
        instances[cfg.id] = { cfg: cfg, selectedId: '' };
        const searchEl = document.getElementById(cfg.id + '_search');
        const viewEl = document.getElementById(cfg.id + '_view');
        const legEl = document.getElementById(cfg.id + '_legend');
        if (searchEl) searchEl.addEventListener('input', function(){ render(cfg.id); });
        if (viewEl) viewEl.addEventListener('change', function(){ cfg.viewMode = viewEl.value; render(cfg.id); });
        if (legEl) legEl.addEventListener('click', function(){ showLegend(cfg.id); });
        render(cfg.id);
    }
    return { mount, render, computeTimelineRange, computeBarGeometry, buildGanttMarkup, sendAction, onSelectTask, onShiftTask, showLegend };
})();
