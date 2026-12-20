/*
  FWWebEx Reusable Access Control / RBAC Admin Runtime (Core)
  Habilitado exclusivamente para usuario 000000 (admin) ou Grupo Administrador (000000).
  100% offline, 7-bit ASCII, reutilizavel em WebExDBStudio e qualquer app FWWebEx.
  Released to Public Domain.
*/
(function (global) {
    'use strict';

    var root = global.FWWebEx = global.FWWebEx || {};

    var PRESETS = [
        { id: 'READONLY', label: 'READONLY (Somente Leitura)', desc: 'Visualiza tabelas e estruturas; sem escrita, sem SQL DML, sem exportacao.' },
        { id: 'ANALYST',  label: 'ANALYST (Analista / BI)',    desc: 'Leitura, SQL SELECT, Exportacao e BI; sem escrita ou DML.' },
        { id: 'OPERATOR', label: 'OPERATOR (Operador)',        desc: 'Leitura, edicao/inclusao/exclusao logica e exportacao; sem PACK/ZAP ou SQL DML.' },
        { id: 'DBA',      label: 'DBA / ADMIN (Completo)',     desc: 'Acesso completo incluindo SQL DML, PACK/ZAP e todos os conectores.' }
    ];

    function esc(v) {
        return String(v == null ? '' : v)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function deepClone(obj) {
        if (obj == null || typeof obj !== 'object') return obj;
        try {
            return JSON.parse(JSON.stringify(obj));
        } catch (_e) {
            return Array.isArray(obj) ? obj.slice() : {};
        }
    }

    function deepMerge(target, source) {
        var out = deepClone(target && typeof target === 'object' ? target : {});
        if (!source || typeof source !== 'object') return out;
        Object.keys(source).forEach(function (k) {
            var sv = source[k];
            if (sv && typeof sv === 'object' && !Array.isArray(sv)) {
                out[k] = deepMerge(out[k] && typeof out[k] === 'object' && !Array.isArray(out[k]) ? out[k] : {}, sv);
            } else {
                out[k] = deepClone(sv);
            }
        });
        return out;
    }

    function createDefaultConfig() {
        return {
            version: 1,
            defaultMode: 'DENY',
            defaultPreset: 'READONLY',
            users: {},
            groups: {},
            updatedAt: '',
            updatedBy: ''
        };
    }

    function normalizeConfig(cfg) {
        var out = createDefaultConfig();
        if (!cfg || typeof cfg !== 'object') return out;
        out.defaultMode = String(cfg.defaultMode || 'DENY').trim().toUpperCase() === 'ALLOW' ? 'ALLOW' : 'DENY';
        out.defaultPreset = String(cfg.defaultPreset || 'READONLY').trim().toUpperCase() || 'READONLY';
        out.users = (cfg.users && typeof cfg.users === 'object' && !Array.isArray(cfg.users)) ? deepClone(cfg.users) : {};
        out.groups = (cfg.groups && typeof cfg.groups === 'object' && !Array.isArray(cfg.groups)) ? deepClone(cfg.groups) : {};
        out.updatedAt = String(cfg.updatedAt || '');
        out.updatedBy = String(cfg.updatedBy || '');
        return out;
    }

    function parseWildcardList(text) {
        if (Array.isArray(text)) {
            text = text.join(',');
        }
        var raw = String(text == null ? '' : text).split(/[,;\r\n]+/);
        var seen = {};
        var out = [];
        raw.forEach(function (item) {
            var norm = String(item || '').trim().toUpperCase();
            if (norm && !seen[norm]) {
                seen[norm] = true;
                out.push(norm);
            }
        });
        return out;
    }

    function formatWildcardList(arr) {
        if (!Array.isArray(arr)) return '';
        return arr.map(function (s) { return String(s || '').trim().toUpperCase(); }).filter(Boolean).join(', ');
    }

    function matchWildcard(value, pattern) {
        var v = String(value || '').trim().toUpperCase();
        var p = String(pattern || '').trim().toUpperCase();
        if (!p) return false;
        if (p === '*') return true;
        var lead = p.charAt(0) === '*';
        var trail = p.charAt(p.length - 1) === '*';
        var needle = p.replace(/\*/g, '');
        if (lead && trail) return v.indexOf(needle) >= 0;
        if (trail) return v.indexOf(needle) === 0;
        if (lead) return v.length >= needle.length && v.slice(v.length - needle.length) === needle;
        return v === p;
    }

    function presetPolicy(presetName) {
        var key = String(presetName || 'READONLY').trim().toUpperCase();
        var connectors = { topconn: true, hbBridgeTcp: true, hbBridgeHttp: true, sqlite: true, sqliteSys: true };
        var dbStudio;
        if (key === 'READONLY' || key === 'VIEWER') {
            dbStudio = {
                connectors: connectors,
                topFiles: { enabled: true, viewData: true, viewStruct: true, viewIndexes: true, allowWrite: false, insert: false, edit: false, delete: false, recall: false, replace: false, pack: false, zap: false },
                files: { enabled: true, browseServer: true, allowWrite: false },
                sqlConsole: { enabled: false, select: false, allowDml: false },
                tools: { export: false, bi: false, countSum: true, setDeleted: true },
                allowedTables: [],
                blockedTables: []
            };
        } else if (key === 'ANALYST') {
            dbStudio = {
                connectors: connectors,
                topFiles: { enabled: true, viewData: true, viewStruct: true, viewIndexes: true, allowWrite: false, insert: false, edit: false, delete: false, recall: false, replace: false, pack: false, zap: false },
                files: { enabled: true, browseServer: true, allowWrite: false },
                sqlConsole: { enabled: true, select: true, allowDml: false },
                tools: { export: true, bi: true, countSum: true, setDeleted: true },
                allowedTables: [],
                blockedTables: []
            };
        } else if (key === 'OPERATOR') {
            dbStudio = {
                connectors: connectors,
                topFiles: { enabled: true, viewData: true, viewStruct: true, viewIndexes: true, allowWrite: true, insert: true, edit: true, delete: true, recall: true, replace: true, pack: false, zap: false },
                files: { enabled: true, browseServer: true, allowWrite: true },
                sqlConsole: { enabled: true, select: true, allowDml: false },
                tools: { export: true, bi: true, countSum: true, setDeleted: true },
                allowedTables: [],
                blockedTables: []
            };
        } else {
            key = key === 'ADMIN' ? 'ADMIN' : 'DBA';
            dbStudio = {
                connectors: connectors,
                topFiles: { enabled: true, viewData: true, viewStruct: true, viewIndexes: true, allowWrite: true, insert: true, edit: true, delete: true, recall: true, replace: true, pack: true, zap: true },
                files: { enabled: true, browseServer: true, allowWrite: true },
                sqlConsole: { enabled: true, select: true, allowDml: true },
                tools: { export: true, bi: true, countSum: true, setDeleted: true },
                allowedTables: [],
                blockedTables: []
            };
        }
        return { preset: key, dbStudio: dbStudio };
    }

    function buildRuleOverrides(state, appKey) {
        var key = String(appKey || 'dbStudio');
        var s = state || {};
        var appBlock = {
            connectors: {
                topconn: s.connTopconn !== false,
                hbBridgeTcp: s.connHbTcp !== false,
                hbBridgeHttp: s.connHbHttp !== false,
                sqlite: s.connSqlite !== false,
                sqliteSys: s.connSqliteSys !== false
            },
            topFiles: {
                enabled: s.topEnabled !== false,
                viewData: s.topViewData !== false,
                allowWrite: !!s.topAllowWrite,
                insert: !!s.topInsert,
                edit: !!s.topEdit,
                delete: !!s.topDelete,
                recall: !!s.topRecall,
                replace: !!s.topReplace,
                pack: !!s.topPack,
                zap: !!s.topZap
            },
            files: {
                enabled: s.filesEnabled !== false,
                browseServer: s.filesBrowse !== false,
                allowWrite: !!s.filesWrite
            },
            sqlConsole: {
                enabled: !!s.sqlEnabled,
                select: !!s.sqlEnabled,
                allowDml: !!s.sqlDml
            },
            tools: {
                export: !!s.toolsExport,
                bi: !!s.toolsBi,
                countSum: s.toolsCountSum !== false,
                setDeleted: s.toolsSetDeleted !== false
            },
            allowedTables: parseWildcardList(s.allowedTables),
            blockedTables: parseWildcardList(s.blockedTables)
        };
        var out = {};
        out[key] = appBlock;
        return out;
    }

    function simulateUserAccessLocal(config, userObj, appKey) {
        var cfg = normalizeConfig(config);
        var app = String(appKey || 'dbStudio');
        var u = userObj || {};
        var uid = String(u.userId || '').trim();
        var groups = Array.isArray(u.groups)
            ? u.groups.map(function (g) { return String(g || '').trim(); }).filter(Boolean)
            : parseWildcardList(u.groups || '');

        var isSuper = uid === '000000' || !!u.isAdmin || groups.indexOf('000000') >= 0;
        if (isSuper) {
            return {
                ok: true,
                userId: uid,
                isSuperAdmin: true,
                allowed: true,
                source: 'SUPER_ADMIN',
                preset: 'ADMIN',
                matchedGroups: groups,
                policy: presetPolicy('ADMIN')
            };
        }

        var allowed = false;
        var source = 'DEFAULT_DENY';
        var preset = cfg.defaultPreset;
        var policy = null;
        var matchedGroups = [];

        if (uid && cfg.users[uid] && typeof cfg.users[uid] === 'object') {
            var uRule = cfg.users[uid];
            preset = String(uRule.preset || cfg.defaultPreset).trim().toUpperCase();
            allowed = uRule.enabled !== false;
            source = allowed ? 'USER' : 'USER_DENY';
            policy = presetPolicy(preset);
            if (uRule.overrides && typeof uRule.overrides === 'object') {
                policy = deepMerge(policy, uRule.overrides);
            }
        } else {
            var anyGrp = false;
            var grpDenied = false;
            groups.forEach(function (g) {
                var gRule = cfg.groups[g];
                if (!gRule || typeof gRule !== 'object') return;
                matchedGroups.push(g);
                if (gRule.enabled === false) {
                    grpDenied = true;
                    return;
                }
                preset = String(gRule.preset || cfg.defaultPreset).trim().toUpperCase();
                policy = policy ? deepMerge(policy, presetPolicy(preset)) : presetPolicy(preset);
                if (gRule.overrides && typeof gRule.overrides === 'object') {
                    policy = deepMerge(policy, gRule.overrides);
                }
                anyGrp = true;
            });

            if (anyGrp) {
                allowed = true;
                source = 'GROUP';
            } else if (grpDenied) {
                allowed = false;
                source = 'GROUP_DENY';
                policy = presetPolicy('READONLY');
            } else {
                allowed = cfg.defaultMode === 'ALLOW';
                source = allowed ? 'DEFAULT_ALLOW' : 'DEFAULT_DENY';
                preset = cfg.defaultPreset;
                policy = presetPolicy(cfg.defaultPreset);
            }
        }

        if (!allowed && policy && policy[app] && typeof policy[app] === 'object') {
            policy[app].enabled = false;
        }

        return {
            ok: true,
            userId: uid,
            isSuperAdmin: false,
            allowed: allowed,
            source: source,
            preset: preset,
            matchedGroups: matchedGroups,
            policy: policy
        };
    }

    function extractEffectiveAppPolicy(rule, appKey) {
        var key = String(appKey || 'dbStudio');
        var base = presetPolicy(rule && rule.preset ? rule.preset : 'READONLY');
        var merged = rule && rule.overrides ? deepMerge(base, rule.overrides) : base;
        return merged[key] || presetPolicy('READONLY').dbStudio;
    }

    function renderAccessDenied(host, opts) {
        if (!host) return;
        var o = opts || {};
        var uid = String(o.currentUserId || '').trim() || 'Desconhecido';
        var src = String(o.accessSource || 'DEFAULT_DENY');
        var appTitle = String(o.appTitle || 'WebExDBStudio');
        host.innerHTML =
            '<div class="fwwebex-acl-denied-wrap">' +
            '  <div class="fwwebex-acl-denied-card">' +
            '    <div class="fwwebex-acl-denied-icon">&#x1F512;</div>' +
            '    <h4 style="margin:0 0 0.45rem;font-weight:700;">Acesso Restrito</h4>' +
            '    <p style="margin:0;font-size:0.9rem;">Seu usuario nao possui permissao para acessar o <strong>' + esc(appTitle) + '</strong>.</p>' +
            '    <p style="margin:0.45rem 0 0;font-size:0.82rem;opacity:0.8;">Solicite a liberacao de usuario ou grupo ao Administrador do Protheus (ID <strong>000000</strong> ou <strong>Grupo Administrador</strong>).</p>' +
            '    <div class="fwwebex-acl-denied-meta">' +
            '      Usuario: <strong>' + esc(uid) + '</strong> &middot; Politica aplicada: <strong>' + esc(src) + '</strong>' +
            '    </div>' +
            '  </div>' +
            '</div>';
    }

    function openAccessAdminModal(opts) {
        if (typeof document === 'undefined') return null;
        var o = opts || {};
        var sendAction = typeof o.sendAction === 'function' ? o.sendAction : null;
        var appKey = String(o.appKey || 'dbStudio');
        var currentUserId = String(o.currentUserId || '000000');
        var title = String(o.title || 'Controle de Acesso & Permissoes (Admin)');

        var state = {
            tab: 'users',
            config: createDefaultConfig(),
            directory: { users: [], groups: [], loaded: false },
            selectedUser: '',
            selectedGroup: '',
            dirSearch: '',
            simResult: null,
            busy: false,
            statusMsg: 'Carregando politica de acesso...'
        };

        var backdrop = document.createElement('div');
        backdrop.className = 'fwwebex-acl-backdrop';
        backdrop.setAttribute('role', 'dialog');
        backdrop.setAttribute('aria-modal', 'true');
        backdrop.setAttribute('aria-label', title);

        function close() {
            if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
        }

        function showLoading(t, s) {
            if (root.Loading && typeof root.Loading.show === 'function') root.Loading.show(t || 'Carregando...', s || 'Aguarde...');
        }
        function hideLoading() {
            if (root.Loading && typeof root.Loading.hide === 'function') root.Loading.hide();
        }

        function setStatus(msg) {
            state.statusMsg = String(msg || '');
            var el = backdrop.querySelector('[data-acl-status]');
            if (el) el.textContent = state.statusMsg;
        }

        function ensureRule(bucket, id, label) {
            var cleanId = String(id || '').trim();
            if (!cleanId) return;
            var map = bucket === 'groups' ? state.config.groups : state.config.users;
            if (!map[cleanId]) {
                map[cleanId] = {
                    name: String(label || ''),
                    enabled: true,
                    preset: 'READONLY',
                    overrides: {}
                };
            }
            if (bucket === 'groups') state.selectedGroup = cleanId;
            else state.selectedUser = cleanId;
        }

        function renderRuleEditor(bucket, id) {
            var map = bucket === 'groups' ? state.config.groups : state.config.users;
            var rule = id ? map[id] : null;
            if (!id || !rule) {
                return '<div class="fwwebex-acl-panel"><p class="fwwebex-acl-sub" style="margin:0;">Selecione um ' +
                    (bucket === 'groups' ? 'grupo Protheus' : 'usuario') +
                    ' a esquerda ou adicione um novo para configurar permissoes granulares.</p></div>';
            }
            var eff = extractEffectiveAppPolicy(rule, appKey);
            var conn = eff.connectors || {};
            var tf = eff.topFiles || {};
            var fl = eff.files || {};
            var sql = eff.sqlConsole || {};
            var tl = eff.tools || {};
            var presetOpts = PRESETS.map(function (p) {
                var sel = String(rule.preset || 'READONLY').toUpperCase() === p.id ? ' selected' : '';
                return '<option value="' + p.id + '"' + sel + '>' + esc(p.label) + '</option>';
            }).join('');

            return (
                '<div class="fwwebex-acl-panel" data-acl-editor="' + esc(bucket) + '" data-acl-id="' + esc(id) + '">' +
                '  <div class="fwwebex-acl-row" style="justify-content:space-between;">' +
                '    <div>' +
                '      <strong>' + esc(id) + (rule.name ? ' - ' + esc(rule.name) : '') + '</strong>' +
                '      <div class="fwwebex-acl-sub">' + (bucket === 'groups' ? 'Regra de Grupo Protheus' : 'Regra Individual (sobrepoe grupos)') + '</div>' +
                '    </div>' +
                '    <button type="button" class="btn btn-sm btn-outline-danger" data-acl-remove-rule>Remover Regra</button>' +
                '  </div>' +
                '  <div class="fwwebex-acl-row">' +
                '    <label class="fwwebex-acl-switch">' +
                '      <input type="checkbox" data-acl-field="enabled"' + (rule.enabled !== false ? ' checked' : '') + ' />' +
                '      <span>Acesso Liberado (desmarque para bloqueio explicito)</span>' +
                '    </label>' +
                '    <label style="font-size:0.8rem;display:flex;align-items:center;gap:0.4rem;">Preset Base:' +
                '      <select class="fwwebex-acl-input" data-acl-field="preset">' + presetOpts + '</select>' +
                '    </label>' +
                '  </div>' +
                '  <div class="fwwebex-acl-grid">' +
                '    <div class="fwwebex-acl-card">' +
                '      <div class="fwwebex-acl-section-title">Conectores</div>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="connTopconn"' + (conn.topconn !== false ? ' checked' : '') + ' /> TOPCONN / DBAccess</label>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="connHbTcp"' + (conn.hbBridgeTcp !== false ? ' checked' : '') + ' /> HB.Bridge TCP</label>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="connHbHttp"' + (conn.hbBridgeHttp !== false ? ' checked' : '') + ' /> HB.Bridge HTTP</label>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="connSqlite"' + (conn.sqlite !== false ? ' checked' : '') + ' /> SQLite Local</label>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="connSqliteSys"' + (conn.sqliteSys !== false ? ' checked' : '') + ' /> SQLite Sys</label>' +
                '    </div>' +
                '    <div class="fwwebex-acl-card">' +
                '      <div class="fwwebex-acl-section-title">TopFiles / Tabelas</div>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="topEnabled"' + (tf.enabled !== false ? ' checked' : '') + ' /> Aba TopFiles</label>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="topViewData"' + (tf.viewData !== false ? ' checked' : '') + ' /> Visualizar Dados</label>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="topAllowWrite"' + (tf.allowWrite ? ' checked' : '') + ' /> Permitir Escrita</label>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="topEdit"' + (tf.edit ? ' checked' : '') + ' /> Editar Registro</label>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="topInsert"' + (tf.insert ? ' checked' : '') + ' /> Inserir Registro</label>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="topDelete"' + (tf.delete ? ' checked' : '') + ' /> Deletar / Recall</label>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="topReplace"' + (tf.replace ? ' checked' : '') + ' /> Replace em Lote</label>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="topPack"' + (tf.pack ? ' checked' : '') + ' /> PACK (Fisico)</label>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="topZap"' + (tf.zap ? ' checked' : '') + ' /> ZAP (Limpar Tabela)</label>' +
                '    </div>' +
                '    <div class="fwwebex-acl-card">' +
                '      <div class="fwwebex-acl-section-title">SQL Console, Files &amp; Tools</div>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="sqlEnabled"' + (sql.enabled ? ' checked' : '') + ' /> Console SQL (SELECT)</label>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="sqlDml"' + (sql.allowDml ? ' checked' : '') + ' /> SQL DML (UPDATE/DELETE)</label>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="filesEnabled"' + (fl.enabled !== false ? ' checked' : '') + ' /> Aba Files</label>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="filesWrite"' + (fl.allowWrite ? ' checked' : '') + ' /> Files: Escrita/Upload</label>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="toolsExport"' + (tl.export ? ' checked' : '') + ' /> Exportar (CSV/Excel/SQLite)</label>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="toolsBi"' + (tl.bi ? ' checked' : '') + ' /> BI / Graficos / Kanban</label>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="toolsCountSum"' + (tl.countSum !== false ? ' checked' : '') + ' /> Count / Sum</label>' +
                '      <label class="fwwebex-acl-switch"><input type="checkbox" data-acl-perm="toolsSetDeleted"' + (tl.setDeleted !== false ? ' checked' : '') + ' /> SET DELETED</label>' +
                '    </div>' +
                '  </div>' +
                '  <div class="fwwebex-acl-grid">' +
                '    <div style="font-size:0.78rem;display:flex;flex-direction:column;gap:0.25rem;">' +
                '      <span>Tabelas Permitidas (wildcard, ex: SA1*, SB1*, SF2* - vazio = todas)</span>' +
                '      <div class="fwwebex-acl-row">' +
                '        <input type="text" class="fwwebex-acl-input" style="flex:1;" data-acl-perm="allowedTables" value="' + esc(formatWildcardList(eff.allowedTables)) + '" placeholder="Ex: SA1*, SB1*, SC5*" />' +
                '        <button type="button" class="btn btn-sm btn-outline-secondary" data-acl-f3="allowedTables" title="Consultar tabela (F3)">F3</button>' +
                '      </div>' +
                '    </div>' +
                '    <div style="font-size:0.78rem;display:flex;flex-direction:column;gap:0.25rem;">' +
                '      <span>Tabelas Bloqueadas (wildcard, ex: SRA*, SRD*, SX*)</span>' +
                '      <div class="fwwebex-acl-row">' +
                '        <input type="text" class="fwwebex-acl-input" style="flex:1;" data-acl-perm="blockedTables" value="' + esc(formatWildcardList(eff.blockedTables)) + '" placeholder="Ex: SRA*, SRD*, SX3*" />' +
                '        <button type="button" class="btn btn-sm btn-outline-secondary" data-acl-f3="blockedTables" title="Consultar tabela (F3)">F3</button>' +
                '      </div>' +
                '    </div>' +
                '  </div>' +
                '</div>'
            );
        }

        function renderBucketTab(bucket) {
            var isGrp = bucket === 'groups';
            var map = isGrp ? state.config.groups : state.config.users;
            var selectedId = isGrp ? state.selectedGroup : state.selectedUser;
            var ids = Object.keys(map).sort();
            var dirItems = isGrp ? state.directory.groups : state.directory.users;
            var needle = state.dirSearch.trim().toUpperCase();
            var filteredDir = dirItems.filter(function (item) {
                if (!needle) return true;
                var hay = (String(item.id || '') + ' ' + String(item.login || '') + ' ' + String(item.name || '')).toUpperCase();
                return hay.indexOf(needle) >= 0;
            }).slice(0, 40);

            var configuredHtml = ids.length
                ? ids.map(function (id) {
                    var r = map[id];
                    var selCls = id === selectedId ? ' is-selected' : '';
                    var badge = r.enabled === false
                        ? '<span class="fwwebex-acl-badge fwwebex-acl-badge-deny">NEGADO</span>'
                        : '<span class="fwwebex-acl-badge fwwebex-acl-badge-allow">' + esc(r.preset || 'READONLY') + '</span>';
                    return '<button type="button" class="fwwebex-acl-list-item' + selCls + '" data-acl-select-id="' + esc(id) + '">' +
                        '<span><strong>' + esc(id) + '</strong>' + (r.name ? ' - ' + esc(r.name) : '') + '</span>' + badge +
                        '</button>';
                }).join('')
                : '<div class="fwwebex-acl-sub">Nenhuma regra cadastrada ainda.</div>';

            var dirHtml = filteredDir.length
                ? filteredDir.map(function (it) {
                    var label = it.login ? (it.login + ' - ' + (it.name || '')) : (it.name || '');
                    return '<button type="button" class="fwwebex-acl-list-item" data-acl-add-dir-id="' + esc(it.id) + '" data-acl-add-dir-name="' + esc(label) + '">' +
                        '<span><strong>' + esc(it.id) + '</strong> ' + esc(label) + '</span>' +
                        '<span class="fwwebex-acl-badge fwwebex-acl-badge-info">+ Add</span>' +
                        '</button>';
                }).join('')
                : '<div class="fwwebex-acl-sub">' + (state.directory.loaded ? 'Nenhum registro encontrado no diretorio.' : 'Clique em Buscar Diretorio para listar do Protheus.') + '</div>';

            return (
                '<div class="fwwebex-acl-split">' +
                '  <div class="fwwebex-acl-panel">' +
                '    <div class="fwwebex-acl-section-title">' + (isGrp ? 'Grupos Configurados' : 'Usuarios Configurados') + ' (' + ids.length + ')</div>' +
                '    <div class="fwwebex-acl-list">' + configuredHtml + '</div>' +
                '    <div class="fwwebex-acl-section-title" style="margin-top:0.4rem;">Adicionar Manualmente</div>' +
                '    <div class="fwwebex-acl-row">' +
                '      <input type="text" class="fwwebex-acl-input" style="flex:1;min-width:110px;" data-acl-manual-id placeholder="' + (isGrp ? 'ID Grupo (ex: 000001)' : 'ID Usuario (ex: 000015)') + '" />' +
                '      <input type="text" class="fwwebex-acl-input" style="flex:1;min-width:110px;" data-acl-manual-name placeholder="Nome / Descricao" />' +
                '      <button type="button" class="btn btn-sm btn-outline-primary" data-acl-manual-add>+ Adicionar</button>' +
                '    </div>' +
                '    <div class="fwwebex-acl-section-title" style="margin-top:0.4rem;">Diretorio Protheus</div>' +
                '    <div class="fwwebex-acl-row">' +
                '      <input type="text" class="fwwebex-acl-input" style="flex:1;" data-acl-dir-search value="' + esc(state.dirSearch) + '" placeholder="Filtrar por ID, login ou nome..." />' +
                '      <button type="button" class="btn btn-sm btn-outline-secondary" data-acl-dir-load>Buscar</button>' +
                '    </div>' +
                '    <div class="fwwebex-acl-list">' + dirHtml + '</div>' +
                '  </div>' +
                renderRuleEditor(bucket, selectedId) +
                '</div>'
            );
        }

        function renderSimulateTab() {
            var res = state.simResult;
            var resHtml = '';
            if (res) {
                var badge = res.allowed
                    ? '<span class="fwwebex-acl-badge fwwebex-acl-badge-allow">PERMITIDO</span>'
                    : '<span class="fwwebex-acl-badge fwwebex-acl-badge-deny">NEGADO</span>';
                resHtml =
                    '<div class="fwwebex-acl-panel">' +
                    '  <div class="fwwebex-acl-row">' + badge +
                    '    <span>Usuario: <strong>' + esc(res.userId || '(vazio)') + '</strong></span>' +
                    '    <span>Origem: <strong>' + esc(res.source) + '</strong></span>' +
                    '    <span>Preset: <strong>' + esc(res.preset) + '</strong></span>' +
                    '  </div>' +
                    '  <pre class="fwwebex-acl-pre">' + esc(JSON.stringify(res.policy && res.policy[appKey] ? res.policy[appKey] : res.policy, null, 2)) + '</pre>' +
                    '</div>';
            }
            return (
                '<div class="fwwebex-acl-panel">' +
                '  <div class="fwwebex-acl-section-title">Simulador de Permissao Efetiva (Precedencia: Super Admin &gt; Usuario &gt; Grupo &gt; Padrao)</div>' +
                '  <div class="fwwebex-acl-row">' +
                '    <input type="text" class="fwwebex-acl-input" data-acl-sim-user placeholder="ID Usuario (ex: 000015)" />' +
                '    <input type="text" class="fwwebex-acl-input" style="flex:1;min-width:220px;" data-acl-sim-groups placeholder="Grupos Protheus separados por virgula (ex: 000001, 000004)" />' +
                '    <button type="button" class="btn btn-sm btn-primary" data-acl-sim-run>Simular Acesso</button>' +
                '  </div>' +
                '</div>' + resHtml
            );
        }

        function syncEditorFromDom() {
            var ed = backdrop.querySelector('[data-acl-editor]');
            if (!ed) return;
            var bucket = ed.getAttribute('data-acl-editor');
            var id = ed.getAttribute('data-acl-id');
            var map = bucket === 'groups' ? state.config.groups : state.config.users;
            if (!id || !map[id]) return;

            var enabledEl = ed.querySelector('[data-acl-field="enabled"]');
            var presetEl = ed.querySelector('[data-acl-field="preset"]');
            if (enabledEl) map[id].enabled = !!enabledEl.checked;
            if (presetEl) map[id].preset = String(presetEl.value || 'READONLY').toUpperCase();

            var permState = {};
            ed.querySelectorAll('[data-acl-perm]').forEach(function (el) {
                var k = el.getAttribute('data-acl-perm');
                permState[k] = el.type === 'checkbox' ? !!el.checked : el.value;
            });
            permState.topRecall = !!permState.topDelete;
            permState.filesBrowse = !!permState.filesEnabled;
            map[id].overrides = buildRuleOverrides(permState, appKey);
        }

        function render() {
            var defPresetOpts = PRESETS.map(function (p) {
                var sel = state.config.defaultPreset === p.id ? ' selected' : '';
                return '<option value="' + p.id + '"' + sel + '>' + esc(p.id) + '</option>';
            }).join('');

            var bodyHtml = state.tab === 'simulate'
                ? renderSimulateTab()
                : renderBucketTab(state.tab);

            var metaInfo = state.config.updatedAt
                ? 'Ultima gravacao: ' + esc(state.config.updatedAt) + ' por ' + esc(state.config.updatedBy || '000000')
                : 'Politica padrao ativa (ainda nao salva em disco)';

            backdrop.innerHTML =
                '<div class="fwwebex-acl-modal">' +
                '  <div class="fwwebex-acl-header">' +
                '    <div>' +
                '      <h5 class="fwwebex-acl-title">' + esc(title) + ' <span class="fwwebex-acl-badge fwwebex-acl-badge-info">Super Admin: ' + esc(currentUserId) + '</span></h5>' +
                '      <div class="fwwebex-acl-sub">Protecao anti-lockout ativa: ID 000000 e Grupo 000000 sempre mantem acesso administrativo completo.</div>' +
                '    </div>' +
                '    <button type="button" class="btn btn-sm btn-outline-secondary" data-acl-close>Fechar</button>' +
                '  </div>' +
                '  <div class="fwwebex-acl-policy-bar">' +
                '    <div class="fwwebex-acl-policy-group">' +
                '      <strong>Politica Padrao (usuarios nao listados):</strong>' +
                '      <select class="fwwebex-acl-input" data-acl-default-mode>' +
                '        <option value="DENY"' + (state.config.defaultMode === 'DENY' ? ' selected' : '') + '>Acesso Negado (DENY - Recomendado)</option>' +
                '        <option value="ALLOW"' + (state.config.defaultMode === 'ALLOW' ? ' selected' : '') + '>Acesso Liberado (ALLOW)</option>' +
                '      </select>' +
                '      <span>Preset Padrao:</span>' +
                '      <select class="fwwebex-acl-input" data-acl-default-preset>' + defPresetOpts + '</select>' +
                '    </div>' +
                '    <div class="fwwebex-acl-sub">' + metaInfo + '</div>' +
                '  </div>' +
                '  <div class="fwwebex-acl-tabs">' +
                '    <button type="button" class="fwwebex-acl-tab' + (state.tab === 'users' ? ' is-active' : '') + '" data-acl-tab="users">Usuarios (' + Object.keys(state.config.users).length + ')</button>' +
                '    <button type="button" class="fwwebex-acl-tab' + (state.tab === 'groups' ? ' is-active' : '') + '" data-acl-tab="groups">Grupos Protheus (' + Object.keys(state.config.groups).length + ')</button>' +
                '    <button type="button" class="fwwebex-acl-tab' + (state.tab === 'simulate' ? ' is-active' : '') + '" data-acl-tab="simulate">Simular Acesso</button>' +
                '  </div>' +
                '  <div class="fwwebex-acl-body">' + bodyHtml + '</div>' +
                '  <div class="fwwebex-acl-footer">' +
                '    <div class="fwwebex-acl-sub" data-acl-status>' + esc(state.statusMsg) + '</div>' +
                '    <div class="fwwebex-acl-row">' +
                '      <button type="button" class="btn btn-sm btn-outline-secondary" data-acl-close>Cancelar</button>' +
                '      <button type="button" class="btn btn-sm btn-primary" data-acl-save' + (state.busy ? ' disabled' : '') + '>Salvar Politica</button>' +
                '    </div>' +
                '  </div>' +
                '</div>';

            if (root.DBStudioDev && typeof root.DBStudioDev.attachModalWindow === 'function') {
                root.DBStudioDev.attachModalWindow(backdrop.querySelector('.fwwebex-acl-modal'), backdrop.querySelector('.fwwebex-acl-header'));
            }
            bindEvents();
        }

        function loadDirectory(searchTerm) {
            if (!sendAction) return;
            setStatus('Consultando diretorio de usuarios e grupos do Protheus...');
            showLoading('Consultando diretorio Protheus...', 'Carregando usuarios e grupos');
            sendAction('ACL_DIRECTORY', { search: String(searchTerm || '') }).then(function (res) {
                hideLoading();
                if (res && res.ok) {
                    state.directory.users = Array.isArray(res.users) ? res.users : [];
                    state.directory.groups = Array.isArray(res.groups) ? res.groups : [];
                    state.directory.loaded = true;
                    setStatus('Diretorio carregado: ' + state.directory.users.length + ' usuarios, ' + state.directory.groups.length + ' grupos.');
                    render();
                } else {
                    setStatus((res && res.error) || 'Nao foi possivel carregar diretorio do Protheus.');
                }
            }).catch(function (err) {
                hideLoading();
                setStatus('Erro ao consultar diretorio: ' + (err && err.message ? err.message : String(err)));
            });
        }

        function bindEvents() {
            backdrop.querySelectorAll('[data-acl-close]').forEach(function (b) {
                b.addEventListener('click', close);
            });

            backdrop.querySelectorAll('[data-acl-f3]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var targetKey = btn.getAttribute('data-acl-f3');
                    var lookupFn = (typeof o.openTableLookupF3 === 'function')
                        ? o.openTableLookupF3
                        : (root.DBStudioDev && typeof root.DBStudioDev.openTableLookupF3 === 'function' ? root.DBStudioDev.openTableLookupF3 : null);
                    if (!lookupFn) return;
                    lookupFn({
                        title: 'Consulta F3 - Adicionar Tabela (' + (targetKey === 'blockedTables' ? 'Bloqueadas' : 'Permitidas') + ')',
                        tables: o.tables || [],
                        sendAction: o.rawSendAction || null,
                        onSelect: function (picked) {
                            var inp = backdrop.querySelector('[data-acl-perm="' + targetKey + '"]');
                            if (!inp || !picked) return;
                            var cur = parseWildcardList(inp.value);
                            var pat = String(picked.alias || picked.table || '').trim().toUpperCase() + '*';
                            if (pat !== '*' && cur.indexOf(pat) < 0) cur.push(pat);
                            inp.value = formatWildcardList(cur);
                        }
                    });
                });
            });

            var defMode = backdrop.querySelector('[data-acl-default-mode]');
            if (defMode) {
                defMode.addEventListener('change', function () {
                    syncEditorFromDom();
                    state.config.defaultMode = defMode.value === 'ALLOW' ? 'ALLOW' : 'DENY';
                });
            }
            var defPreset = backdrop.querySelector('[data-acl-default-preset]');
            if (defPreset) {
                defPreset.addEventListener('change', function () {
                    syncEditorFromDom();
                    state.config.defaultPreset = String(defPreset.value || 'READONLY').toUpperCase();
                });
            }

            backdrop.querySelectorAll('[data-acl-tab]').forEach(function (t) {
                t.addEventListener('click', function () {
                    syncEditorFromDom();
                    state.tab = t.getAttribute('data-acl-tab');
                    render();
                });
            });

            backdrop.querySelectorAll('[data-acl-select-id]').forEach(function (b) {
                b.addEventListener('click', function () {
                    syncEditorFromDom();
                    var id = b.getAttribute('data-acl-select-id');
                    if (state.tab === 'groups') state.selectedGroup = id;
                    else state.selectedUser = id;
                    render();
                });
            });

            backdrop.querySelectorAll('[data-acl-add-dir-id]').forEach(function (b) {
                b.addEventListener('click', function () {
                    syncEditorFromDom();
                    ensureRule(state.tab, b.getAttribute('data-acl-add-dir-id'), b.getAttribute('data-acl-add-dir-name'));
                    render();
                });
            });

            var manualAdd = backdrop.querySelector('[data-acl-manual-add]');
            if (manualAdd) {
                manualAdd.addEventListener('click', function () {
                    syncEditorFromDom();
                    var idEl = backdrop.querySelector('[data-acl-manual-id]');
                    var nmEl = backdrop.querySelector('[data-acl-manual-name]');
                    var idVal = idEl ? String(idEl.value || '').trim() : '';
                    if (!idVal) {
                        setStatus('Informe um ID valido para adicionar.');
                        return;
                    }
                    ensureRule(state.tab, idVal, nmEl ? String(nmEl.value || '').trim() : '');
                    render();
                });
            }

            var dirLoad = backdrop.querySelector('[data-acl-dir-load]');
            var dirSearchEl = backdrop.querySelector('[data-acl-dir-search]');
            if (dirSearchEl) {
                dirSearchEl.addEventListener('input', function () {
                    state.dirSearch = dirSearchEl.value;
                });
            }
            if (dirLoad) {
                dirLoad.addEventListener('click', function () {
                    syncEditorFromDom();
                    loadDirectory(state.dirSearch);
                });
            }

            var removeBtn = backdrop.querySelector('[data-acl-remove-rule]');
            if (removeBtn) {
                removeBtn.addEventListener('click', function () {
                    var ed = backdrop.querySelector('[data-acl-editor]');
                    if (!ed) return;
                    var bucket = ed.getAttribute('data-acl-editor');
                    var id = ed.getAttribute('data-acl-id');
                    var map = bucket === 'groups' ? state.config.groups : state.config.users;
                    delete map[id];
                    if (bucket === 'groups') state.selectedGroup = '';
                    else state.selectedUser = '';
                    render();
                });
            }

            var presetSel = backdrop.querySelector('[data-acl-field="preset"]');
            if (presetSel) {
                presetSel.addEventListener('change', function () {
                    var ed = backdrop.querySelector('[data-acl-editor]');
                    if (!ed) return;
                    var bucket = ed.getAttribute('data-acl-editor');
                    var id = ed.getAttribute('data-acl-id');
                    var map = bucket === 'groups' ? state.config.groups : state.config.users;
                    if (map[id]) {
                        map[id].preset = String(presetSel.value || 'READONLY').toUpperCase();
                        map[id].overrides = {};
                        render();
                    }
                });
            }

            var simRun = backdrop.querySelector('[data-acl-sim-run]');
            if (simRun) {
                simRun.addEventListener('click', function () {
                    var uEl = backdrop.querySelector('[data-acl-sim-user]');
                    var gEl = backdrop.querySelector('[data-acl-sim-groups]');
                    var uid = uEl ? String(uEl.value || '').trim() : '';
                    var grps = parseWildcardList(gEl ? gEl.value : '');
                    if (sendAction) {
                        setStatus('Simulando acesso no servidor...');
                        sendAction('ACL_SIMULATE', { userId: uid, groups: grps, config: state.config }).then(function (res) {
                            state.simResult = (res && res.ok) ? res : simulateUserAccessLocal(state.config, { userId: uid, groups: grps }, appKey);
                            setStatus('Simulacao concluida.');
                            render();
                        }).catch(function () {
                            state.simResult = simulateUserAccessLocal(state.config, { userId: uid, groups: grps }, appKey);
                            setStatus('Simulacao concluida (fallback local).');
                            render();
                        });
                    } else {
                        state.simResult = simulateUserAccessLocal(state.config, { userId: uid, groups: grps }, appKey);
                        render();
                    }
                });
            }

            var saveBtn = backdrop.querySelector('[data-acl-save]');
            if (saveBtn) {
                saveBtn.addEventListener('click', function () {
                    syncEditorFromDom();
                    if (!sendAction) {
                        setStatus('Salvo apenas em memoria (sem transporte backend).');
                        return;
                    }
                    state.busy = true;
                    setStatus('Salvando politica de acesso em disco...');
                    showLoading('Salvando politica de acesso...', 'Persistindo configuracoes e auditoria');
                    sendAction('ACL_SAVE', { config: state.config }).then(function (res) {
                        hideLoading();
                        state.busy = false;
                        if (res && res.ok) {
                            if (res.config) state.config = normalizeConfig(res.config);
                            setStatus('Politica salva com sucesso (backup .bak + auditoria JSONL gravados).');
                            if (typeof o.onSaved === 'function') o.onSaved(state.config);
                            render();
                        } else {
                            setStatus((res && res.error) || 'Falha ao salvar politica de acesso.');
                            render();
                        }
                    }).catch(function (err) {
                        state.busy = false;
                        hideLoading();
                        setStatus('Erro ao salvar: ' + (err && err.message ? err.message : String(err)));
                        render();
                    });
                });
            }
        }

        document.body.appendChild(backdrop);
        render();

        if (sendAction) {
            showLoading('Carregando Controle de Acesso...', 'Lendo politica persistida');
            sendAction('ACL_GET', {}).then(function (res) {
                hideLoading();
                if (res && res.ok && res.config) {
                    state.config = normalizeConfig(res.config);
                    var uKeys = Object.keys(state.config.users);
                    var gKeys = Object.keys(state.config.groups);
                    if (uKeys.length) state.selectedUser = uKeys[0];
                    if (gKeys.length) state.selectedGroup = gKeys[0];
                    setStatus('Politica carregada.');
                    render();
                    loadDirectory('');
                } else {
                    setStatus((res && res.error) || 'Nao foi possivel carregar politica.');
                }
            }).catch(function (err) {
                hideLoading();
                setStatus('Erro ao carregar politica: ' + (err && err.message ? err.message : String(err)));
            });
        }

        return { close: close };
    }

    root.AccessAdmin = {
        PRESETS: PRESETS,
        createDefaultConfig: createDefaultConfig,
        normalizeConfig: normalizeConfig,
        parseWildcardList: parseWildcardList,
        formatWildcardList: formatWildcardList,
        matchWildcard: matchWildcard,
        presetPolicy: presetPolicy,
        deepMerge: deepMerge,
        buildRuleOverrides: buildRuleOverrides,
        simulateUserAccessLocal: simulateUserAccessLocal,
        renderAccessDenied: renderAccessDenied,
        openAccessAdminModal: openAccessAdminModal
    };
})(typeof window !== 'undefined' ? window : globalThis);
