window.FWWebEx = window.FWWebEx || {};
window.FWWebEx.Notifications = window.FWWebEx.Notifications || (function(){
    const instances = {};
    let reqSeq = 0;
    function esc(v){ if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(v);
        return String(v == null ? '' : v)
            .replace(/&/g,'&amp;').replace(/</g,'&lt;')
            .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }
    function countUnread(items){
        return (Array.isArray(items) ? items : []).filter(function(it){ return !it.read; }).length;
    }
    function filterItems(items, severity){
        const list = Array.isArray(items) ? items : [];
        const sev = String(severity || 'ALL').toUpperCase();
        if (sev === 'ALL') return list;
        return list.filter(function(it){ return String(it.severity || 'INFO').toUpperCase() === sev; });
    }
    function badgeClass(sev){
        const s = String(sev || 'INFO').toUpperCase();
        if (s === 'SUCCESS') return 'text-bg-success';
        if (s === 'WARN') return 'text-bg-warning';
        if (s === 'ERROR') return 'text-bg-danger';
        return 'text-bg-info';
    }
    function buildMarkup(items, severity){
        const list = filterItems(items, severity);
        if (!list.length) {
            return '<div class="text-body-secondary small py-3 text-center">Nenhuma notificacao para o filtro selecionado.</div>';
        }
        return list.map(function(it){
            const sev = String(it.severity || 'INFO').toUpperCase();
            const cls = 'fwwebex-notify-card sev-' + sev.toLowerCase() + (it.read ? '' : ' unread');
            const btnRead = !it.read
                ? '<button type="button" class="btn btn-sm btn-outline-secondary" data-notify-read="' + esc(it.id) + '">Marcar lida</button>'
                : '<span class="badge text-bg-secondary">Lida</span>';
            const btnAct = it.actionLabel
                ? '<button type="button" class="btn btn-sm btn-outline-primary" data-notify-act="' + esc(it.id) + '">' + esc(it.actionLabel) + '</button>'
                : '';
            return '<div class="' + cls + '" data-notify-id="' + esc(it.id) + '">' +
                '<div class="d-flex justify-content-between align-items-start gap-2">' +
                    '<div><div class="fw-semibold">' + esc(it.title) + ' <span class="badge ' + badgeClass(sev) + ' ms-1">' + esc(sev) + '</span></div>' +
                    '<div class="small text-body-secondary mt-1">' + esc(it.message) + '</div>' +
                    (it.timestamp ? '<div class="small text-body-secondary mt-1">' + esc(it.timestamp) + '</div>' : '') +
                    '</div>' +
                    '<div class="d-flex flex-wrap gap-1 align-items-center">' + btnAct + btnRead + '</div>' +
                '</div>' +
            '</div>';
        }).join('');
    }
    function showFeedback(id, ok, msg){
        const slot = document.getElementById(id + '_feedback');
        if (!slot || !msg) return;
        const cls = ok ? 'alert-success' : 'alert-danger';
        slot.innerHTML = '<div class="alert ' + cls + ' alert-dismissible fade show py-2 px-3 small mb-2" role="alert">' + esc(msg) + '<button type="button" class="btn-close py-2" data-bs-dismiss="alert" aria-label="Fechar"></button></div>';
    }
    function pushToast(id, item){
        const host = document.getElementById(id + '_toasts');
        if (!host || !item) return;
        const el = document.createElement('div');
        el.className = 'toast show border shadow-sm';
        el.innerHTML = '<div class="toast-header py-1"><strong class="me-auto small">' + esc(item.title) + '</strong><button type="button" class="btn-close" aria-label="Fechar"></button></div><div class="toast-body small py-2">' + esc(item.message) + '</div>';
        const btn = el.querySelector('.btn-close');
        if (btn) btn.addEventListener('click', function(){ el.remove(); });
        host.appendChild(el);
        setTimeout(function(){ if (el.parentNode) el.remove(); }, 5000);
    }
    function sendAction(id, action, extra){
        const bridge = window.FWWebEx && window.FWWebEx.TWebChannel;
        if (!bridge) return Promise.resolve({ ok: false, error: 'TWebChannel indisponivel' });
        const reqId = 'ntf_' + (++reqSeq) + '_' + Date.now();
        const payload = Object.assign({ id: reqId, targetId: id, browseId: id, action: action }, extra || {});
        return new Promise(function(resolve){
            let settled = false;
            const unsub = bridge.onAdvplToJs(function(evt, raw){
                if (evt !== 'FWWEBEX_NOTIFY_ACTION_RESULT') return;
                let data = {};
                try { data = typeof raw === 'string' ? JSON.parse(raw) : (raw || {}); } catch(_) { return; }
                if (data.id !== reqId) return;
                settled = true;
                if (typeof unsub === 'function') unsub();
                resolve(data);
            });
            setTimeout(function(){ if (!settled) { settled = true; if (typeof unsub === 'function') unsub(); resolve({ ok: false, error: 'Timeout' }); } }, 15000);
            bridge.send('FWWEBEX_NOTIFY_ACTION', JSON.stringify(payload));
        });
    }
    function render(id){
        const inst = instances[id];
        if (!inst) return;
        const listEl = document.getElementById(id + '_list');
        const badgeEl = document.getElementById(id + '_badge');
        const sevEl = document.getElementById(id + '_severity');
        const sev = sevEl ? sevEl.value : 'ALL';
        if (badgeEl) badgeEl.textContent = String(countUnread(inst.cfg.items));
        if (listEl) {
            listEl.innerHTML = buildMarkup(inst.cfg.items, sev);
            listEl.querySelectorAll('[data-notify-read]').forEach(function(btn){
                btn.addEventListener('click', function(){ triggerAction(id, 'MARK_READ', btn.getAttribute('data-notify-read')); });
            });
            listEl.querySelectorAll('[data-notify-act]').forEach(function(btn){
                btn.addEventListener('click', function(){ triggerAction(id, 'OPEN_ACTION', btn.getAttribute('data-notify-act')); });
            });
        }
    }
    function triggerAction(id, action, itemId){
        const inst = instances[id];
        if (!inst) return Promise.resolve({ ok: false });
        return sendAction(id, action, { itemId: itemId || '' }).then(function(res){
            const ok = !(res && res.ok === false);
            if (ok && Array.isArray(res.items)) {
                inst.cfg.items = res.items;
            } else if (ok && action === 'MARK_READ' && itemId) {
                (inst.cfg.items || []).forEach(function(it){ if (it.id === itemId) it.read = true; });
            } else if (ok && action === 'MARK_ALL_READ') {
                (inst.cfg.items || []).forEach(function(it){ it.read = true; });
            }
            render(id);
            if (res && res.toast) pushToast(id, res.toast);
            showFeedback(id, ok, (res && (res.message || res.error)) || 'Acao processada.');
            if (ok && (!res || res.refresh !== false) && window.FWWebEx && window.FWWebEx.Browse && Array.isArray(inst.cfg.reloadTargets)) {
                window.FWWebEx.Browse.reloadTargets(inst.cfg.reloadTargets);
            }
            return res;
        });
    }
    function mount(cfg){
        if (!cfg || !cfg.id) return;
        instances[cfg.id] = { cfg: cfg };
        render(cfg.id);
        const sevEl = document.getElementById(cfg.id + '_severity');
        const btnAll = document.getElementById(cfg.id + '_readall');
        const btnSync = document.getElementById(cfg.id + '_sync');
        if (sevEl) sevEl.addEventListener('change', function(){ render(cfg.id); });
        if (btnAll) btnAll.addEventListener('click', function(){ triggerAction(cfg.id, 'MARK_ALL_READ', ''); });
        if (btnSync) btnSync.addEventListener('click', function(){ triggerAction(cfg.id, 'SYNC', ''); });
    }
    return {
        mount: mount,
        countUnread: countUnread,
        filterItems: filterItems,
        buildMarkup: buildMarkup,
        triggerAction: triggerAction,
        pushToast: pushToast
    };
})();
