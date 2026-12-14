window.FWWebEx = window.FWWebEx || {};
window.FWWebEx.Approval = window.FWWebEx.Approval || (function(){
    const instances = {};
    let reqSeq = 0;
    function esc(v){ if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(v); return String(v == null ? '' : v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
    function statusBadge(st){
        const u = String(st || 'WAITING').toUpperCase();
        if (u === 'APPROVED') return '<span class="badge text-bg-success">Aprovado</span>';
        if (u === 'REJECTED') return '<span class="badge text-bg-danger">Rejeitado</span>';
        if (u === 'PENDING') return '<span class="badge text-bg-warning">Pendente</span>';
        return '<span class="badge text-bg-secondary">Aguardando</span>';
    }
    function buildFlowMarkup(cfg){
        const levels = Array.isArray(cfg && cfg.levels) ? cfg.levels : [];
        if (!levels.length) return '<div class="text-body-secondary small">Nenhum nivel configurado.</div>';
        return levels.map(function(lv){
            const st = String(lv.status || 'WAITING').toLowerCase();
            const cur = (cfg.currentLevel && cfg.currentLevel === lv.id) ? ' is-current' : '';
            return '<div class="fwwebex-approval-node status-' + esc(st) + cur + '" data-level-id="' + esc(lv.id) + '">' +
                '<div class="d-flex justify-content-between align-items-center mb-1">' +
                    '<span class="small fw-bold">Nivel ' + esc(lv.order) + ' - ' + esc(lv.role) + '</span>' +
                    statusBadge(lv.status) +
                '</div>' +
                '<div class="small">Aprovador: <strong>' + esc(lv.approver) + '</strong></div>' +
                (lv.dateTime ? '<div class="small text-body-secondary">' + esc(lv.dateTime) + '</div>' : '') +
                (lv.comment ? '<div class="small text-body-secondary mt-1 fst-italic">"' + esc(lv.comment) + '"</div>' : '') +
            '</div>';
        }).join('');
    }
    function showFeedback(id, ok, msg){
        const slot = document.getElementById(id + '_feedback');
        if (!slot || !msg) return;
        const cls = ok ? 'alert-success' : 'alert-danger';
        slot.innerHTML = '<div class="alert ' + cls + ' alert-dismissible fade show py-2 px-3 small mb-2" role="alert">' + esc(msg) + '<button type="button" class="btn-close py-2" data-bs-dismiss="alert" aria-label="Fechar"></button></div>';
    }
    function sendDecision(id, action, levelId, comment){
        const bridge = window.FWWebEx && window.FWWebEx.TWebChannel;
        if (!bridge) return Promise.resolve({ ok: false, error: 'TWebChannel indisponivel' });
        const reqId = 'apv_' + (++reqSeq) + '_' + Date.now();
        const payload = { id: reqId, targetId: id, browseId: id, action: action, levelId: levelId, comment: comment || '' };
        return new Promise(function(resolve){
            let settled = false;
            const unsub = bridge.onAdvplToJs(function(evt, raw){
                if (evt !== 'FWWEBEX_APPROVAL_ACTION_RESULT') return;
                let data = {};
                try { data = typeof raw === 'string' ? JSON.parse(raw) : (raw || {}); } catch(_) { return; }
                if (data.id !== reqId) return;
                settled = true;
                if (typeof unsub === 'function') unsub();
                resolve(data);
            });
            setTimeout(function(){ if (!settled) { settled = true; if (typeof unsub === 'function') unsub(); resolve({ ok: false, error: 'Timeout' }); } }, 15000);
            bridge.send('FWWEBEX_APPROVAL_ACTION', JSON.stringify(payload));
        });
    }
    function render(id){
        const inst = instances[id];
        const host = document.getElementById(id + '_host');
        if (!inst || !host) return;
        host.innerHTML = buildFlowMarkup(inst.cfg);
    }
    function decide(id, action){
        const inst = instances[id];
        if (!inst) return Promise.resolve({ ok: false });
        const reasonEl = document.getElementById(id + '_reason');
        const comment = reasonEl ? String(reasonEl.value || '').trim() : '';
        if (action === 'REJECT' && inst.cfg.requireRejectReason && !comment) {
            showFeedback(id, false, 'Informe a justificativa para rejeitar o nivel.');
            return Promise.resolve({ ok: false, error: 'Justificativa obrigatoria' });
        }
        return sendDecision(id, action, inst.cfg.currentLevel, comment).then(function(r){
            if (r && Array.isArray(r.levels)) inst.cfg.levels = r.levels;
            if (r && typeof r.currentLevel === 'string') inst.cfg.currentLevel = r.currentLevel;
            render(id);
            if (r && r.message) showFeedback(id, !!r.ok, r.message);
            if (r && !r.ok && r.error) showFeedback(id, false, r.error);
            if (r && r.ok && reasonEl) reasonEl.value = '';
            const targets = (r && Array.isArray(r.reloadTargets) ? r.reloadTargets : inst.cfg.reloadTargets) || [];
            if (targets.length && window.FWWebEx && window.FWWebEx.Browse && typeof window.FWWebEx.Browse.reloadTargets === 'function') {
                window.FWWebEx.Browse.reloadTargets(targets);
            }
            return r;
        });
    }
    function mount(cfg){
        if (!cfg || !cfg.id) return;
        instances[cfg.id] = { cfg: cfg };
        const appBtn = document.getElementById(cfg.id + '_approve');
        const rejBtn = document.getElementById(cfg.id + '_reject');
        if (appBtn) appBtn.addEventListener('click', function(){ decide(cfg.id, 'APPROVE'); });
        if (rejBtn) rejBtn.addEventListener('click', function(){ decide(cfg.id, 'REJECT'); });
        render(cfg.id);
    }
    return { mount, render, buildFlowMarkup, sendDecision, decide };
})();
