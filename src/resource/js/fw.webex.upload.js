window.FWWebEx = window.FWWebEx || {};
window.FWWebEx.Upload = window.FWWebEx.Upload || (function(){
    const instances = {};
    let reqSeq = 0;
    function esc(v){ if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(v); return String(v == null ? '' : v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
    function formatSize(bytes){
        const n = Number(bytes || 0);
        if (n < 1024) return n + ' B';
        if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
        return (n / 1048576).toFixed(2) + ' MB';
    }
    function validateFile(file, cfg, currentCount){
        if (!file || !file.name) return { ok: false, error: 'Arquivo invalido.' };
        const maxFiles = Number(cfg && cfg.maxFiles || 5);
        if (Number(currentCount || 0) >= maxFiles) return { ok: false, error: 'Limite de ' + maxFiles + ' arquivo(s) atingido.' };
        const maxBytes = Number(cfg && cfg.maxFileSizeMB || 10) * 1024 * 1024;
        if (Number(file.size || 0) > maxBytes) return { ok: false, error: 'Arquivo excede ' + (cfg && cfg.maxFileSizeMB || 10) + ' MB.' };
        const accept = String(cfg && cfg.accept || '').trim();
        if (accept) {
            const allowed = accept.split(',').map(function(s){ return s.trim().toLowerCase(); }).filter(Boolean);
            const nameLow = String(file.name).toLowerCase();
            const typeLow = String(file.type || '').toLowerCase();
            const match = allowed.some(function(rule){
                if (rule.startsWith('.')) return nameLow.endsWith(rule);
                if (rule.endsWith('/*')) return typeLow.startsWith(rule.slice(0, -1));
                return typeLow === rule;
            });
            if (!match) return { ok: false, error: 'Tipo nao permitido (' + accept + ').' };
        }
        return { ok: true };
    }
    function sliceBase64Chunks(base64Str, chunkSizeChars){
        const str = String(base64Str || '');
        const size = Math.max(1024, Number(chunkSizeChars || 65536));
        if (!str.length) return [''];
        const chunks = [];
        for (let i = 0; i < str.length; i += size) {
            chunks.push(str.slice(i, i + size));
        }
        return chunks;
    }
    function showFeedback(id, ok, msg){
        const slot = document.getElementById(id + '_feedback');
        if (!slot || !msg) return;
        const cls = ok ? 'alert-success' : 'alert-danger';
        slot.innerHTML = '<div class="alert ' + cls + ' alert-dismissible fade show py-2 px-3 small mb-2" role="alert">' + esc(msg) + '<button type="button" class="btn-close py-2" data-bs-dismiss="alert" aria-label="Fechar"></button></div>';
    }
    function sendChunk(id, payload){
        const bridge = window.FWWebEx && window.FWWebEx.TWebChannel;
        if (!bridge) return Promise.resolve({ ok: false, error: 'TWebChannel indisponivel' });
        const reqId = 'up_' + (++reqSeq) + '_' + Date.now();
        const msg = Object.assign({ id: reqId, targetId: id, browseId: id }, payload || {});
        return new Promise(function(resolve){
            let settled = false;
            const unsub = bridge.onAdvplToJs(function(evt, raw){
                if (evt !== 'FWWEBEX_UPLOAD_CHUNK_RESULT') return;
                let data = {};
                try { data = typeof raw === 'string' ? JSON.parse(raw) : (raw || {}); } catch(_) { return; }
                if (data.id !== reqId) return;
                settled = true;
                if (typeof unsub === 'function') unsub();
                resolve(data);
            });
            setTimeout(function(){ if (!settled) { settled = true; if (typeof unsub === 'function') unsub(); resolve({ ok: false, error: 'Timeout no envio do chunk' }); } }, 20000);
            bridge.send('FWWEBEX_UPLOAD_CHUNK', JSON.stringify(msg));
        });
    }
    function renderQueue(id){
        const inst = instances[id];
        const qEl = document.getElementById(id + '_queue');
        if (!inst || !qEl) return;
        if (!inst.queue.length) { qEl.innerHTML = ''; return; }
        qEl.innerHTML = inst.queue.map(function(item){
            const badgeCls = item.status === 'DONE' ? 'text-bg-success' : (item.status === 'ERROR' ? 'text-bg-danger' : (item.status === 'UPLOADING' ? 'text-bg-primary' : 'text-bg-secondary'));
            const statusTxt = item.status === 'DONE' ? 'Concluido' : (item.status === 'ERROR' ? 'Erro' : (item.status === 'UPLOADING' ? 'Enviando...' : 'Na fila'));
            const barCls = item.status === 'DONE' ? 'bg-success' : (item.status === 'ERROR' ? 'bg-danger' : 'bg-primary');
            return '<div class="fwwebex-upload-item" data-upload-id="' + esc(item.uploadId) + '">' +
                '<div class="d-flex justify-content-between align-items-center gap-2 mb-1">' +
                    '<div class="small fw-semibold text-truncate">' + esc(item.file.name) + ' <span class="text-body-secondary fw-normal">(' + formatSize(item.file.size) + ')</span></div>' +
                    '<div class="d-flex align-items-center gap-2">' +
                        '<span class="badge ' + badgeCls + '">' + statusTxt + '</span>' +
                        '<button type="button" class="btn btn-sm btn-outline-danger py-0 px-2 fwwebex-up-remove" data-upload-id="' + esc(item.uploadId) + '">Remover</button>' +
                    '</div>' +
                '</div>' +
                '<div class="progress" style="height: 6px;"><div class="progress-bar ' + barCls + '" style="width: ' + item.progress + '%"></div></div>' +
                (item.error ? '<div class="small text-danger mt-1">' + esc(item.error) + '</div>' : '') +
            '</div>';
        }).join('');
        qEl.querySelectorAll('.fwwebex-up-remove').forEach(function(btn){
            btn.addEventListener('click', function(){ removeItem(id, btn.getAttribute('data-upload-id')); });
        });
    }
    function removeItem(id, uploadId){
        const inst = instances[id];
        if (!inst) return;
        const item = inst.queue.find(function(x){ return x.uploadId === uploadId; });
        inst.queue = inst.queue.filter(function(x){ return x.uploadId !== uploadId; });
        renderQueue(id);
        if (item && (item.status === 'DONE' || item.status === 'UPLOADING')) {
            sendChunk(id, { action: 'REMOVE', uploadId: uploadId, fileName: item.file.name });
        }
    }
    function readFileAsBase64(file){
        return new Promise(function(resolve, reject){
            const reader = new FileReader();
            reader.onload = function(){
                const res = String(reader.result || '');
                const idx = res.indexOf(',');
                resolve(idx >= 0 ? res.slice(idx + 1) : res);
            };
            reader.onerror = function(){ reject(new Error('Falha ao ler arquivo local')); };
            reader.readAsDataURL(file);
        });
    }
    async function uploadItem(id, item){
        const inst = instances[id];
        if (!inst || !item) return { ok: false };
        item.status = 'UPLOADING';
        item.progress = 5;
        renderQueue(id);
        try {
            const b64 = await readFileAsBase64(item.file);
            const chunkChars = Number(inst.cfg.chunkSizeKB || 64) * 1024;
            const chunks = sliceBase64Chunks(b64, chunkChars);
            let lastRes = { ok: true };
            for (let i = 0; i < chunks.length; i++) {
                lastRes = await sendChunk(id, {
                    action: 'CHUNK',
                    uploadId: item.uploadId,
                    fileName: item.file.name,
                    mimeType: item.file.type || 'application/octet-stream',
                    fileSize: item.file.size || 0,
                    chunkIndex: i,
                    totalChunks: chunks.length,
                    chunkData: chunks[i]
                });
                if (!lastRes || !lastRes.ok) {
                    item.status = 'ERROR';
                    item.error = (lastRes && lastRes.error) || 'Erro no envio';
                    renderQueue(id);
                    showFeedback(id, false, item.error);
                    return lastRes;
                }
                item.progress = Math.round(((i + 1) / chunks.length) * 100);
                renderQueue(id);
            }
            item.status = 'DONE';
            item.progress = 100;
            renderQueue(id);
            if (lastRes && lastRes.message) showFeedback(id, true, lastRes.message);
            const targets = (lastRes && Array.isArray(lastRes.reloadTargets) ? lastRes.reloadTargets : inst.cfg.reloadTargets) || [];
            if (targets.length && window.FWWebEx && window.FWWebEx.Browse && typeof window.FWWebEx.Browse.reloadTargets === 'function') {
                window.FWWebEx.Browse.reloadTargets(targets);
            }
            return lastRes;
        } catch(err) {
            item.status = 'ERROR';
            item.error = err && err.message ? err.message : 'Erro ao processar arquivo';
            renderQueue(id);
            showFeedback(id, false, item.error);
            return { ok: false, error: item.error };
        }
    }
    function enqueueFiles(id, fileList){
        const inst = instances[id];
        if (!inst || !fileList) return;
        const files = Array.from(fileList);
        for (let i = 0; i < files.length; i++) {
            const val = validateFile(files[i], inst.cfg, inst.queue.length);
            if (!val.ok) { showFeedback(id, false, files[i].name + ': ' + val.error); continue; }
            const item = { uploadId: 'u_' + (++reqSeq) + '_' + Date.now(), file: files[i], status: 'PENDING', progress: 0, error: '' };
            inst.queue.push(item);
            renderQueue(id);
            if (inst.cfg.autoUpload) uploadItem(id, item);
        }
    }
    function uploadPending(id){
        const inst = instances[id];
        if (!inst) return Promise.resolve([]);
        const pending = inst.queue.filter(function(x){ return x.status === 'PENDING'; });
        return Promise.all(pending.map(function(item){ return uploadItem(id, item); }));
    }
    function mount(cfg){
        if (!cfg || !cfg.id) return;
        instances[cfg.id] = { cfg: cfg, queue: [] };
        const dz = document.getElementById(cfg.id + '_dropzone');
        const inp = document.getElementById(cfg.inputId || (cfg.id + '_file'));
        const sendBtn = document.getElementById(cfg.id + '_send');
        if (inp) {
            inp.addEventListener('change', function(){ enqueueFiles(cfg.id, inp.files); inp.value = ''; });
        }
        if (dz) {
            ['dragenter','dragover'].forEach(function(ev){ dz.addEventListener(ev, function(e){ e.preventDefault(); e.stopPropagation(); dz.classList.add('is-dragover'); }); });
            ['dragleave','drop'].forEach(function(ev){ dz.addEventListener(ev, function(e){ e.preventDefault(); e.stopPropagation(); dz.classList.remove('is-dragover'); }); });
            dz.addEventListener('drop', function(e){ if (e.dataTransfer && e.dataTransfer.files) enqueueFiles(cfg.id, e.dataTransfer.files); });
        }
        if (sendBtn) sendBtn.addEventListener('click', function(){ uploadPending(cfg.id); });
    }
    return { mount, validateFile, sliceBase64Chunks, sendChunk, enqueueFiles, uploadPending, removeItem };
})();
