window.FWWebEx = window.FWWebEx || {};
window.FWWebEx.Signature = window.FWWebEx.Signature || (function(){
    const instances = {};
    let reqSeq = 0;
    function esc(v){ if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(v); return String(v == null ? '' : v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
    function showFeedback(id, ok, msg){
        const slot = document.getElementById(id + '_feedback');
        if (!slot || !msg) return;
        const cls = ok ? 'alert-success' : 'alert-danger';
        slot.innerHTML = '<div class="alert ' + cls + ' alert-dismissible fade show py-2 px-3 small mb-2" role="alert">' + esc(msg) + '<button type="button" class="btn-close py-2" data-bs-dismiss="alert" aria-label="Fechar"></button></div>';
    }
    function sendSignature(id, action, payload){
        const bridge = window.FWWebEx && window.FWWebEx.TWebChannel;
        if (!bridge) return Promise.resolve({ ok: false, error: 'TWebChannel indisponivel' });
        const reqId = 'sig_' + (++reqSeq) + '_' + Date.now();
        const msg = Object.assign({ id: reqId, targetId: id, browseId: id, action: action }, payload || {});
        return new Promise(function(resolve){
            let settled = false;
            const unsub = bridge.onAdvplToJs(function(evt, raw){
                if (evt !== 'FWWEBEX_SIGNATURE_SAVE_RESULT') return;
                let data = {};
                try { data = typeof raw === 'string' ? JSON.parse(raw) : (raw || {}); } catch(_) { return; }
                if (data.id !== reqId) return;
                settled = true;
                if (typeof unsub === 'function') unsub();
                resolve(data);
            });
            setTimeout(function(){ if (!settled) { settled = true; if (typeof unsub === 'function') unsub(); resolve({ ok: false, error: 'Timeout' }); } }, 15000);
            bridge.send('FWWEBEX_SIGNATURE_SAVE', JSON.stringify(msg));
        });
    }
    function clearCanvas(id){
        const inst = instances[id];
        if (!inst || !inst.canvas) return;
        const ctx = inst.ctx;
        if (ctx) ctx.clearRect(0, 0, inst.canvas.width, inst.canvas.height);
        inst.hasStroke = false;
    }
    function saveSignature(id){
        const inst = instances[id];
        if (!inst) return Promise.resolve({ ok: false });
        if (!inst.hasStroke) {
            showFeedback(id, false, 'Desenhe a assinatura antes de confirmar.');
            return Promise.resolve({ ok: false, error: 'Assinatura vazia' });
        }
        const signerEl = document.getElementById(inst.cfg.signerId || (id + '_signer'));
        const signerName = signerEl ? String(signerEl.value || '').trim() : '';
        const dataUrl = inst.canvas && typeof inst.canvas.toDataURL === 'function' ? inst.canvas.toDataURL('image/png') : '';
        return sendSignature(id, 'SAVE', { signerName: signerName, documentRef: inst.cfg.documentRef || '', dataUrl: dataUrl }).then(function(r){
            if (r && r.message) showFeedback(id, !!r.ok, r.message);
            if (r && !r.ok && r.error) showFeedback(id, false, r.error);
            const targets = (r && Array.isArray(r.reloadTargets) ? r.reloadTargets : inst.cfg.reloadTargets) || [];
            if (targets.length && window.FWWebEx && window.FWWebEx.Browse && typeof window.FWWebEx.Browse.reloadTargets === 'function') {
                window.FWWebEx.Browse.reloadTargets(targets);
            }
            return r;
        });
    }
    function mount(cfg){
        if (!cfg || !cfg.id) return;
        const canvas = document.getElementById(cfg.canvasId || (cfg.id + '_canvas'));
        const ctx = canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
        const inst = { cfg: cfg, canvas: canvas, ctx: ctx, drawing: false, hasStroke: false };
        instances[cfg.id] = inst;
        if (canvas && ctx) {
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.strokeStyle = cfg.penColor || '#0d6efd';
            ctx.lineWidth = Number(cfg.penWidth || 2.5);
            const getPos = function(ev){
                const rect = canvas.getBoundingClientRect();
                const pt = ev.touches && ev.touches[0] ? ev.touches[0] : ev;
                const sx = rect.width ? (canvas.width / rect.width) : 1;
                const sy = rect.height ? (canvas.height / rect.height) : 1;
                return { x: (pt.clientX - rect.left) * sx, y: (pt.clientY - rect.top) * sy };
            };
            const start = function(ev){
                inst.drawing = true;
                inst.hasStroke = true;
                const p = getPos(ev);
                ctx.beginPath();
                ctx.moveTo(p.x, p.y);
            };
            const move = function(ev){
                if (!inst.drawing) return;
                if (ev.cancelable) ev.preventDefault();
                const p = getPos(ev);
                ctx.lineTo(p.x, p.y);
                ctx.stroke();
            };
            const end = function(){ inst.drawing = false; };
            canvas.addEventListener('pointerdown', start);
            canvas.addEventListener('pointermove', move);
            canvas.addEventListener('pointerup', end);
            canvas.addEventListener('pointerleave', end);
        }
        const clrBtn = document.getElementById(cfg.id + '_clear');
        const savBtn = document.getElementById(cfg.id + '_save');
        if (clrBtn) clrBtn.addEventListener('click', function(){ clearCanvas(cfg.id); });
        if (savBtn) savBtn.addEventListener('click', function(){ saveSignature(cfg.id); });
    }
    return { mount, clearCanvas, saveSignature, sendSignature };
})();
