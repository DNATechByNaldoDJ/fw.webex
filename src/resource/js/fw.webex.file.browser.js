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

    function parseDateKey(str) {
        var s = String(str || '').trim();
        if (!s) return 0;
        var m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        if (m) return Number(m[3] + m[2] + m[1]);
        m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (m) return Number(m[1] + m[2] + m[3]);
        m = s.match(/^(\d{8})$/);
        if (m) return Number(m[1]);
        return 0;
    }

    function filterEntries(entries, query) {
        var list = Array.isArray(entries) ? entries : [];
        var q = String(query || '').trim().toLowerCase();
        if (!q) return list.slice();
        return list.filter(function (it) {
            var n = String((it && it.name) || '').toLowerCase();
            var p = String((it && it.path) || '').toLowerCase();
            return n.indexOf(q) >= 0 || p.indexOf(q) >= 0;
        });
    }

    function sortDirs(dirs, sortDir) {
        var list = (Array.isArray(dirs) ? dirs : []).slice();
        var mult = sortDir === 'desc' ? -1 : 1;
        list.sort(function (a, b) {
            var na = String((a && a.name) || '').toLowerCase();
            var nb = String((b && b.name) || '').toLowerCase();
            if (na < nb) return -1 * mult;
            if (na > nb) return 1 * mult;
            return 0;
        });
        return list;
    }

    function sortFiles(files, sortBy, sortDir) {
        var list = (Array.isArray(files) ? files : []).slice();
        var col = sortBy || 'name';
        var mult = sortDir === 'desc' ? -1 : 1;
        list.sort(function (a, b) {
            var cmp = 0;
            if (col === 'size') {
                cmp = (Number(a && a.size) || 0) - (Number(b && b.size) || 0);
            } else if (col === 'date') {
                cmp = parseDateKey(a && a.date) - parseDateKey(b && b.date);
            } else {
                var na = String((a && a.name) || '').toLowerCase();
                var nb = String((b && b.name) || '').toLowerCase();
                cmp = na < nb ? -1 : (na > nb ? 1 : 0);
            }
            if (cmp === 0 && col !== 'name') {
                var fa = String((a && a.name) || '').toLowerCase();
                var fb = String((b && b.name) || '').toLowerCase();
                cmp = fa < fb ? -1 : (fa > fb ? 1 : 0);
            }
            return cmp * mult;
        });
        return list;
    }

    var PRESET_FILTERS = [
        { value: 'DATABASE', label: 'Database SQLite (*.sqlite, *.db, *.sdb)' },
        { value: '*.*', label: 'Todos os Arquivos (*.*)' },
        { value: '*.sdb', label: 'Dicionario/Tabela SQLite (*.sdb)' },
        { value: '*.dbf', label: 'Tabelas DBF (*.dbf)' },
        { value: '*.csv;*.json;*.xml;*.txt;*.zip', label: 'Exportacoes / ETL (*.csv, *.json, *.xml, *.txt, *.zip)' }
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

        var isSave = o.dialogMode === 'save';
        var state = {
            dialogMode: isSave ? 'save' : 'open',
            title: o.title || (isSave ? 'Salvar Arquivo' : 'Abrir Arquivo no Servidor'),
            subtitle: o.subtitle || (isSave ? 'Escolha a pasta, o nome do arquivo e o destino (Servidor ou Local)' : 'Navegue a partir da raiz [SERVIDOR]\\ para selecionar um arquivo'),
            currentDir: o.initialDir || '\\',
            parentDir: '\\',
            rootLabel: '[SERVIDOR]\\',
            filter: o.filter || (isSave ? '*.*' : 'DATABASE'),
            customFilter: '',
            mode: o.mode === 'list' ? 'list' : 'split',
            dirs: [],
            files: [],
            selectedFile: o.selectedFile || '',
            previewDir: '',
            searchQuery: '',
            sortBy: o.sortBy || 'name',
            sortDir: o.sortDir === 'desc' ? 'desc' : 'asc',
            dirSortDir: 'asc',
            saveFileName: o.defaultFileName || '',
            allowLocalChoice: !!o.allowLocalChoice,
            saveTarget: o.defaultTarget || 'server',
            loading: false,
            error: '',
            maximized: false,
            dx: 0,
            dy: 0,
            allowDefaultAction: !!o.allowDefaultAction,
            defaultActionLabel: o.defaultActionLabel || 'Usar padrao',
            confirmLabel: o.confirmLabel || (isSave ? 'Salvar' : 'Abrir')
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

        function activeDir() {
            var d = state.previewDir || state.currentDir || '\\';
            if (d.charAt(d.length - 1) !== '\\') d += '\\';
            return d;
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
            if (state.dialogMode === 'save') {
                var cleanName = String(state.saveFileName || '').trim().replace(/[\\/:*?"<>|]/g, '_');
                if (!cleanName) {
                    state.error = 'Informe o nome do arquivo para salvar.';
                    render();
                    return;
                }
                var targetDir = activeDir();
                var payload = {
                    dir: targetDir,
                    fileName: cleanName,
                    path: targetDir + cleanName,
                    target: state.allowLocalChoice ? state.saveTarget : 'server'
                };
                close();
                if (typeof o.onSave === 'function') o.onSave(payload);
                else if (typeof o.onSelect === 'function') o.onSelect(payload.path, payload);
                return;
            }
            var chosen = filePath || state.selectedFile;
            if (!chosen) return;
            close();
            if (typeof o.onSelect === 'function') o.onSelect(chosen);
        }

        function sortIndicator(col) {
            if (state.sortBy !== col) return '<span class="fwwebex-fb-sort-ind">&#x2195;</span>';
            return '<span class="fwwebex-fb-sort-ind is-active">' + (state.sortDir === 'desc' ? '&#x25BC;' : '&#x25B2;') + '</span>';
        }

        function render(preserveFocusAttr) {
            var prevActive = (typeof document !== 'undefined' && document.activeElement) ? document.activeElement : null;
            var selStart = (prevActive && typeof prevActive.selectionStart === 'number') ? prevActive.selectionStart : null;
            var selEnd = (prevActive && typeof prevActive.selectionEnd === 'number') ? prevActive.selectionEnd : null;

            var activeDirShown = activeDir();
            var displayPath = (state.rootLabel || '[SERVIDOR]\\').replace(/\\+$/, '') + activeDirShown;
            var transformStyle = (!state.maximized && (state.dx || state.dy))
                ? (' style="transform:translate(' + state.dx + 'px,' + state.dy + 'px)"')
                : '';

            var visibleDirs = sortDirs(filterEntries(state.dirs, state.searchQuery), state.dirSortDir);
            var visibleFiles = sortFiles(filterEntries(state.files, state.searchQuery), state.sortBy, state.sortDir);

            var modeBtns = '<div class="btn-group btn-group-sm">'
                + '<button type="button" class="btn ' + (state.mode === 'split' ? 'btn-primary' : 'btn-outline-secondary') + '" data-fb-mode="split" title="Modo Lado a Lado (Protheus)">Lado a Lado</button>'
                + '<button type="button" class="btn ' + (state.mode === 'list' ? 'btn-primary' : 'btn-outline-secondary') + '" data-fb-mode="list" title="Modo Lista Unica">Lista</button>'
                + '</div>';
            var html = '';
            // Path + Search toolbar
            html += '<div class="d-flex flex-wrap align-items-center gap-2">';
            html += '<div class="input-group input-group-sm flex-grow-1" style="min-width:220px;">';
            html += '<span class="input-group-text">Caminho</span>';
            html += '<input type="text" class="form-control" readonly value="' + esc(state.selectedFile && state.dialogMode !== 'save' ? ((state.rootLabel || '[SERVIDOR]\\').replace(/\\+$/, '') + state.selectedFile) : displayPath) + '">';
            html += '</div>';
            html += '<div class="btn-group btn-group-sm">';
            html += '<button type="button" class="btn btn-outline-secondary" data-fb-nav="' + esc(state.parentDir || '\\') + '"' + (state.currentDir === '\\' ? ' disabled' : '') + ' title="Pasta acima">Acima</button>';
            html += '<button type="button" class="btn btn-outline-secondary" data-fb-nav="\\" title="Raiz do Servidor">Raiz</button>';
            html += '<button type="button" class="btn btn-outline-primary" data-fb-refresh title="Atualizar">Atualizar</button>';
            html += '</div>';
            html += '<div class="input-group input-group-sm" style="max-width:290px;">';
            html += '<input type="search" class="form-control" data-fb-search placeholder="Pesquisar pasta ou arquivo..." value="' + esc(state.searchQuery) + '" aria-label="Pesquisar pasta ou arquivo">';
            if (state.searchQuery) {
                html += '<button type="button" class="btn btn-outline-secondary" data-fb-search-clear title="Limpar pesquisa">&times;</button>';
            }
            html += '</div>';
            html += '<span class="small text-secondary">' + visibleDirs.length + ' pasta(s) &middot; ' + visibleFiles.length + ' arquivo(s)</span>';
            html += '</div>';

            if (state.error) {
                html += '<div class="alert alert-danger py-2 px-3 small mb-0">' + esc(state.error) + '</div>';
            }

            if (state.loading) {
                html += '<div class="p-3 small text-secondary">Carregando diretorios do servidor...</div>';
            } else if (state.mode === 'split') {
                html += '<div class="fwwebex-fb-split">';
                // Left pane: Directories
                html += '<div class="fwwebex-fb-pane">';
                html += '<div class="fwwebex-fb-pane-head" data-fb-sort-dirs title="Clique para ordenar pastas"><span>Pastas</span><span class="fwwebex-fb-sort-ind is-active">' + (state.dirSortDir === 'desc' ? '&#x25BC;' : '&#x25B2;') + '</span></div>';
                if (state.currentDir && state.currentDir !== '\\') {
                    html += '<button type="button" class="fwwebex-fb-dir-item" data-fb-nav="' + esc(state.parentDir || '\\') + '"><span>.. (Voltar)</span></button>';
                }
                if (!visibleDirs.length) {
                    html += '<div class="p-3 small text-secondary">' + (state.searchQuery ? 'Nenhuma pasta encontrada para "' + esc(state.searchQuery) + '".' : 'Nenhuma subpasta neste diretorio.') + '</div>';
                } else {
                    visibleDirs.forEach(function (d) {
                        var dirAct = state.previewDir === d.path ? ' active' : '';
                        html += '<button type="button" class="fwwebex-fb-dir-item' + dirAct + '" data-fb-dir="' + esc(d.path) + '" title="Clique para ver arquivos; duplo clique para entrar"><span>[Pasta] ' + esc(d.name) + '</span><span class="small text-secondary">&gt;</span></button>';
                    });
                }
                html += '</div>';

                // Right pane: Sortable Files table
                html += '<div class="fwwebex-fb-pane">';
                if (!visibleFiles.length) {
                    html += '<div class="p-3 small text-secondary">' + (state.searchQuery ? ('Nenhum arquivo encontrado para "' + esc(state.searchQuery) + '".') : ('Nenhum arquivo encontrado para o filtro <code>' + esc(activeFilterMask()) + '</code>.')) + '</div>';
                } else {
                    html += '<table class="table table-sm table-hover align-middle mb-0"><thead><tr>'
                        + '<th class="fwwebex-fb-sortable" data-fb-sort="name" title="Ordenar por Nome">Nome do Arquivo ' + sortIndicator('name') + '</th>'
                        + '<th class="fwwebex-fb-sortable" data-fb-sort="size" title="Ordenar por Tamanho">Tamanho ' + sortIndicator('size') + '</th>'
                        + '<th class="fwwebex-fb-sortable" data-fb-sort="date" title="Ordenar por Data">Data ' + sortIndicator('date') + '</th>'
                        + '</tr></thead><tbody>';
                    visibleFiles.forEach(function (f) {
                        var act = state.selectedFile === f.path ? ' active' : '';
                        html += '<tr class="fwwebex-fb-file-row' + act + '" data-fb-file="' + esc(f.path) + '" data-fb-file-name="' + esc(f.name) + '">';
                        html += '<td>' + esc(f.name) + '</td>';
                        html += '<td class="small">' + esc(formatSize(f.size)) + '</td>';
                        html += '<td class="small">' + esc(f.date || '') + '</td>';
                        html += '</tr>';
                    });
                    html += '</tbody></table>';
                }
                html += '</div></div>';
            } else {
                // Single list mode with sort bar
                html += '<div class="d-flex align-items-center gap-2 small">';
                html += '<span class="text-secondary">Ordenar por:</span>';
                html += '<div class="btn-group btn-group-sm">';
                ['name', 'size', 'date'].forEach(function (col) {
                    var lbl = col === 'name' ? 'Nome' : (col === 'size' ? 'Tamanho' : 'Data');
                    html += '<button type="button" class="btn ' + (state.sortBy === col ? 'btn-primary' : 'btn-outline-secondary') + '" data-fb-sort="' + col + '">' + lbl + ' ' + sortIndicator(col) + '</button>';
                });
                html += '</div></div>';
                html += '<div class="fwwebex-fb-pane" style="max-height:52vh">';
                if (state.currentDir && state.currentDir !== '\\') {
                    html += '<button type="button" class="fwwebex-fb-dir-item" data-fb-nav="' + esc(state.parentDir || '\\') + '"><span>.. (Voltar)</span></button>';
                }
                visibleDirs.forEach(function (d) {
                    html += '<button type="button" class="fwwebex-fb-dir-item" data-fb-dir="' + esc(d.path) + '"><span>[Pasta] ' + esc(d.name) + '</span><span class="small text-secondary">Abrir</span></button>';
                });
                visibleFiles.forEach(function (f) {
                    var act = state.selectedFile === f.path ? ' active' : '';
                    html += '<button type="button" class="fwwebex-fb-dir-item' + act + '" data-fb-file="' + esc(f.path) + '" data-fb-file-name="' + esc(f.name) + '"><span>[Arquivo] ' + esc(f.name) + '</span><span class="small text-secondary">' + esc(formatSize(f.size)) + (f.date ? ' | ' + esc(f.date) : '') + '</span></button>';
                });
                if (!visibleDirs.length && !visibleFiles.length) {
                    html += '<div class="p-3 small text-secondary">Pasta vazia para o filtro <code>' + esc(activeFilterMask()) + '</code>.</div>';
                }
                html += '</div>';
            }

            // Optional Save As bar (filename + Local/Server/Both destination)
            if (state.dialogMode === 'save') {
                html += '<div class="fwwebex-fb-savebar">';
                html += '<div class="input-group input-group-sm flex-grow-1" style="min-width:240px;">';
                html += '<span class="input-group-text">Nome do arquivo</span>';
                html += '<input type="text" class="form-control" data-fb-save-name value="' + esc(state.saveFileName) + '" placeholder="arquivo.csv">';
                html += '</div>';
                if (state.allowLocalChoice) {
                    html += '<div class="input-group input-group-sm" style="max-width:300px;">';
                    html += '<span class="input-group-text">Salvar em</span>';
                    html += '<select class="form-select" data-fb-save-target>'
                        + '<option value="server"' + (state.saveTarget === 'server' ? ' selected' : '') + '>Servidor (RootPath)</option>'
                        + '<option value="local"' + (state.saveTarget === 'local' ? ' selected' : '') + '>Local (Download)</option>'
                        + '<option value="both"' + (state.saveTarget === 'both' ? ' selected' : '') + '>Ambos (Local + Servidor)</option>'
                        + '</select>';
                    html += '</div>';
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
            var canConfirm = state.dialogMode === 'save' ? !!String(state.saveFileName || '').trim() : !!state.selectedFile;
            ftr += '<div class="d-flex gap-2">';
            if (state.allowDefaultAction && typeof o.onDefaultAction === 'function') {
                ftr += '<button type="button" class="btn btn-sm btn-outline-warning" data-fb-default>' + esc(state.defaultActionLabel) + '</button>';
            }
            ftr += '<button type="button" class="btn btn-sm btn-outline-secondary" data-fb-close>Cancelar</button>';
            ftr += '<button type="button" class="btn btn-sm btn-primary" data-fb-open ' + (canConfirm ? '' : 'disabled') + '>' + esc(state.confirmLabel) + '</button>';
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

            if (preserveFocusAttr) {
                var focusEl = host.querySelector('[' + preserveFocusAttr + ']');
                if (focusEl && typeof focusEl.focus === 'function') {
                    focusEl.focus();
                    if (selStart !== null && typeof focusEl.setSelectionRange === 'function') {
                        try { focusEl.setSelectionRange(selStart, selEnd); } catch (e) {}
                    }
                }
            }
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
                if (state.previewDir) previewFolder(state.previewDir);
                else loadDir(state.currentDir);
            });

            var inpSearch = host.querySelector('[data-fb-search]');
            if (inpSearch) {
                inpSearch.addEventListener('input', function () {
                    state.searchQuery = inpSearch.value;
                    render('data-fb-search');
                });
            }
            var btnClrSearch = host.querySelector('[data-fb-search-clear]');
            if (btnClrSearch) {
                btnClrSearch.addEventListener('click', function () {
                    state.searchQuery = '';
                    render('data-fb-search');
                });
            }

            host.querySelectorAll('[data-fb-sort]').forEach(function (el) {
                el.addEventListener('click', function () {
                    var col = el.getAttribute('data-fb-sort');
                    if (state.sortBy === col) {
                        state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
                    } else {
                        state.sortBy = col;
                        state.sortDir = 'asc';
                    }
                    render();
                });
            });
            var btnSortDirs = host.querySelector('[data-fb-sort-dirs]');
            if (btnSortDirs) {
                btnSortDirs.addEventListener('click', function () {
                    state.dirSortDir = state.dirSortDir === 'asc' ? 'desc' : 'asc';
                    render();
                });
            }

            host.querySelectorAll('[data-fb-file]').forEach(function (el) {
                el.addEventListener('click', function () {
                    state.selectedFile = el.getAttribute('data-fb-file');
                    if (state.dialogMode === 'save') {
                        var fn = el.getAttribute('data-fb-file-name');
                        if (fn) state.saveFileName = fn;
                    }
                    render();
                });
                el.addEventListener('dblclick', function () {
                    if (state.dialogMode === 'save') {
                        var fn = el.getAttribute('data-fb-file-name');
                        if (fn) state.saveFileName = fn;
                        confirmSelection();
                    } else {
                        confirmSelection(el.getAttribute('data-fb-file'));
                    }
                });
            });

            var inpSaveName = host.querySelector('[data-fb-save-name]');
            if (inpSaveName) {
                inpSaveName.addEventListener('input', function () {
                    state.saveFileName = inpSaveName.value;
                    var btnConfirm = host.querySelector('[data-fb-open]');
                    if (btnConfirm) btnConfirm.disabled = !String(state.saveFileName || '').trim();
                });
                inpSaveName.addEventListener('keydown', function (ev) {
                    if (ev.key === 'Enter') { ev.preventDefault(); confirmSelection(); }
                });
            }
            var selTarget = host.querySelector('[data-fb-save-target]');
            if (selTarget) {
                selTarget.addEventListener('change', function () {
                    state.saveTarget = selTarget.value || 'server';
                });
            }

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

        loadDir(state.currentDir);
        return { close: close, reload: function () { (state.previewDir ? previewFolder(state.previewDir) : loadDir(state.currentDir)); } };
    }

    function openSaveDialog(opts) {
        var merged = {};
        var src = opts || {};
        Object.keys(src).forEach(function (k) { merged[k] = src[k]; });
        merged.dialogMode = 'save';
        return open(merged);
    }

    root.FileBrowser = {
        __loaded: true,
        open: open,
        openSaveDialog: openSaveDialog,
        parseDateKey: parseDateKey,
        filterEntries: filterEntries,
        sortDirs: sortDirs,
        sortFiles: sortFiles,
        PRESET_FILTERS: PRESET_FILTERS
    };
})(typeof window !== 'undefined' ? window : global);
