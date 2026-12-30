window.FWWebEx = window.FWWebEx || {};
window.FWWebEx.CommandPalette = window.FWWebEx.CommandPalette || (function(){
    const instances = {};
    let reqSeq = 0;
    function esc(v){ if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(v);
        return String(v == null ? '' : v)
            .replace(/&/g,'&amp;').replace(/</g,'&lt;')
            .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }
    function fuzzyMatch(item, query){
        const q = String(query || '').trim().toLowerCase();
        if (!q) return true;
        const hay = [item.id, item.title, item.category, item.description, item.shortcut]
            .filter(Boolean).join(' ').toLowerCase();
        if (hay.indexOf(q) >= 0) return true;
        let qi = 0;
        for (let i = 0; i < hay.length && qi < q.length; i++) {
            if (hay[i] === q[qi]) qi++;
        }
        return qi === q.length;
    }
    function filterCommands(commands, query){
        const list = Array.isArray(commands) ? commands : [];
        return list.filter(function(item){ return fuzzyMatch(item, query); });
    }
    function buildListMarkup(commands, activeIndex){
        const list = Array.isArray(commands) ? commands : [];
        if (!list.length) {
            return '<div class="list-group-item text-body-secondary small py-3 text-center">Nenhum comando encontrado.</div>';
        }
        return list.map(function(cmd, idx){
            const cls = 'list-group-item list-group-item-action fwwebex-cmdpalette-item' + (idx === activeIndex ? ' active' : '');
            const kbd = cmd.shortcut ? '<span class="fwwebex-cmdpalette-kbd">' + esc(cmd.shortcut) + '</span>' : '';
            const desc = cmd.description ? '<div class="small text-body-secondary">' + esc(cmd.description) + '</div>' : '';
            return '<button type="button" class="' + cls + '" data-cmd-id="' + esc(cmd.id) + '" data-cmd-idx="' + idx + '">' +
                '<div class="text-start"><div class="fw-semibold">' + esc(cmd.title) + ' <span class="badge text-bg-secondary ms-1">' + esc(cmd.category || 'Geral') + '</span></div>' + desc + '</div>' +
                kbd +
            '</button>';
        }).join('');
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
        const reqId = 'cmd_' + (++reqSeq) + '_' + Date.now();
        const payload = Object.assign({ id: reqId, targetId: id, browseId: id, action: action }, extra || {});
        return new Promise(function(resolve){
            let settled = false;
            const unsub = bridge.onAdvplToJs(function(evt, raw){
                if (evt !== 'FWWEBEX_CMDPALETTE_ACTION_RESULT') return;
                let data = {};
                try { data = typeof raw === 'string' ? JSON.parse(raw) : (raw || {}); } catch(_) { return; }
                if (data.id !== reqId) return;
                settled = true;
                if (typeof unsub === 'function') unsub();
                resolve(data);
            });
            setTimeout(function(){ if (!settled) { settled = true; if (typeof unsub === 'function') unsub(); resolve({ ok: false, error: 'Timeout' }); } }, 15000);
            bridge.send('FWWEBEX_CMDPALETTE_ACTION', JSON.stringify(payload));
        });
    }
    function reloadTargets(cfg){
        if (window.FWWebEx && window.FWWebEx.Browse && Array.isArray(cfg.reloadTargets)) {
            window.FWWebEx.Browse.reloadTargets(cfg.reloadTargets);
        }
    }
    function executeCommand(id, cmdId){
        const inst = instances[id];
        if (!inst || !cmdId) return Promise.resolve({ ok: false });
        if (inst.recent.indexOf(cmdId) < 0) {
            inst.recent.unshift(cmdId);
            if (inst.recent.length > 5) inst.recent.pop();
        }
        const recentEl = document.getElementById(id + '_recent');
        if (recentEl) {
            recentEl.textContent = inst.recent.length ? ('Recentes: ' + inst.recent.join(' | ')) : '';
        }
        closeModal(id);
        return sendAction(id, 'EXECUTE', { commandId: cmdId }).then(function(res){
            const ok = !(res && res.ok === false);
            showFeedback(id, ok, (res && (res.message || res.error)) || ('Comando executado: ' + cmdId));
            if (ok && (!res || res.refresh !== false)) reloadTargets(inst.cfg);
            return res;
        });
    }
    function renderAll(id){
        const inst = instances[id];
        if (!inst) return;
        const inlineSearch = document.getElementById(id + '_inline_search');
        const inlineList = document.getElementById(id + '_inline_list');
        const modalInp = document.getElementById(id + '_modal_input');
        const modalList = document.getElementById(id + '_modal_list');
        if (inlineList) {
            const items = filterCommands(inst.cfg.commands, inlineSearch ? inlineSearch.value : '');
            inlineList.innerHTML = buildListMarkup(items, inst.inlineActive);
            bindItems(id, inlineList);
        }
        if (modalList) {
            const items = filterCommands(inst.cfg.commands, modalInp ? modalInp.value : '');
            if (inst.modalActive >= items.length) inst.modalActive = Math.max(0, items.length - 1);
            modalList.innerHTML = buildListMarkup(items, inst.modalActive);
            bindItems(id, modalList);
        }
    }
    function bindItems(id, container){
        container.querySelectorAll('[data-cmd-id]').forEach(function(btn){
            btn.addEventListener('click', function(){
                executeCommand(id, btn.getAttribute('data-cmd-id'));
            });
        });
    }
    function openModal(id){
        const modal = document.getElementById(id + '_modal');
        const inp = document.getElementById(id + '_modal_input');
        const inst = instances[id];
        if (!modal || !inst) return;
        inst.modalActive = 0;
        modal.classList.remove('d-none');
        renderAll(id);
        if (inp) { inp.value = ''; inp.focus(); }
    }
    function closeModal(id){
        const modal = document.getElementById(id + '_modal');
        if (modal) modal.classList.add('d-none');
    }
    function mount(cfg){
        if (!cfg || !cfg.id) return;
        instances[cfg.id] = { cfg: cfg, inlineActive: 0, modalActive: 0, recent: [] };
        renderAll(cfg.id);
        const btnOpen = document.getElementById(cfg.id + '_open');
        const inlineSearch = document.getElementById(cfg.id + '_inline_search');
        const modal = document.getElementById(cfg.id + '_modal');
        const modalInp = document.getElementById(cfg.id + '_modal_input');
        if (btnOpen) btnOpen.addEventListener('click', function(){ openModal(cfg.id); });
        if (inlineSearch) inlineSearch.addEventListener('input', function(){ instances[cfg.id].inlineActive = 0; renderAll(cfg.id); });
        if (modal) {
            var _mdOnBg = false;
            modal.addEventListener('mousedown', function (ev) { _mdOnBg = (ev.target === modal); });
            modal.addEventListener('click', function (ev) { if (_mdOnBg && ev.target === modal) closeModal(cfg.id); _mdOnBg = false; });
        }
        if (modalInp) {
            modalInp.addEventListener('input', function(){ instances[cfg.id].modalActive = 0; renderAll(cfg.id); });
            modalInp.addEventListener('keydown', function(ev){
                const inst = instances[cfg.id];
                const items = filterCommands(inst.cfg.commands, modalInp.value);
                if (ev.key === 'ArrowDown') { ev.preventDefault(); inst.modalActive = Math.min(items.length - 1, inst.modalActive + 1); renderAll(cfg.id); }
                else if (ev.key === 'ArrowUp') { ev.preventDefault(); inst.modalActive = Math.max(0, inst.modalActive - 1); renderAll(cfg.id); }
                else if (ev.key === 'Enter' && items[inst.modalActive]) { ev.preventDefault(); executeCommand(cfg.id, items[inst.modalActive].id); }
                else if (ev.key === 'Escape') { ev.preventDefault(); closeModal(cfg.id); }
            });
        }
        if (cfg.globalHotkey && !window.__fwwebexCmdPaletteKeyBound) {
            window.__fwwebexCmdPaletteKeyBound = cfg.id;
            document.addEventListener('keydown', function(ev){
                if ((ev.ctrlKey || ev.metaKey) && String(ev.key || '').toLowerCase() === 'k') {
                    ev.preventDefault();
                    openModal(window.__fwwebexCmdPaletteKeyBound);
                }
            });
        }
    }
    return {
        mount: mount,
        fuzzyMatch: fuzzyMatch,
        filterCommands: filterCommands,
        buildListMarkup: buildListMarkup,
        executeCommand: executeCommand,
        openModal: openModal,
        closeModal: closeModal
    };
})();
