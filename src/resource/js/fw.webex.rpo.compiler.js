/*
  FWWebEx RpoCompiler - Runtime Compiler & Server Includes Manager (NX-037)
  Componente reutilizavel para compilar/executar AdvPL/TL++ em RPO efemero e
  gerenciar/enviar includes (.ch/.th/.h/.zip) no servidor via TWebChannel.
  100% offline, 7-bit ASCII.
  Released to Public Domain.
*/
(function (global) {
    'use strict';

    var root = global.FWWebEx = global.FWWebEx || {};

    function esc(v) {
        if (root.Safe && typeof root.Safe.escHtml === 'function') {
            return root.Safe.escHtml(v);
        }
        return String(v == null ? '' : v)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function invokeAction(sendAction, action, payload) {
        if (typeof sendAction !== 'function') {
            return Promise.reject(new Error('sendAction indisponivel.'));
        }
        return new Promise(function (resolve, reject) {
            try {
                var maybe = sendAction(action, payload || {}, function (res) { resolve(res); });
                if (maybe && typeof maybe.then === 'function') {
                    maybe.then(resolve, reject);
                }
            } catch (e) {
                reject(e);
            }
        });
    }

    function extractIncludes(source) {
        var text = String(source == null ? '' : source);
        var out = ['prtopdef.ch'];
        var seen = { 'prtopdef.ch': true };
        var lines = text.replace(/\r/g, '').split('\n');
        for (var i = 0; i < lines.length; i += 1) {
            var line = lines[i].trim();
            if (!line || line.indexOf('//') === 0) continue;
            var m = /^#include\s+["']([^"']+)["']/i.exec(line);
            if (m && m[1]) {
                var hdr = m[1].trim();
                var k = hdr.toLowerCase();
                if (hdr && !seen[k]) {
                    seen[k] = true;
                    out.push(hdr);
                }
            }
        }
        return out;
    }

    function detectEntryPoint(source) {
        var text = String(source == null ? '' : source);
        var up = text.toUpperCase();
        var bIdx = up.indexOf('#PRAGMA @__BEGINTEXT@');
        var eIdx = up.indexOf('#PRAGMA @__ENDTEXT@');
        if (bIdx >= 0 && eIdx > bIdx) {
            try {
                var j = JSON.parse(text.slice(bIdx + 21, eIdx).trim());
                if (j && typeof j.MainFunction === 'string' && j.MainFunction.trim()) {
                    return j.MainFunction.trim();
                }
            } catch (_e) {}
        }
        var lines = text.replace(/\r/g, '').split('\n');
        for (var i = 0; i < lines.length; i += 1) {
            var line = lines[i].trim();
            if (!line || line.indexOf('//') === 0 || line.charAt(0) === '*') continue;
            var mUser = /^user\s+function\s+([A-Za-z_][A-Za-z0-9_]*)/i.exec(line);
            if (mUser) return 'U_' + mUser[1] + '()';
            var mFunc = /^function\s+([A-Za-z_][A-Za-z0-9_]*)/i.exec(line);
            if (mFunc) return mFunc[1] + '()';
        }
        return '';
    }

    function formatDiagnostic(res) {
        var r = res || {};
        var lines = [];
        var status = r.ok ? 'SUCESSO' : 'FALHA';
        var stage = r.stage || (r.executed ? 'EXECUTE' : 'COMPILE');
        lines.push('[' + status + '] Etapa: ' + stage + (r.mode ? (' | Modo: ' + r.mode) : '') + (r.elapsedMs != null ? (' | Tempo: ' + r.elapsedMs + ' ms') : ''));
        if (r.entryPoint) {
            lines.push('EntryPoint: ' + r.entryPoint);
        }
        if (r.ppoBytes) {
            lines.push('Pre-Compilacao (PPO): ' + r.ppoBytes + ' bytes' + (Array.isArray(r.deps) ? (' | Deps: ' + r.deps.length) : ''));
        }
        if (r.executed) {
            lines.push('Retorno (' + (r.resultType || 'U') + '): ' + (r.result != null ? String(r.result) : 'NIL'));
        }
        if (r.error) {
            lines.push('Erro: ' + r.error);
        }
        if (r.errStr && (!r.error || r.error.indexOf(r.errStr) < 0)) {
            lines.push('Detalhe RPO: ' + r.errStr);
        }
        if (r.errLine || r.errCol) {
            lines.push('Posicao: Linha ' + (r.errLine || 0) + ', Coluna ' + (r.errCol || 0));
        }
        if (Array.isArray(r.missingIncludes) && r.missingIncludes.length) {
            lines.push('Includes ausentes no servidor: ' + r.missingIncludes.join(', '));
        }
        return lines.join('\n');
    }

    function readFileAsBase64(file) {
        return new Promise(function (resolve, reject) {
            var reader = new FileReader();
            reader.onload = function () {
                var raw = String(reader.result || '');
                var comma = raw.indexOf(',');
                resolve(comma >= 0 ? raw.slice(comma + 1) : raw);
            };
            reader.onerror = function () { reject(new Error('Falha ao ler arquivo: ' + (file && file.name))); };
            reader.readAsDataURL(file);
        });
    }

    function formatBytes(n) {
        var v = Number(n || 0);
        if (v < 1024) return v + ' B';
        if (v < 1048576) return (v / 1024).toFixed(1) + ' KB';
        return (v / 1048576).toFixed(2) + ' MB';
    }

    function openIncludesModal(opts) {
        if (typeof document === 'undefined') return null;
        var o = opts || {};
        var sendAction = o.sendAction;
        var backdrop = document.createElement('div');
        backdrop.className = 'fwwebex-dev-backdrop';
        backdrop.innerHTML = [
            '<div class="fwwebex-dev-modal fwwebex-rpo-inc-modal" role="dialog" aria-modal="true" aria-label="Gerenciador de Includes do Servidor">',
            '  <div class="fwwebex-dev-header">',
            '    <div>',
            '      <h5 class="fwwebex-dev-title">Includes no Servidor (Runtime Compiler)</h5>',
            '      <div class="fwwebex-dev-sub" data-rpo-inc-dir>Diretorio gerenciado: <code>\\fwwebex\\runtime_rpo\\includes\\</code></div>',
            '    </div>',
            '    <button type="button" class="btn btn-sm btn-outline-secondary" data-dev-close>&times;</button>',
            '  </div>',
            '  <div class="fwwebex-dev-body">',
            '    <div class="fwwebex-rpo-health" data-rpo-health>Verificando includes essenciais no servidor...</div>',
            '    <div class="fwwebex-rpo-inc-actions">',
            '      <label class="btn btn-sm btn-primary mb-0" title="Enviar pacote .ZIP contendo arquivos .ch/.th/.h">',
            '        Enviar .ZIP de Includes',
            '        <input type="file" accept=".zip" class="d-none" data-rpo-up-zip>',
            '      </label>',
            '      <label class="btn btn-sm btn-outline-primary mb-0" title="Enviar um ou mais arquivos .ch/.th/.h diretamente do navegador">',
            '        Enviar Arquivos (.ch/.th)',
            '        <input type="file" accept=".ch,.th,.h,.inc" multiple class="d-none" data-rpo-up-files>',
            '      </label>',
            '      <div class="fwwebex-rpo-sync-box">',
            '        <input type="text" class="form-control form-control-sm" data-rpo-sync-dir placeholder="Dir. servidor ou cliente (ex: \\includes\\ ou C:\\totvs\\includes\\)">',
            '        <button type="button" class="btn btn-sm btn-outline-info fwwebex-rpo-sync-btn" data-rpo-sync-btn>',
            '          <svg class="fwwebex-rpo-sync-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">',
            '            <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path>',
            '            <path d="M3 3v5h5"></path>',
            '            <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"></path>',
            '            <path d="M16 16h5v5"></path>',
            '          </svg>',
            '          <span data-rpo-sync-label>Sincronizar Pasta</span>',
            '        </button>',
            '      </div>',
            '    </div>',
            '    <div class="fwwebex-rpo-progress d-none" data-rpo-progress role="progressbar" aria-label="Operacao em andamento"><div class="fwwebex-rpo-progress-bar"></div></div>',
            '    <div class="fwwebex-rpo-inc-filter">',
            '      <input type="text" class="form-control form-control-sm" data-rpo-inc-search placeholder="Filtrar includes instalados no servidor...">',
            '      <button type="button" class="btn btn-sm btn-outline-secondary" data-rpo-inc-refresh>Atualizar</button>',
            '    </div>',
            '    <div class="fwwebex-rpo-inc-table-wrap">',
            '      <table class="table table-sm table-hover mb-0 fwwebex-rpo-inc-table">',
            '        <thead><tr><th>Arquivo</th><th>Tamanho</th><th>Origem</th><th style="width:76px;">Acao</th></tr></thead>',
            '        <tbody data-rpo-inc-tbody><tr><td colspan="4" class="text-center text-muted py-3">Carregando...</td></tr></tbody>',
            '      </table>',
            '    </div>',
            '  </div>',
            '  <div class="fwwebex-dev-footer">',
            '    <span class="fwwebex-dev-sub fwwebex-rpo-status-wrap"><span class="fwwebex-rpo-status-spinner d-none" data-rpo-status-spin aria-hidden="true"></span><span data-rpo-inc-status>Pronto.</span></span>',
            '    <div class="fwwebex-dev-bar">',
            '      <button type="button" class="btn btn-sm btn-outline-secondary" data-dev-close>Fechar</button>',
            '    </div>',
            '  </div>',
            '</div>'
        ].join('\n');

        var healthEl = backdrop.querySelector('[data-rpo-health]');
        var dirEl = backdrop.querySelector('[data-rpo-inc-dir]');
        var tbodyEl = backdrop.querySelector('[data-rpo-inc-tbody]');
        var statusEl = backdrop.querySelector('[data-rpo-inc-status]');
        var searchEl = backdrop.querySelector('[data-rpo-inc-search]');
        var syncDirEl = backdrop.querySelector('[data-rpo-sync-dir]');
        var syncBtnEl = backdrop.querySelector('[data-rpo-sync-btn]');
        var syncLblEl = backdrop.querySelector('[data-rpo-sync-label]');
        var progressEl = backdrop.querySelector('[data-rpo-progress]');
        var statusSpinEl = backdrop.querySelector('[data-rpo-status-spin]');
        var refreshBtnEl = backdrop.querySelector('[data-rpo-inc-refresh]');
        var upZipEl = backdrop.querySelector('[data-rpo-up-zip]');
        var upFilesEl = backdrop.querySelector('[data-rpo-up-files]');
        var allFiles = [];
        var isBusy = false;

        function setBusy(busy, msg, optsBusy) {
            isBusy = !!busy;
            var ob = optsBusy || {};
            if (progressEl) progressEl.classList.toggle('d-none', !isBusy);
            if (statusSpinEl) statusSpinEl.classList.toggle('d-none', !isBusy);
            if (syncDirEl) syncDirEl.disabled = isBusy;
            if (syncBtnEl) {
                syncBtnEl.disabled = isBusy;
                syncBtnEl.setAttribute('aria-busy', isBusy ? 'true' : 'false');
                syncBtnEl.classList.toggle('is-syncing', isBusy && !!ob.sync);
                if (isBusy && ob.sync) {
                    syncBtnEl.classList.remove('is-done');
                }
            }
            if (syncLblEl) {
                syncLblEl.textContent = (isBusy && ob.sync) ? 'Sincronizando...' : 'Sincronizar Pasta';
            }
            if (refreshBtnEl) refreshBtnEl.disabled = isBusy;
            if (upZipEl) upZipEl.disabled = isBusy;
            if (upFilesEl) upFilesEl.disabled = isBusy;
            if (msg != null) statusEl.textContent = msg;
        }

        function renderRows() {
            var q = String(searchEl.value || '').trim().toLowerCase();
            var filtered = q ? allFiles.filter(function (f) { return String(f.name || '').toLowerCase().indexOf(q) >= 0; }) : allFiles;
            if (!filtered.length) {
                tbodyEl.innerHTML = '<tr><td colspan="4" class="text-center text-muted py-3">Nenhum include encontrado.</td></tr>';
                return;
            }
            tbodyEl.innerHTML = filtered.slice(0, 200).map(function (f) {
                var delBtn = f.managed
                    ? '<button type="button" class="btn btn-sm btn-outline-danger py-0 px-2" data-rpo-del="' + esc(f.name) + '">Excluir</button>'
                    : '<span class="badge text-bg-secondary">Externo</span>';
                return '<tr><td><code>' + esc(f.name) + '</code></td><td>' + esc(formatBytes(f.size)) + '</td><td class="small text-muted">' + esc(f.source || '') + '</td><td>' + delBtn + '</td></tr>';
            }).join('');
            tbodyEl.querySelectorAll('[data-rpo-del]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var nm = btn.getAttribute('data-rpo-del');
                    statusEl.textContent = 'Removendo ' + nm + '...';
                    invokeAction(sendAction, 'RPO_DELETE_INCLUDE', { fileName: nm }).then(function (res) {
                        statusEl.textContent = (res && res.ok) ? ('Include removido: ' + nm) : ((res && res.error) || 'Falha ao remover.');
                        loadIncludes();
                    });
                });
            });
        }

        function loadIncludes(keepStatusMsg) {
            if (!keepStatusMsg) {
                statusEl.textContent = 'Consultando includes no servidor...';
            }
            return invokeAction(sendAction, 'RPO_LIST_INCLUDES', {}).then(function (res) {
                if (!res || !res.ok) {
                    statusEl.textContent = (res && res.error) || 'Nao foi possivel listar includes.';
                    return;
                }
                allFiles = Array.isArray(res.files) ? res.files : [];
                if (dirEl && res.includesDir) {
                    dirEl.innerHTML = 'Diretorio gerenciado: <code>' + esc(res.includesDir) + '</code> (' + allFiles.length + ' arquivo(s))';
                }
                var missing = Array.isArray(res.missingCore) ? res.missingCore : [];
                if (missing.length) {
                    healthEl.className = 'fwwebex-rpo-health is-warn';
                    healthEl.innerHTML = '<strong>Atencao:</strong> Includes essenciais ausentes no servidor: <code>' + esc(missing.join(', ')) + '</code>. Envie um <code>.ZIP</code> ou os arquivos <code>.ch/.th</code> abaixo.';
                } else {
                    healthEl.className = 'fwwebex-rpo-health is-ok';
                    healthEl.innerHTML = '<strong>Ambiente pronto:</strong> Todos os includes essenciais (<code>prtopdef.ch</code>, <code>totvs.ch</code>, <code>protheus.ch</code>, <code>tlpp-core.th</code>, <code>fw.webex.th</code>) estao disponiveis no servidor.';
                }
                renderRows();
                statusEl.textContent = keepStatusMsg
                    ? (keepStatusMsg + ' (' + allFiles.length + ' no servidor)')
                    : (allFiles.length + ' include(s) disponivel(is) para compilacao.');
                if (typeof o.onSynced === 'function') o.onSynced(res);
            }, function (err) {
                statusEl.textContent = 'Erro ao listar includes: ' + (err && err.message ? err.message : String(err));
            });
        }

        upZipEl.addEventListener('change', function () {
            var file = upZipEl.files && upZipEl.files[0];
            if (!file || isBusy) return;
            setBusy(true, 'Enviando e extraindo ' + file.name + ' no servidor...');
            readFileAsBase64(file).then(function (b64) {
                return invokeAction(sendAction, 'RPO_UPLOAD_INCLUDES_ZIP', { content: b64, overwrite: true });
            }).then(function (res) {
                upZipEl.value = '';
                if (res && res.ok) {
                    var okMsg = 'ZIP extraido: ' + (res.copied || 0) + ' include(s) atualizado(s).';
                    setBusy(false, okMsg);
                    loadIncludes(okMsg);
                } else {
                    setBusy(false, (res && res.error) || 'Falha ao extrair ZIP.');
                }
            }, function (err) {
                upZipEl.value = '';
                setBusy(false, 'Erro no upload ZIP: ' + (err && err.message ? err.message : String(err)));
            });
        });

        upFilesEl.addEventListener('change', function () {
            var files = upFilesEl.files ? Array.prototype.slice.call(upFilesEl.files) : [];
            if (!files.length || isBusy) return;
            var done = 0;
            var errs = 0;
            setBusy(true, 'Enviando ' + files.length + ' arquivo(s)...');
            files.reduce(function (p, f) {
                return p.then(function () {
                    return readFileAsBase64(f).then(function (b64) {
                        return invokeAction(sendAction, 'RPO_UPLOAD_INCLUDE', {
                            fileName: f.name,
                            content: b64,
                            isBase64: true,
                            overwrite: true
                        });
                    }).then(function (res) {
                        if (res && res.ok) done += 1;
                        else errs += 1;
                        statusEl.textContent = 'Enviados ' + done + '/' + files.length + (errs ? (' (' + errs + ' erro(s))') : '') + '...';
                    });
                });
            }, Promise.resolve()).then(function () {
                upFilesEl.value = '';
                var okMsg = 'Upload concluido: ' + done + ' arquivo(s) gravado(s)' + (errs ? (', ' + errs + ' erro(s)') : '') + '.';
                setBusy(false, okMsg);
                loadIncludes(okMsg);
            }, function (err) {
                upFilesEl.value = '';
                setBusy(false, 'Erro no upload: ' + (err && err.message ? err.message : String(err)));
            });
        });

        function triggerSync() {
            if (isBusy) return;
            var dir = String(syncDirEl.value || '').trim();
            if (!dir) {
                statusEl.textContent = 'Informe o diretorio de origem (servidor ou cliente).';
                syncDirEl.focus();
                return;
            }
            setBusy(true, 'Sincronizando includes de ' + dir + '...', { sync: true });
            invokeAction(sendAction, 'RPO_SYNC_INCLUDES', { sourceDir: dir, overwrite: true }).then(function (res) {
                if (res && res.ok) {
                    var okMsg = 'Sincronizado: ' + (res.copied || 0) + ' copiado(s), ' + (res.skipped || 0) + ' mantido(s).';
                    setBusy(false, okMsg);
                    if (syncBtnEl) {
                        syncBtnEl.classList.add('is-done');
                        if (syncLblEl) syncLblEl.textContent = 'Sincronizado!';
                        setTimeout(function () {
                            syncBtnEl.classList.remove('is-done');
                            if (syncLblEl && !isBusy) syncLblEl.textContent = 'Sincronizar Pasta';
                        }, 1800);
                    }
                    loadIncludes(okMsg);
                } else {
                    setBusy(false, (res && res.error) || 'Falha ao sincronizar diretorio.');
                }
            }, function (err) {
                setBusy(false, 'Erro ao sincronizar diretorio: ' + (err && err.message ? err.message : String(err)));
            });
        }

        syncBtnEl.addEventListener('click', triggerSync);
        syncDirEl.addEventListener('keydown', function (ev) {
            if (ev.key === 'Enter') {
                ev.preventDefault();
                triggerSync();
            }
        });

        searchEl.addEventListener('input', renderRows);
        refreshBtnEl.addEventListener('click', function () {
            if (!isBusy) loadIncludes();
        });

        function close() { if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop); }
        backdrop.querySelectorAll('[data-dev-close]').forEach(function (b) { b.addEventListener('click', close); });
        var _mdOnBg = false;
        backdrop.addEventListener('mousedown', function (ev) { _mdOnBg = (ev.target === backdrop); });
        backdrop.addEventListener('click', function (ev) { if (_mdOnBg && ev.target === backdrop) close(); _mdOnBg = false; });

        document.body.appendChild(backdrop);
        if (root.DBStudioDev && typeof root.DBStudioDev.attachModalWindow === 'function') {
            root.DBStudioDev.attachModalWindow(backdrop.querySelector('.fwwebex-dev-modal'), backdrop.querySelector('.fwwebex-dev-header'));
        }
        loadIncludes();
        return { backdrop: backdrop, close: close, reload: loadIncludes };
    }

    function attachToCodeModal(opts) {
        if (typeof document === 'undefined') return null;
        var o = opts || {};
        var hostBody = o.bodyEl;
        var footerBar = o.footerBarEl;
        var getSource = o.getSource;
        var isAdvplTab = o.isAdvplTab;
        var sendAction = o.sendAction;
        var onStatus = typeof o.onStatus === 'function' ? o.onStatus : function () {};
        if (!hostBody || !footerBar || typeof sendAction !== 'function') return null;

        var consoleBox = document.createElement('div');
        consoleBox.className = 'fwwebex-rpo-console d-none';
        consoleBox.innerHTML = [
            '<div class="fwwebex-rpo-console-head">',
            '  <span class="fwwebex-rpo-console-title" data-rpo-cons-title>Console Runtime Compiler</span>',
            '  <div class="d-flex align-items-center gap-2">',
            '    <input type="text" class="form-control form-control-sm fwwebex-rpo-ep-input" data-rpo-ep placeholder="EntryPoint (auto)" title="Funcao de entrada (ex: U_MinhaFunc()). Vazio = autodetectar">',
            '    <select class="form-select form-select-sm" style="width:auto;" data-rpo-mode title="Modo de compilacao">',
            '      <option value="AUTO">AUTO</option>',
            '      <option value="RPO">RPO Efemero</option>',
            '      <option value="COMPSTR">__CompStr</option>',
            '    </select>',
            '    <button type="button" class="btn btn-sm btn-outline-warning d-none" data-rpo-fix-inc>Enviar Includes</button>',
            '    <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" data-rpo-cons-copy aria-label="Copiar saida" title="Copiar mensagens de saida / erro">Copiar Saida</button>',
            '    <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" data-rpo-cons-hide>&times;</button>',
            '  </div>',
            '</div>',
            '<pre class="fwwebex-rpo-console-out" data-rpo-cons-out></pre>'
        ].join('\n');
        hostBody.appendChild(consoleBox);

        var epInput = consoleBox.querySelector('[data-rpo-ep]');
        var modeSel = consoleBox.querySelector('[data-rpo-mode]');
        var consTitle = consoleBox.querySelector('[data-rpo-cons-title]');
        var consOut = consoleBox.querySelector('[data-rpo-cons-out]');
        var fixIncBtn = consoleBox.querySelector('[data-rpo-fix-inc]');
        var copyOutBtn = consoleBox.querySelector('[data-rpo-cons-copy]');
        function copyTextToClipboard(txt) {
            var val = String(txt || '');
            if (!val) return Promise.resolve(false);
            if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                return navigator.clipboard.writeText(val).then(function () { return true; }, function () {
                    return fallbackCopyText(val);
                });
            }
            return Promise.resolve(fallbackCopyText(val));
        }
        function fallbackCopyText(val) {
            try {
                var ta = document.createElement('textarea');
                ta.value = val;
                ta.setAttribute('readonly', 'readonly');
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                ta.style.left = '-9999px';
                document.body.appendChild(ta);
                ta.select();
                var ok = document.execCommand && document.execCommand('copy');
                document.body.removeChild(ta);
                return !!ok;
            } catch (_e) {
                return false;
            }
        }
        if (copyOutBtn) {
            copyOutBtn.addEventListener('click', function () {
                var txt = String(consOut.textContent || '').trim();
                if (!txt) {
                    onStatus('Nenhuma mensagem de saida para copiar.');
                    return;
                }
                copyTextToClipboard(txt).then(function (ok) {
                    if (ok) {
                        var prev = copyOutBtn.textContent;
                        copyOutBtn.textContent = 'Copiado!';
                        onStatus('Mensagens de saida/erro copiadas para a area de transferencia.');
                        setTimeout(function () { copyOutBtn.textContent = prev; }, 1500);
                    } else {
                        onStatus('Nao foi possivel copiar automaticamente; selecione o texto no console.');
                    }
                });
            });
        }
        consoleBox.querySelector('[data-rpo-cons-hide]').addEventListener('click', function () {
            consoleBox.classList.add('d-none');
        });

        var btnInc = document.createElement('button');
        btnInc.type = 'button';
        btnInc.className = 'btn btn-sm btn-outline-info';
        btnInc.textContent = 'Includes';
        btnInc.title = 'Gerenciar / enviar includes (.ch/.th/.zip) no servidor';

        var btnComp = document.createElement('button');
        btnComp.type = 'button';
        btnComp.className = 'btn btn-sm btn-outline-warning';
        btnComp.textContent = 'Compilar (Validar)';
        btnComp.title = 'Compilar em RPO efemero isolado (sem executar)';

        var btnExec = document.createElement('button');
        btnExec.type = 'button';
        btnExec.className = 'btn btn-sm btn-success';
        btnExec.textContent = 'Compilar e Executar';
        btnExec.title = 'Compilar em RPO efemero isolado e executar funcao de entrada';

        footerBar.insertBefore(btnExec, footerBar.firstChild);
        footerBar.insertBefore(btnComp, footerBar.firstChild);
        footerBar.insertBefore(btnInc, footerBar.firstChild);

        function openInc() {
            openIncludesModal({ sendAction: sendAction });
        }
        btnInc.addEventListener('click', openInc);
        fixIncBtn.addEventListener('click', openInc);

        function runAction(actName) {
            var src = typeof getSource === 'function' ? String(getSource() || '') : '';
            if (!src.trim()) {
                onStatus('Codigo fonte vazio.');
                return;
            }
            var ep = String(epInput.value || '').trim() || detectEntryPoint(src);
            var mode = String(modeSel.value || 'AUTO');
            consoleBox.classList.remove('d-none');
            fixIncBtn.classList.add('d-none');
            consTitle.textContent = actName === 'RPO_EXECUTE' ? 'Compilando e executando no servidor...' : 'Compilando em RPO efemero...';
            consOut.textContent = 'Aguardando resposta do AppServer...';
            consOut.className = 'fwwebex-rpo-console-out';
            onStatus(consTitle.textContent);

            invokeAction(sendAction, actName, {
                source: src,
                mode: mode,
                entryPoint: ep
            }).then(function (res) {
                var ok = !!(res && res.ok);
                consTitle.textContent = ok
                    ? (actName === 'RPO_EXECUTE' ? 'Executado com sucesso' : 'Compilacao validada com sucesso')
                    : 'Falha na compilacao / execucao';
                consOut.textContent = formatDiagnostic(res);
                consOut.className = 'fwwebex-rpo-console-out ' + (ok ? 'is-ok' : 'is-err');
                if (res && Array.isArray(res.missingIncludes) && res.missingIncludes.length) {
                    fixIncBtn.classList.remove('d-none');
                }
                onStatus(consTitle.textContent + (res && res.elapsedMs != null ? (' (' + res.elapsedMs + ' ms)') : ''));
            }, function (err) {
                consTitle.textContent = 'Erro de comunicacao';
                consOut.textContent = String(err && err.message ? err.message : err);
                consOut.className = 'fwwebex-rpo-console-out is-err';
                onStatus('Erro ao comunicar com WebExRpoCompiler.');
            });
        }

        btnComp.addEventListener('click', function () { runAction('RPO_COMPILE'); });
        btnExec.addEventListener('click', function () { runAction('RPO_EXECUTE'); });

        function syncVisibility() {
            var show = typeof isAdvplTab === 'function' ? !!isAdvplTab() : true;
            btnInc.classList.toggle('d-none', !show);
            btnComp.classList.toggle('d-none', !show);
            btnExec.classList.toggle('d-none', !show);
            if (!show) consoleBox.classList.add('d-none');
        }
        syncVisibility();
        return { syncVisibility: syncVisibility, openIncludes: openInc };
    }

    root.RpoCompiler = {
        extractIncludes: extractIncludes,
        detectEntryPoint: detectEntryPoint,
        formatDiagnostic: formatDiagnostic,
        openIncludesModal: openIncludesModal,
        attachToCodeModal: attachToCodeModal
    };
})(typeof window !== 'undefined' ? window : globalThis);
