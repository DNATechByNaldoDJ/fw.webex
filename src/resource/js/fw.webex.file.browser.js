(function (global) {
    'use strict';

    var root = global.FWWebEx || (global.FWWebEx = {});
    if (root.FileBrowser && root.FileBrowser.__loaded) return;

    function esc(v) { if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(v);
        return String(v == null ? '' : v)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function formatSize(bytes) {
        var n = Number(bytes) || 0;
        if (n < 1024) return n + ' B';
        if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
        return (n / (1024 * 1024)).toFixed(2) + ' MB';
    }

    var PRESET_FILTERS = [
        { value: 'DATABASE', label: 'Database SQLite (*.sqlite, *.db, *.sdb)' },
        { value: '*.*', label: 'Todos os Arquivos (*.*)' },
        { value: '*.sdb', label: 'Dicionario/Tabela SQLite (*.sdb)' },
        { value: '*.dbf', label: 'Tabelas DBF (*.dbf)' }
    ];

    function open(opts) {
        if (typeof document === 'undefined') return null;
        var o = opts || {};
        var host = document.getElementById('fwwebex-filebrowser-root');
        if (!host) {
            host = document.createElement('div');
            host.id = 'fwwebex-filebrowser-root';
            document.body.appendChild(host);
        }

        var state = {
            title: o.title || 'Abrir Arquivo no Servidor',
            subtitle: o.subtitle || 'Navegue a partir da raiz [SERVIDOR]\\ para selecionar um arquivo',
            currentDir: o.initialDir || '\\',
            parentDir: '\\',
            rootLabel: '[SERVIDOR]\\',
            filter: o.filter || 'DATABASE',
            customFilter: '',
            mode: o.mode === 'list' ? 'list' : 'split',
            dirs: [],
            files: [],
            selectedFile: o.selectedFile || '',
            previewDir: '',
            loading: false,
            error: '',
            maximized: false,
            dx: 0,
            dy: 0,
            allowDefaultAction: !!o.allowDefaultAction,
            defaultActionLabel: o.defaultActionLabel || 'Usar padrao'
        };

        function close() {
            host.innerHTML = '';
            if (typeof o.onClose === 'function') o.onClose();
        }

        function activeFilterMask() {
            if (state.filter === '__CUSTOM__') {
                return String(state.customFilter || '*.*').trim() || '*.*';
            }
            return state.filter || 'DATABASE';
        }

        function loadDir(dir) {
            if (typeof o.fetchDir !== 'function') return;
            state.loading = true;
            state.previewDir = '';
            state.error = '';
            render();
            Promise.resolve(o.fetchDir(dir || '\\', activeFilterMask())).then(function (res) {
                state.loading = false;
                if (res && res.ok) {
                    state.rootLabel = res.rootLabel || state.rootLabel;
                    state.currentDir = res.currentDir || dir || '\\';
                    state.parentDir = res.parentDir || '\\';
                    state.dirs = Array.isArray(res.dirs) ? res.dirs : [];
                    state.files = Array.isArray(res.files) ? res.files : [];
                } else {
                    state.error = (res && res.error) ? res.error : 'Falha ao listar diretorio do servidor.';
                }
                render();
            }).catch(function (err) {
                state.loading = false;
                state.error = (err && err.message) ? err.message : String(err);
                render();
            });
        }

        function previewFolder(dir) {
            if (typeof o.fetchDir !== 'function' || !dir) return;
            state.previewDir = dir;
            state.selectedFile = '';
            state.error = '';
            render();
            Promise.resolve(o.fetchDir(dir, activeFilterMask())).then(function (res) {
                if (state.previewDir !== dir) return;
                if (res && res.ok) {
                    state.files = Array.isArray(res.files) ? res.files : [];
                } else if (res && res.error) {
                    state.error = res.error;
                }
                render();
            }).catch(function (err) {
                if (state.previewDir !== dir) return;
                state.error = (err && err.message) ? err.message : String(err);
                render();
            });
        }

        function confirmSelection(filePath) {
            var chosen = filePath || state.selectedFile;
            if (!chosen) return;
            close();
            if (typeof o.onSelect === 'function') o.onSelect(chosen);
        }

        function render() {
            var activeDirShown = state.previewDir || state.currentDir || '\\';
            var displayPath = (state.rootLabel || '[SERVIDOR]\\').replace(/\\+$/, '') + activeDirShown;
            var transformStyle = (!state.maximized && (state.dx || state.dy))
                ? (' style="transform:translate(' + state.dx + 'px,' + state.dy + 'px)"')
                : '';

            var modeBtns = '<div class="btn-group btn-group-sm">'
                + '<button type="button" class="btn ' + (state.mode === 'split' ? 'btn-primary' : 'btn-outline-secondary') + '" data-fb-mode="split" title="Modo Lado a Lado (Protheus)">Lado a Lado</button>'
                + '<button type="button" class="btn ' + (state.mode === 'list' ? 'btn-primary' : 'btn-outline-secondary') + '" data-fb-mode="list" title="Modo Lista Unica">Lista</button>'
                + '</div>';
            var html = '';
            // Path toolbar
            html += '<div class="d-flex flex-wrap align-items-center gap-2">';
            html += '<div class="input-group input-group-sm flex-grow-1">';
            html += '<span class="input-group-text">Caminho</span>';
            html += '<input type="text" class="form-control" readonly value="' + esc(state.selectedFile ? ((state.rootLabel || '[SERVIDOR]\\').replace(/\\+$/, '') + state.selectedFile) : displayPath) + '">';
            html += '</div>';
            html += '<div class="btn-group btn-group-sm">';
            html += '<button type="button" class="btn btn-outline-secondary" data-fb-nav="' + esc(state.parentDir || '\\') + '"' + (state.currentDir === '\\' ? ' disabled' : '') + ' title="Pasta acima">Acima</button>';
            html += '<button type="button" class="btn btn-outline-secondary" data-fb-nav="\\" title="Raiz do Servidor">Raiz</button>';
            html += '<button type="button" class="btn btn-outline-primary" data-fb-refresh title="Atualizar">Atualizar</button>';
            html += '</div></div>';

            if (state.error) {
                html += '<div class="alert alert-danger py-2 px-3 small mb-0">' + esc(state.error) + '</div>';
            }

            if (state.loading) {
                html += '<div class="p-3 small text-secondary">Carregando diretorios do servidor...</div>';
            } else if (state.mode === 'split') {
                html += '<div class="fwwebex-fb-split">';
                // Left pane: Directories
                html += '<div class="fwwebex-fb-pane">';
                if (state.currentDir && state.currentDir !== '\\') {
                    html += '<button type="button" class="fwwebex-fb-dir-item" data-fb-nav="' + esc(state.parentDir || '\\') + '"><span>.. (Voltar)</span></button>';
                }
                if (!state.dirs.length) {
                    html += '<div class="p-3 small text-secondary">Nenhuma subpasta neste diretorio.</div>';
                } else {
                    state.dirs.forEach(function (d) {
                        var dirAct = state.previewDir === d.path ? ' active' : '';
                        html += '<button type="button" class="fwwebex-fb-dir-item' + dirAct + '" data-fb-dir="' + esc(d.path) + '" title="Clique para ver arquivos; duplo clique para entrar"><span>[Pasta] ' + esc(d.name) + '</span><span class="small text-secondary">&gt;</span></button>';
                    });
                }
                html += '</div>';

                // Right pane: Files table
                html += '<div class="fwwebex-fb-pane">';
                if (!state.files.length) {
                    html += '<div class="p-3 small text-secondary">Nenhum arquivo encontrado para o filtro <code>' + esc(activeFilterMask()) + '</code>.</div>';
                } else {
                    html += '<table class="table table-sm table-hover align-middle mb-0"><thead><tr><th>Nome do Arquivo</th><th>Tamanho</th><th>Data</th></tr></thead><tbody>';
                    state.files.forEach(function (f) {
                        var act = state.selectedFile === f.path ? ' active' : '';
                        html += '<tr class="fwwebex-fb-file-row' + act + '" data-fb-file="' + esc(f.path) + '">';
                        html += '<td>' + esc(f.name) + '</td>';
                        html += '<td class="small">' + esc(formatSize(f.size)) + '</td>';
                        html += '<td class="small">' + esc(f.date || '') + '</td>';
                        html += '</tr>';
                    });
                    html += '</tbody></table>';
                }
                html += '</div></div>';
            } else {
                // Single list mode
                html += '<div class="fwwebex-fb-pane" style="max-height:52vh">';
                if (state.currentDir && state.currentDir !== '\\') {
                    html += '<button type="button" class="fwwebex-fb-dir-item" data-fb-nav="' + esc(state.parentDir || '\\') + '"><span>.. (Voltar)</span></button>';
                }
                state.dirs.forEach(function (d) {
                    html += '<button type="button" class="fwwebex-fb-dir-item" data-fb-dir="' + esc(d.path) + '"><span>[Pasta] ' + esc(d.name) + '</span><span class="small text-secondary">Abrir</span></button>';
                });
                state.files.forEach(function (f) {
                    var act = state.selectedFile === f.path ? ' active' : '';
                    html += '<button type="button" class="fwwebex-fb-dir-item' + act + '" data-fb-file="' + esc(f.path) + '"><span>[Arquivo] ' + esc(f.name) + '</span><span class="small text-secondary">' + esc(formatSize(f.size)) + '</span></button>';
                });
                if (!state.dirs.length && !state.files.length) {
                    html += '<div class="p-3 small text-secondary">Pasta vazia para o filtro <code>' + esc(activeFilterMask()) + '</code>.</div>';
                }
                html += '</div>';
            }
            var bodyHtml = html;

            // Footer: filter selector + actions
            var ftr = '<div class="d-flex flex-wrap align-items-center gap-2">';
            ftr += '<select class="form-select form-select-sm w-auto" data-fb-filter>';
            PRESET_FILTERS.forEach(function (pf) {
                ftr += '<option value="' + esc(pf.value) + '"' + (state.filter === pf.value ? ' selected' : '') + '>' + esc(pf.label) + '</option>';
            });
            ftr += '<option value="__CUSTOM__"' + (state.filter === '__CUSTOM__' ? ' selected' : '') + '>Mascara personalizada...</option>';
            ftr += '</select>';
            if (state.filter === '__CUSTOM__') {
                ftr += '<input type="text" class="form-control form-control-sm" style="width:140px" placeholder="Ex: *.* ou *.sdb" value="' + esc(state.customFilter) + '" data-fb-custom-filter>';
                ftr += '<button type="button" class="btn btn-sm btn-outline-primary" data-fb-apply-filter>Aplicar</button>';
            }
            ftr += '</div>';
            ftr += '<div class="d-flex gap-2">';
            if (state.allowDefaultAction && typeof o.onDefaultAction === 'function') {
                ftr += '<button type="button" class="btn btn-sm btn-outline-warning" data-fb-default>' + esc(state.defaultActionLabel) + '</button>';
            }
            ftr += '<button type="button" class="btn btn-sm btn-outline-secondary" data-fb-close>Cancelar</button>';
            ftr += '<button type="button" class="btn btn-sm btn-primary" data-fb-open ' + (state.selectedFile ? '' : 'disabled') + '>Abrir</button>';
            ftr += '</div>';

            if (root.Modal && typeof root.Modal.renderWindow === 'function') {
                host.innerHTML = root.Modal.renderWindow({
                    backdropClass: 'fwwebex-fb-backdrop',
                    modalClass: 'fwwebex-fb-modal',
                    maxClass: 'fwwebex-fb-modal-max',
                    headerClass: 'fwwebex-fb-header',
                    bodyClass: 'fwwebex-fb-body',
                    footerClass: 'fwwebex-fb-footer',
                    modalAttr: 'data-fb-modal',
                    headerAttr: 'data-fb-drag',
                    expandAttr: 'data-fb-max',
                    closeAttr: 'data-fb-close',
                    maximized: state.maximized,
                    dx: state.dx,
                    dy: state.dy,
                    titleHtml: '<h6 class="mb-0">' + esc(state.title) + '</h6>',
                    headerExtraHtml: modeBtns,
                    bodyHtml: bodyHtml,
                    footerHtml: ftr
                });
            } else {
                var fbFallback = '<div class="fwwebex-fb-backdrop"><div class="fwwebex-fb-modal' + (state.maximized ? ' fwwebex-fb-modal-max' : '') + '" data-fb-modal' + transformStyle + '>';
                fbFallback += '<div class="fwwebex-fb-header" data-fb-drag><div class="d-flex align-items-center gap-2"><h6 class="mb-0">' + esc(state.title) + '</h6></div><div class="d-flex align-items-center gap-2">' + modeBtns;
                fbFallback += '<button type="button" class="btn btn-sm btn-link p-1 fwwebex-modal-expand-btn" data-fb-max aria-label="' + (state.maximized ? 'Restaurar' : 'Maximizar') + '" title="' + (state.maximized ? 'Restaurar' : 'Maximizar') + '">' + (state.maximized ? '&#x2750;' : '&#x26F6;') + '</button>';
                fbFallback += '<button type="button" class="btn-close" data-fb-close aria-label="Fechar" title="Fechar"></button></div></div>';
                fbFallback += '<div class="fwwebex-fb-body">' + bodyHtml + '</div><div class="fwwebex-fb-footer">' + ftr + '</div></div></div>';
                host.innerHTML = fbFallback;
            }
            bindEvents();
        }

        function bindEvents() {
            host.querySelectorAll('[data-fb-close]').forEach(function (b) {
                b.addEventListener('click', close);
            });
            var btnMax = host.querySelector('[data-fb-max]');
            if (btnMax) btnMax.addEventListener('click', function () {
                state.maximized = !state.maximized;
                render();
            });
            host.querySelectorAll('[data-fb-mode]').forEach(function (b) {
                b.addEventListener('click', function () {
                    state.mode = b.getAttribute('data-fb-mode');
                    render();
                });
            });
            host.querySelectorAll('[data-fb-nav]').forEach(function (b) {
                b.addEventListener('click', function () {
                    state.selectedFile = '';
                    loadDir(b.getAttribute('data-fb-nav'));
                });
            });
            host.querySelectorAll('[data-fb-dir]').forEach(function (b) {
                var targetPath = b.getAttribute('data-fb-dir');
                b.addEventListener('click', function () {
                    state.selectedFile = '';
                    if (state.mode === 'split') {
                        previewFolder(targetPath);
                    } else {
                        state.previewDir = targetPath;
                        render();
                    }
                });
                b.addEventListener('dblclick', function () {
                    state.selectedFile = '';
                    loadDir(targetPath);
                });
            });
            var btnRef = host.querySelector('[data-fb-refresh]');
            if (btnRef) btnRef.addEventListener('click', function () {
                if (state.previewDir) {
                    previewFolder(state.previewDir);
                } else {
                    (state.previewDir ? previewFolder(state.previewDir) : loadDir(state.currentDir));
                }
            });

            host.querySelectorAll('[data-fb-file]').forEach(function (el) {
                el.addEventListener('click', function () {
                    state.selectedFile = el.getAttribute('data-fb-file');
                    render();
                });
                el.addEventListener('dblclick', function () {
                    confirmSelection(el.getAttribute('data-fb-file'));
                });
            });

            var selFilter = host.querySelector('[data-fb-filter]');
            if (selFilter) selFilter.addEventListener('change', function () {
                state.filter = selFilter.value;
                if (state.filter !== '__CUSTOM__') {
                    (state.previewDir ? previewFolder(state.previewDir) : loadDir(state.currentDir));
                } else {
                    render();
                }
            });
            var inpCustom = host.querySelector('[data-fb-custom-filter]');
            if (inpCustom) {
                inpCustom.addEventListener('input', function () { state.customFilter = inpCustom.value; });
                inpCustom.addEventListener('keydown', function (ev) {
                    if (ev.key === 'Enter') { ev.preventDefault(); (state.previewDir ? previewFolder(state.previewDir) : loadDir(state.currentDir)); }
                });
            }
            var btnApply = host.querySelector('[data-fb-apply-filter]');
            if (btnApply) btnApply.addEventListener('click', function () { (state.previewDir ? previewFolder(state.previewDir) : loadDir(state.currentDir)); });

            var btnOpen = host.querySelector('[data-fb-open]');
            if (btnOpen) btnOpen.addEventListener('click', function () { confirmSelection(state.selectedFile); });

            var btnDef = host.querySelector('[data-fb-default]');
            if (btnDef) btnDef.addEventListener('click', function () {
                close();
                if (typeof o.onDefaultAction === 'function') o.onDefaultAction();
            });

            var dragHdr = host.querySelector('[data-fb-drag]');
            var modalEl = host.querySelector('[data-fb-modal]');
            if (dragHdr && modalEl) {
                if (root.Modal && typeof root.Modal.bindDrag === 'function') {
                    root.Modal.bindDrag(dragHdr, modalEl, {
                        isMaximized: function () { return !!state.maximized; },
                        getPos: function () { return { dx: state.dx, dy: state.dy }; },
                        onMove: function (nx, ny) { state.dx = nx; state.dy = ny; },
                        onToggleMaximize: function () {
                            state.maximized = !state.maximized;
                            render();
                        }
                    });
                } else {
                    dragHdr.addEventListener('mousedown', function (ev) {
                        if (state.maximized) return;
                        if (ev.target && ev.target.closest && ev.target.closest('button, input, select')) return;
                        ev.preventDefault();
                        var sx = ev.clientX;
                        var sy = ev.clientY;
                        var bdx = state.dx;
                        var bdy = state.dy;
                        function onMove(mv) {
                            state.dx = bdx + (mv.clientX - sx);
                            state.dy = bdy + (mv.clientY - sy);
                            modalEl.style.transform = 'translate(' + state.dx + 'px,' + state.dy + 'px)';
                        }
                        function onUp() {
                            document.removeEventListener('mousemove', onMove);
                            document.removeEventListener('mouseup', onUp);
                        }
                        document.addEventListener('mousemove', onMove);
                        document.addEventListener('mouseup', onUp);
                    });
                }
            }
        }

        (state.previewDir ? previewFolder(state.previewDir) : loadDir(state.currentDir));
        return { close: close, reload: function () { (state.previewDir ? previewFolder(state.previewDir) : loadDir(state.currentDir)); } };
    }

    root.FileBrowser = {
        __loaded: true,
        open: open,
        PRESET_FILTERS: PRESET_FILTERS
    };
})(typeof window !== 'undefined' ? window : global);
