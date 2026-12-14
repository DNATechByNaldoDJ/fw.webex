window.FWWebEx = window.FWWebEx || {};
window.FWWebEx.Timeline = window.FWWebEx.Timeline || (function(){
    const instances = {};
    let reqSeq = 0;
    function esc(v){ if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(v); return String(v == null ? '' : v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
    function statusBadgeClass(s){
        const u = String(s || 'INFO').toUpperCase();
        if (u === 'SUCCESS') return 'text-bg-success';
        if (u === 'WARNING') return 'text-bg-warning';
        if (u === 'DANGER') return 'text-bg-danger';
        if (u === 'PRIMARY') return 'text-bg-primary';
        if (u === 'SECONDARY') return 'text-bg-secondary';
        return 'text-bg-info';
    }
    function filterItems(items, query, statusFilter){
        const q = String(query || '').trim().toLowerCase();
        const st = String(statusFilter || 'ALL').toUpperCase();
        return (Array.isArray(items) ? items : []).filter(function(it){
            const itStatus = String(it && it.status || 'INFO').toUpperCase();
            if (st !== 'ALL' && itStatus !== st) return false;
            if (!q) return true;
            const hay = [it.title, it.description, it.user, it.badge, it.dateTime].map(function(x){ return String(x || '').toLowerCase(); }).join(' ');
            return hay.indexOf(q) !== -1;
        });
    }
    function buildTimelineMarkup(cfg, items, selectedId){
        if (!Array.isArray(items) || !items.length) {
            return '<div class="text-body-secondary small py-2">' + esc(cfg && cfg.emptyText || 'Nenhum evento encontrado.') + '</div>';
        }
        return items.map(function(it){
            const st = String(it.status || 'INFO').toLowerCase();
            const selCls = (selectedId && selectedId === it.id) ? ' is-selected' : '';
            const badgeHtml = it.badge ? '<span class="badge ' + statusBadgeClass(it.status) + '">' + esc(it.badge) + '</span>' : '';
            const userHtml = it.user ? '<span class="text-body-secondary small">Por: ' + esc(it.user) + '</span>' : '';
            const descHtml = it.description ? '<div class="small text-body-secondary mt-1">' + esc(it.description) + '</div>' : '';
            return '<div class="fwwebex-timeline-item' + selCls + '" data-item-id="' + esc(it.id) + '" tabindex="0" role="button">' +
                '<span class="fwwebex-timeline-dot status-' + esc(st) + '"></span>' +
                '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2">' +
                    '<div class="fw-semibold small">' + esc(it.title) + '</div>' +
                    '<div class="d-flex align-items-center gap-2">' + badgeHtml + '<span class="small text-body-secondary">' + esc(it.dateTime) + '</span></div>' +
                '</div>' +
                descHtml +
                (userHtml ? '<div class="mt-1">' + userHtml + '</div>' : '') +
            '</div>';
        }).join('');
    }
    function showFeedback(id, ok, msg){
        const slot = document.getElementById(id + '_feedback');
        if (!slot || !msg) return;
        const cls = ok ? 'alert-success' : 'alert-danger';
        slot.innerHTML = '<div class="alert ' + cls + ' alert-dismissible fade show py-2 px-3 small mb-2" role="alert">' + esc(msg) + '<button type="button" class="btn-close py-2" data-bs-dismiss="alert" aria-label="Fechar"></button></div>';
    }
    function render(id){
        const inst = instances[id];
        if (!inst) return;
        const listEl = document.getElementById(id + '_list');
        const countEl = document.getElementById(id + '_count');
        const searchEl = document.getElementById(id + '_search');
        const statusEl = document.getElementById(id + '_status');
        const filtered = filterItems(inst.cfg.items, searchEl ? searchEl.value : '', statusEl ? statusEl.value : 'ALL');
        if (countEl) countEl.textContent = String(filtered.length);
        if (listEl) {
            listEl.innerHTML = buildTimelineMarkup(inst.cfg, filtered, inst.selectedId);
            listEl.querySelectorAll('.fwwebex-timeline-item').forEach(function(el){
                el.addEventListener('click', function(){ onSelectItem(id, el.getAttribute('data-item-id')); });
                el.addEventListener('keydown', function(e){ if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectItem(id, el.getAttribute('data-item-id')); } });
            });
        }
    }
    function sendAction(id, action, extra){
        const bridge = window.FWWebEx && window.FWWebEx.TWebChannel;
        if (!bridge) return Promise.resolve({ ok: false, error: 'TWebChannel indisponivel' });
        const reqId = 'tl_' + (++reqSeq) + '_' + Date.now();
        const payload = Object.assign({ id: reqId, targetId: id, browseId: id, action: action }, extra || {});
        return new Promise(function(resolve){
            let settled = false;
            const unsub = bridge.onAdvplToJs(function(evt, raw){
                if (evt !== 'FWWEBEX_TIMELINE_ACTION_RESULT') return;
                let data = {};
                try { data = typeof raw === 'string' ? JSON.parse(raw) : (raw || {}); } catch(_) { return; }
                if (data.id !== reqId) return;
                settled = true;
                if (typeof unsub === 'function') unsub();
                resolve(data);
            });
            setTimeout(function(){ if (!settled) { settled = true; if (typeof unsub === 'function') unsub(); resolve({ ok: false, error: 'Timeout' }); } }, 15000);
            bridge.send('FWWEBEX_TIMELINE_ACTION', JSON.stringify(payload));
        });
    }
    function onSelectItem(id, itemId){
        const inst = instances[id];
        if (!inst) return;
        inst.selectedId = itemId;
        render(id);
        return sendAction(id, 'CLICK', { itemId: itemId }).then(function(res){
            if (res && res.message) showFeedback(id, !!res.ok, res.message);
            if (res && !res.ok && res.error) showFeedback(id, false, res.error);
            const targets = (res && Array.isArray(res.reloadTargets) ? res.reloadTargets : inst.cfg.reloadTargets) || [];
            if (targets.length && window.FWWebEx && window.FWWebEx.Browse && typeof window.FWWebEx.Browse.reloadTargets === 'function') {
                window.FWWebEx.Browse.reloadTargets(targets);
            }
            return res;
        });
    }
    function refresh(id){
        const inst = instances[id];
        if (!inst) return Promise.resolve({ ok: false });
        return sendAction(id, 'REFRESH', {}).then(function(res){
            if (res && Array.isArray(res.items)) { inst.cfg.items = res.items; render(id); }
            if (res && res.message) showFeedback(id, !!res.ok, res.message);
            return res;
        });
    }
    function setItems(id, items){
        const inst = instances[id];
        if (!inst) return;
        inst.cfg.items = Array.isArray(items) ? items : [];
        render(id);
    }
    function mount(cfg){
        if (!cfg || !cfg.id) return;
        instances[cfg.id] = { cfg: cfg, selectedId: '' };
        const searchEl = document.getElementById(cfg.id + '_search');
        const statusEl = document.getElementById(cfg.id + '_status');
        const refreshEl = document.getElementById(cfg.id + '_refresh');
        if (searchEl) searchEl.addEventListener('input', function(){ render(cfg.id); });
        if (statusEl) statusEl.addEventListener('change', function(){ render(cfg.id); });
        if (refreshEl) refreshEl.addEventListener('click', function(){ refresh(cfg.id); });
        render(cfg.id);
    }
    return { mount, render, filterItems, buildTimelineMarkup, sendAction, onSelectItem, refresh, setItems };
})();
