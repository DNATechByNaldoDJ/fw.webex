window.FWWebEx = window.FWWebEx || {};
window.FWWebEx.RichEditor = window.FWWebEx.RichEditor || (function(){
    const instances = {};
    let reqSeq = 0;
    function esc(v){ if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(v);
        return String(v == null ? '' : v)
            .replace(/&/g,'&amp;').replace(/</g,'&lt;')
            .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }
    function sanitizeHtml(html){
        let s = String(html == null ? '' : html);
        s = s.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '');
        s = s.replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '');
        s = s.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
        s = s.replace(/href\s*=\s*("|')\s*javascript:[^"']*("|')/gi, 'href="#"');
        return s.trim();
    }
    function countStats(text){
        const clean = String(text || '').trim();
        const words = clean ? clean.split(/\s+/).length : 0;
        return { words: words, chars: clean.length };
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
        const reqId = 'rich_' + (++reqSeq) + '_' + Date.now();
        const payload = Object.assign({ id: reqId, targetId: id, browseId: id, action: action }, extra || {});
        return new Promise(function(resolve){
            let settled = false;
            const unsub = bridge.onAdvplToJs(function(evt, raw){
                if (evt !== 'FWWEBEX_RICHEDITOR_ACTION_RESULT') return;
                let data = {};
                try { data = typeof raw === 'string' ? JSON.parse(raw) : (raw || {}); } catch(_) { return; }
                if (data.id !== reqId) return;
                settled = true;
                if (typeof unsub === 'function') unsub();
                resolve(data);
            });
            setTimeout(function(){ if (!settled) { settled = true; if (typeof unsub === 'function') unsub(); resolve({ ok: false, error: 'Timeout' }); } }, 15000);
            bridge.send('FWWEBEX_RICHEDITOR_ACTION', JSON.stringify(payload));
        });
    }
    function updateCounts(id){
        const ed = document.getElementById(id + '_editor');
        const cnt = document.getElementById(id + '_counts');
        if (!ed || !cnt) return;
        const st = countStats(ed.textContent || ed.innerText || '');
        cnt.textContent = st.words + ' palavras | ' + st.chars + ' caracteres';
    }
    function insertVariable(id, key){
        const ed = document.getElementById(id + '_editor');
        if (!ed || !key) return;
        const token = '{{' + key + '}}';
        ed.focus();
        if (typeof document.execCommand === 'function') {
            try { document.execCommand('insertText', false, token); } catch(_) { ed.innerHTML += esc(token); }
        } else {
            ed.innerHTML += esc(token);
        }
        updateCounts(id);
    }
    function saveContent(id){
        const inst = instances[id];
        const ed = document.getElementById(id + '_editor');
        if (!inst || !ed) return Promise.resolve({ ok: false });
        const cleanHtml = sanitizeHtml(ed.innerHTML);
        const plain = String(ed.textContent || ed.innerText || '').trim();
        if (!plain && !cleanHtml) {
            showFeedback(id, false, 'Informe algum conteudo antes de salvar.');
            return Promise.resolve({ ok: false, error: 'Conteudo vazio' });
        }
        return sendAction(id, 'SAVE', { html: cleanHtml, plainText: plain }).then(function(res){
            const ok = !(res && res.ok === false);
            showFeedback(id, ok, (res && (res.message || res.error)) || 'Conteudo salvo.');
            if (ok && window.FWWebEx && window.FWWebEx.Browse && Array.isArray(inst.cfg.reloadTargets)) {
                window.FWWebEx.Browse.reloadTargets(inst.cfg.reloadTargets);
            }
            return res;
        });
    }
    function buildToolbar(id, readOnly){
        const bar = document.getElementById(id + '_toolbar');
        if (!bar) return;
        if (readOnly) { bar.classList.add('d-none'); return; }
        const btns = [
            { cmd: 'bold', label: 'B', title: 'Negrito' },
            { cmd: 'italic', label: 'I', title: 'Italico' },
            { cmd: 'underline', label: 'U', title: 'Sublinhado' },
            { cmd: 'insertUnorderedList', label: 'Lista', title: 'Lista com marcadores' },
            { cmd: 'insertOrderedList', label: '1.2.3', title: 'Lista numerada' },
            { cmd: 'removeFormat', label: 'Limpar', title: 'Limpar formatacao' }
        ];
        bar.innerHTML = btns.map(function(b){
            return '<button type="button" class="btn btn-sm btn-outline-secondary" data-cmd="' + b.cmd + '" title="' + esc(b.title) + '">' + esc(b.label) + '</button>';
        }).join('');
        bar.querySelectorAll('[data-cmd]').forEach(function(btn){
            btn.addEventListener('click', function(){
                const ed = document.getElementById(id + '_editor');
                if (ed) ed.focus();
                if (typeof document.execCommand === 'function') {
                    document.execCommand(btn.getAttribute('data-cmd'), false, null);
                }
                updateCounts(id);
            });
        });
    }
    function mount(cfg){
        if (!cfg || !cfg.id) return;
        instances[cfg.id] = { cfg: cfg };
        buildToolbar(cfg.id, !!cfg.readOnly);
        const ed = document.getElementById(cfg.id + '_editor');
        const varsSlot = document.getElementById(cfg.id + '_vars');
        const tplSel = document.getElementById(cfg.id + '_tpl');
        const btnSave = document.getElementById(cfg.id + '_save');
        if (ed) {
            ed.innerHTML = sanitizeHtml(cfg.content || '');
            ed.addEventListener('input', function(){ updateCounts(cfg.id); });
            updateCounts(cfg.id);
        }
        if (varsSlot) {
            const vars = Array.isArray(cfg.variables) ? cfg.variables : [];
            if (!vars.length || cfg.readOnly) {
                varsSlot.classList.add('d-none');
            } else {
                varsSlot.innerHTML = '<span class="small text-body-secondary me-1">Variaveis:</span>' + vars.map(function(v){
                    return '<button type="button" class="btn btn-sm btn-outline-info fwwebex-richeditor-var" data-var-key="' + esc(v.key) + '">{{' + esc(v.key) + '}}</button>';
                }).join('');
                varsSlot.querySelectorAll('[data-var-key]').forEach(function(b){
                    b.addEventListener('click', function(){ insertVariable(cfg.id, b.getAttribute('data-var-key')); });
                });
            }
        }
        if (tplSel) {
            tplSel.addEventListener('change', function(){
                const val = tplSel.value;
                const found = (cfg.templates || []).find(function(t){ return t.id === val; });
                if (found && ed) {
                    ed.innerHTML = sanitizeHtml(found.html || '');
                    updateCounts(cfg.id);
                }
            });
        }
        if (btnSave) {
            btnSave.addEventListener('click', function(){ saveContent(cfg.id); });
        }
    }
    return {
        mount: mount,
        sanitizeHtml: sanitizeHtml,
        countStats: countStats,
        insertVariable: insertVariable,
        saveContent: saveContent
    };
})();
