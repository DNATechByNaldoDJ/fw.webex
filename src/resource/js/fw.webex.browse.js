/*
 * FWWebEx :: WebExBrowse Runtime (Fase 17)
 * Compilar no RPO como resource: fw.webex.browse.js
 * Released to Public Domain.
 */
/* FWWebEx.Browse.Runtime.Start */
(function (root) {
    'use strict';

    root.FWWebEx = root.FWWebEx || {};
    if (root.FWWebEx.Browse && root.FWWebEx.Browse.__initialized) {
        return;
    }

    let requestSeq = 0;
    const instances = new Map();

    const LEGEND_COLORS = {
        GREEN: 'bg-success',
        VERDE: 'bg-success',
        RED: 'bg-danger',
        VERMELHO: 'bg-danger',
        YELLOW: 'bg-warning',
        AMARELO: 'bg-warning',
        BLUE: 'bg-primary',
        AZUL: 'bg-primary',
        ORANGE: 'bg-warning',
        LARANJA: 'bg-warning',
        BLACK: 'bg-dark',
        PRETO: 'bg-dark',
        WHITE: 'bg-light border',
        BRANCO: 'bg-light border',
        GRAY: 'bg-secondary',
        CINZA: 'bg-secondary'
    };

    function escapeHtml(text) { if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(text);
        return String(text == null ? '' : text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function getRowActions(browseId) {
        const doc = root.document;
        const hostEl = doc && doc.getElementById ? doc.getElementById(browseId) : null;
        if (!hostEl || !hostEl.getAttribute) {
            return [];
        }
        const raw = hostEl.getAttribute('data-fwwebex-row-actions');
        if (!raw) {
            return [];
        }
        try {
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed.items) ? parsed.items : [];
        } catch (e) {
            return [];
        }
    }

    function mapActionTone(cls) {
        const lower = String(cls || '').toLowerCase();
        if (lower.indexOf('danger') >= 0) return 'text-danger';
        if (lower.indexOf('success') >= 0) return 'text-success';
        if (lower.indexOf('warning') >= 0) return 'text-warning';
        if (lower.indexOf('info') >= 0) return 'text-info';
        if (lower.indexOf('primary') >= 0) return 'text-primary';
        return '';
    }

    function isValidCalendarYMD(yr, mo, dy) {
        if (!Number.isInteger(yr) || !Number.isInteger(mo) || !Number.isInteger(dy)) return false;
        if (yr < 1900 || yr > 2999 || mo < 1 || mo > 12 || dy < 1 || dy > 31) return false;
        const dt = new Date(Date.UTC(yr, mo - 1, dy));
        return dt.getUTCFullYear() === yr && (dt.getUTCMonth() + 1) === mo && dt.getUTCDate() === dy;
    }

    function normalizeDateToIso(rawVal) {
        const s = String(rawVal == null ? '' : rawVal).trim();
        if (!s) return '';
        let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (m) {
            const yr = Number(m[1]), mo = Number(m[2]), dy = Number(m[3]);
            return isValidCalendarYMD(yr, mo, dy) ? (m[1] + '-' + m[2] + '-' + m[3]) : null;
        }
        m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        if (m) {
            const dy = Number(m[1]), mo = Number(m[2]), yr = Number(m[3]);
            return isValidCalendarYMD(yr, mo, dy) ? (m[3] + '-' + m[2] + '-' + m[1]) : null;
        }
        m = s.match(/^(\d{2})\/(\d{2})\/(\d{2})$/);
        if (m) {
            const dy = Number(m[1]), mo = Number(m[2]);
            const yy = Number(m[3]);
            const yr = yy <= 49 ? (2000 + yy) : (1900 + yy);
            return isValidCalendarYMD(yr, mo, dy) ? (String(yr) + '-' + m[2] + '-' + m[1]) : null;
        }
        m = s.match(/^(\d{8})$/);
        if (m) {
            // Tenta YYYYMMDD (padrao AdvPL DtoS) se ano parecer valido (1900..2999), senao DDMMYYYY
            const y1 = Number(s.slice(0, 4)), m1 = Number(s.slice(4, 6)), d1 = Number(s.slice(6, 8));
            if (isValidCalendarYMD(y1, m1, d1)) {
                return s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8);
            }
            const d2 = Number(s.slice(0, 2)), m2 = Number(s.slice(2, 4)), y2 = Number(s.slice(4, 8));
            if (isValidCalendarYMD(y2, m2, d2)) {
                return s.slice(4, 8) + '-' + s.slice(2, 4) + '-' + s.slice(0, 2);
            }
            return null;
        }
        m = s.match(/^(\d{6})$/);
        if (m) {
            const d2 = Number(s.slice(0, 2)), m2 = Number(s.slice(2, 4)), yy = Number(s.slice(4, 6));
            const yr = yy <= 49 ? (2000 + yy) : (1900 + yy);
            return isValidCalendarYMD(yr, m2, d2) ? (String(yr) + '-' + s.slice(2, 4) + '-' + s.slice(0, 2)) : null;
        }
        return null;
    }

    function isoToBrDate(isoVal) {
        const s = String(isoVal == null ? '' : isoVal).trim();
        const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        return m ? (m[3] + '/' + m[2] + '/' + m[1]) : s;
    }

    function maskBrDateInput(rawVal) {
        const raw = String(rawVal == null ? '' : rawVal);
        // Se colou formato ISO YYYY-MM-DD, converte direto para DD/MM/YYYY
        const isoMatch = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (isoMatch) {
            return isoMatch[3] + '/' + isoMatch[2] + '/' + isoMatch[1];
        }
        const digits = raw.replace(/\D/g, '').slice(0, 8);
        if (digits.length <= 2) {
            return (digits.length === 2 && raw.endsWith('/')) ? (digits + '/') : digits;
        }
        if (digits.length <= 4) {
            const base = digits.slice(0, 2) + '/' + digits.slice(2);
            return (digits.length === 4 && raw.endsWith('/')) ? (base + '/') : base;
        }
        return digits.slice(0, 2) + '/' + digits.slice(2, 4) + '/' + digits.slice(4, 8);
    }

    function renderEditableCell(browseId, rowKey, fieldName, colType, picture, lookupCode, val, maxLen) {
        const keyStr = String(rowKey == null ? '' : rowKey);
        const safeKey = escapeHtml(keyStr);
        const safeField = escapeHtml(String(fieldName || ''));
        const safeType = escapeHtml(String(colType || 'C').toUpperCase());
        const safePic = escapeHtml(String(picture || ''));
        const safeLkp = escapeHtml(String(lookupCode || ''));
        const inputId = escapeHtml(String(browseId || 'brw') + '_cell_' + keyStr.replace(/[^a-zA-Z0-9_]/g, '_') + '_' + String(fieldName || '').toLowerCase());
        let strVal = val == null ? '' : String(val).trim();
        let origVal = strVal;
        let isoDateVal = '';
        const inputType = 'text';
        let extraCls = '';
        if (safeType === 'D') {
            const norm = normalizeDateToIso(strVal);
            isoDateVal = norm || '';
            origVal = isoDateVal;
            strVal = isoDateVal ? isoToBrDate(isoDateVal) : '';
            extraCls = ' fwwebex-grid-date-input';
        } else if (safeType === 'N') {
            extraCls = ' text-end';
        }
        const hostEl = root.document && root.document.getElementById ? root.document.getElementById(browseId) : null;
        const formHost = hostEl && hostEl.closest ? hostEl.closest('.fwwebex-formview') : null;
        const isLocked = (hostEl && hostEl.getAttribute && hostEl.getAttribute('data-fwwebex-browse-readonly') === 'true') ||
            (formHost && (Number(formHost.__fwwebexFvOp) === 1 || Number(formHost.__fwwebexFvOp) === 5));
        const roAttr = isLocked ? ' readonly="readonly" disabled="disabled"' : '';
        const disAttr = isLocked ? ' disabled="disabled"' : '';
        const lkpAttr = safeLkp ? (' data-fwwebex-lookup="' + safeLkp + '"') : '';
        const maxLenNum = Number(maxLen) > 0 ? Math.floor(Number(maxLen)) : 0;
        const maxLenAttr = (maxLenNum > 0 && safeType !== 'D') ? (' maxlength="' + maxLenNum + '"') : '';
        const dateAttrs = safeType === 'D' ? ' inputmode="numeric" placeholder="dd/mm/aaaa"' : '';
        const inputHtml = '<input id="' + inputId + '" type="' + inputType + '"' + dateAttrs + ' autocomplete="off" spellcheck="false" data-lpignore="true" data-form-type="other" class="form-control form-control-sm fwwebex-grid-input' + extraCls + '" value="' + escapeHtml(strVal) + '" data-orig-value="' + escapeHtml(origVal) + '" data-fwwebex-grid-edit="true" data-browse="' + escapeHtml(String(browseId || '')) + '" data-key="' + safeKey + '" data-field="' + safeField + '" data-type="' + safeType + '" data-picture="' + safePic + '"' + lkpAttr + maxLenAttr + roAttr + ' />';
        if (safeType === 'D') {
            return '<div class="input-group input-group-sm fwwebex-grid-date-grp">' + inputHtml +
                '<button type="button" class="btn btn-outline-secondary btn-sm px-1 fwwebex-grid-date-btn" data-fwwebex-date-btn="true" data-fwwebex-date-target="' + inputId + '" tabindex="-1" title="Selecionar data no calend&aacute;rio"' + disAttr + '>' +
                '<svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3.5 0a.5.5 0 0 1 .5.5V1h8V.5a.5.5 0 0 1 1 0V1h1a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2h1V.5a.5.5 0 0 1 .5-.5zM1 4v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V4H1z"/></svg></button>' +
                '<input type="date" class="fwwebex-grid-date-picker-proxy" data-fwwebex-date-proxy="' + inputId + '" tabindex="-1" aria-hidden="true" value="' + escapeHtml(isoDateVal) + '"' + disAttr + ' /></div>';
        }
        if (safeLkp) {
            return '<div class="input-group input-group-sm fwwebex-grid-lkp-grp">' + inputHtml +
                '<button type="button" class="btn btn-outline-secondary btn-sm px-1" data-fwwebex-lookup-btn="' + safeLkp + '" data-fwwebex-lookup-target="' + inputId + '" title="Consulta Padr&atilde;o (F3)"' + disAttr + '>' +
                '<svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85zm-5.242.656a5 5 0 1 1 0-10 5 5 0 0 1 0 10z"/></svg></button></div>';
        }
        return inputHtml;
    }

    function renderRowActions(browseId, key) {
        const items = getRowActions(browseId);
        if (!items.length) {
            return '';
        }
        const safeId = escapeHtml(browseId);
        const safeKey = escapeHtml(key);
        if (items.length === 1) {
            const item = items[0];
            const cls = escapeHtml(item.cls || 'btn btn-sm btn-outline-primary');
            const actId = escapeHtml(item.id || '');
            const label = escapeHtml(item.label || '');
            return '<button type="button" class="' + cls + '" data-fwwebex-browse-row-action="' + actId + '" data-fwwebex-browse-id="' + safeId + '" data-key="' + safeKey + '">' + label + '</button>';
        }
        const menuItems = items.map(function (item) {
            const actId = escapeHtml(item.id || '');
            const label = escapeHtml(item.label || '');
            const tone = mapActionTone(item.cls);
            return '<li><button type="button" class="dropdown-item py-1 px-3 small fw-medium ' + tone + '" data-fwwebex-browse-row-action="' + actId + '" data-fwwebex-browse-id="' + safeId + '" data-key="' + safeKey + '">' + label + '</button></li>';
        }).join('');
        return '<div class="dropdown d-inline-block fwwebex-row-actions-dd">' +
            '<button type="button" class="btn btn-sm btn-outline-secondary dropdown-toggle fwwebex-row-actions-btn" data-bs-toggle="dropdown" data-bs-auto-close="true" aria-expanded="false">A&ccedil;&otilde;es</button>' +
            '<ul class="dropdown-menu dropdown-menu-end shadow-sm fwwebex-row-actions-menu">' + menuItems + '</ul>' +
            '</div>';
    }

    function renderMark(browseId, key, checked) {
        const safeId = escapeHtml(browseId);
        const safeKey = escapeHtml(key);
        return '<input type="checkbox" class="form-check-input" data-fwwebex-browse-mark="' + safeId + '" data-key="' + safeKey + '"' + (checked ? ' checked' : '') + '/>';
    }

    function ensureToastEngine() {
        root.FWWebEx = root.FWWebEx || {};
        if (root.FWWebEx.Toast && typeof root.FWWebEx.Toast.show === 'function') {
            return root.FWWebEx.Toast;
        }
        const cfg = { position: 'top-center', duration: 5000, enabled: true };
        const posStyles = {
            'top-center':    'top:14px;left:50%;transform:translateX(-50%);align-items:center;',
            'top-right':     'top:14px;right:16px;align-items:flex-end;',
            'top-left':      'top:14px;left:16px;align-items:flex-start;',
            'bottom-center': 'bottom:16px;left:50%;transform:translateX(-50%);align-items:center;',
            'bottom-right':  'bottom:16px;right:16px;align-items:flex-end;',
            'bottom-left':   'bottom:16px;left:16px;align-items:flex-start;',
            'center':        'top:50%;left:50%;transform:translate(-50%,-50%);align-items:center;'
        };
        const palettes = {
            info:    { accent: '#2563eb', bg: '#0f1f3d', border: '#1d4ed8', text: '#eff6ff', icon: 'i' },
            success: { accent: '#059669', bg: '#0b2e22', border: '#10b981', text: '#ecfdf5', icon: '&#10003;' },
            warning: { accent: '#d97706', bg: '#332208', border: '#f59e0b', text: '#fffbeb', icon: '!' },
            danger:  { accent: '#dc2626', bg: '#3b0f14', border: '#ef4444', text: '#fef2f2', icon: '&#10005;' }
        };
        function getContainer(doc, position) {
            const pos = posStyles[position] ? position : 'top-center';
            const id = 'fwwebex-toast-container-' + pos;
            let el = doc.getElementById ? doc.getElementById(id) : null;
            if (!el && doc.createElement && doc.body) {
                el = doc.createElement('div');
                el.id = id;
                el.setAttribute('data-fwwebex-toast-container', pos);
                el.setAttribute('style', 'position:fixed;z-index:2050;display:flex;flex-direction:column;gap:8px;max-width:min(560px,92vw);pointer-events:none;' + posStyles[pos]);
                doc.body.appendChild(el);
            }
            return el;
        }
        function show(message, opts) {
            const doc = root.document;
            if (!doc || !doc.createElement || !doc.body || !message) return null;
            const o = opts || {};
            if (o.enabled === false || (o.enabled !== true && cfg.enabled === false)) return null;
            const type = palettes[o.type] ? o.type : 'info';
            const pal = palettes[type];
            const pos = posStyles[o.position] ? o.position : cfg.position;
            const duration = Number(o.duration != null ? o.duration : cfg.duration);
            const container = getContainer(doc, pos);
            if (!container) return null;

            const safeMsg = String(message).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            const toast = doc.createElement('div');
            toast.setAttribute('role', 'status');
            toast.setAttribute('data-fwwebex-toast-item', type);
            toast.setAttribute('style', 'pointer-events:auto;position:relative;display:flex;align-items:stretch;min-width:280px;max-width:560px;background:' + pal.bg + ';color:' + pal.text + ';border:1px solid ' + pal.border + ';border-radius:6px;box-shadow:0 12px 30px rgba(0,0,0,0.45);overflow:hidden;font-size:0.86rem;line-height:1.38;');
            toast.innerHTML = '<div style="width:36px;flex:0 0 36px;background:' + pal.accent + ';color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:0.95rem;">' + pal.icon + '</div>'
                + '<div style="padding:10px 12px;flex:1 1 auto;word-break:break-word;">' + safeMsg + '</div>'
                + '<button type="button" data-fwwebex-toast-close="true" aria-label="Fechar" style="background:transparent;border:0;color:' + pal.text + ';opacity:0.82;padding:6px 12px;font-size:1.05rem;line-height:1;cursor:pointer;flex:0 0 auto;">&times;</button>'
                + (duration > 0 ? '<div data-fwwebex-toast-bar="true" style="position:absolute;left:0;bottom:0;height:3px;width:100%;background:' + pal.border + ';opacity:0.9;transition:width ' + duration + 'ms linear;"></div>' : '');

            let timerId = null;
            const dismiss = function () {
                if (timerId) { clearTimeout(timerId); timerId = null; }
                if (toast.parentNode) toast.parentNode.removeChild(toast);
            };
            const closeBtn = toast.querySelector ? toast.querySelector('[data-fwwebex-toast-close="true"]') : null;
            if (closeBtn && typeof closeBtn.addEventListener === 'function') {
                closeBtn.addEventListener('click', dismiss);
            }
            container.appendChild(toast);
            if (duration > 0) {
                const bar = toast.querySelector ? toast.querySelector('[data-fwwebex-toast-bar="true"]') : null;
                if (bar) {
                    setTimeout(function () { if (bar.style) bar.style.width = '0%'; }, 25);
                }
                timerId = setTimeout(dismiss, duration);
                if (typeof toast.addEventListener === 'function') {
                    toast.addEventListener('mouseenter', function () {
                        if (timerId) { clearTimeout(timerId); timerId = null; }
                    });
                    toast.addEventListener('mouseleave', function () {
                        if (!timerId && toast.parentNode) { timerId = setTimeout(dismiss, Math.max(1500, Math.round(duration / 2))); }
                    });
                }
            }
            return { el: toast, dismiss: dismiss };
        }
        function configure(nextCfg) {
            if (!nextCfg || typeof nextCfg !== 'object') return cfg;
            if (nextCfg.position && posStyles[nextCfg.position]) cfg.position = nextCfg.position;
            if (nextCfg.duration != null && Number(nextCfg.duration) >= 0) cfg.duration = Number(nextCfg.duration);
            if (typeof nextCfg.enabled === 'boolean') cfg.enabled = nextCfg.enabled;
            return cfg;
        }
        root.FWWebEx.Toast = { show: show, configure: configure };
        return root.FWWebEx.Toast;
    }

    function showFeedback(browseId, message, type) {
        if (!message) {
            return false;
        }
        const doc = root.document;
        const bsType = (type === 'warning' || type === 'danger' || type === 'success' || type === 'info') ? type : 'info';
        const hostEl = doc && doc.getElementById ? doc.getElementById(browseId) : null;
        const mode = (hostEl && hostEl.getAttribute ? (hostEl.getAttribute('data-fwwebex-browse-feedback-mode') || 'FOOTER') : 'FOOTER').toUpperCase();

        if (mode === 'NONE') {
            return false;
        }
        if (mode === 'POPUP' && typeof root.FWWebExAlert === 'function') {
            const titleMap = { warning: 'Aviso', danger: 'Erro', success: 'Sucesso', info: 'Informacao' };
            root.FWWebExAlert(message, titleMap[bsType] || 'Aviso', bsType, { dismissible: true });
            return true;
        }
        const toastEnabledAttr = hostEl && hostEl.getAttribute ? hostEl.getAttribute('data-fwwebex-toast-enabled') : null;
        const toastPos = (hostEl && hostEl.getAttribute && hostEl.getAttribute('data-fwwebex-toast-pos')) || 'top-center';
        const toastDurAttr = hostEl && hostEl.getAttribute ? hostEl.getAttribute('data-fwwebex-toast-duration') : null;
        const toastDur = (toastDurAttr !== null && toastDurAttr !== '') ? Number(toastDurAttr) : 5000;
        if (mode === 'TOAST' || toastEnabledAttr !== 'false') {
            const toastApi = ensureToastEngine();
            toastApi.show(message, { type: bsType, position: toastPos, duration: toastDur });
            if (mode === 'TOAST') {
                return true;
            }
        }
        const slot = doc && doc.querySelector ? doc.querySelector('[data-fwwebex-browse-feedback="' + browseId + '"]') : null;
        if (slot) {
            slot.className = 'alert alert-' + bsType + ' py-2 px-3 small my-2';
            slot.textContent = message;
            return true;
        }
        return false;
    }

    function toggleMark(browseId, payload, onStatus, table) {
        return sendEvent('FWWEBEX_BROWSE_MARK', 'FWWEBEX_BROWSE_MARK_RESULT', Object.assign({ browseId: browseId }, payload))
            .then(function (res) {
                if (typeof onStatus === 'function' && res) {
                    if (res.message) {
                        onStatus(res.message);
                    } else if (typeof res.markedCount === 'number') {
                        onStatus(res.markedCount + ' registro(s) marcado(s).');
                    }
                }
                if (res && res.message) {
                    showFeedback(browseId, res.message, res.feedbackType || (res.rejectedCount > 0 ? 'warning' : 'info'));
                }
                if (res && res.refresh && table && table.ajax && typeof table.ajax.reload === 'function') {
                    table.ajax.reload(null, false);
                }
                return res;
            })
            .catch(function (err) {
                if (typeof onStatus === 'function') {
                    onStatus(err.message);
                }
                throw err;
            });
    }

    function openModal(modalId, modalTitle) {
        if (!modalId || !root.document || !root.document.getElementById) {
            return false;
        }
        const modalEl = root.document.getElementById(modalId);
        if (!modalEl) {
            return false;
        }
        if (typeof modalTitle === 'string' && modalTitle.length > 0 && root.document.querySelector) {
            const titleEl = root.document.querySelector('[data-fwwebex-modal-title="' + modalId + '"]');
            if (titleEl) {
                titleEl.textContent = modalTitle;
            }
        }
        if (root.bootstrap && root.bootstrap.Modal && typeof root.bootstrap.Modal.getOrCreateInstance === 'function') {
            root.bootstrap.Modal.getOrCreateInstance(modalEl).show();
            return true;
        }
        modalEl.classList.add('show');
        modalEl.style.display = 'block';
        return true;
    }

    function reloadTargets(targetIds) {
        if (!Array.isArray(targetIds)) {
            return 0;
        }
        let reloaded = 0;
        targetIds.forEach(function (targetId) {
            const inst = instances.get(targetId);
            if (inst && inst.table && inst.table.ajax && typeof inst.table.ajax.reload === 'function') {
                inst.table.ajax.reload();
                reloaded += 1;
            }
        });
        return reloaded;
    }

    function renderLegend(legend) {
        if (!legend || typeof legend !== 'object') {
            return '';
        }
        const rawColor = String(legend.color || '').trim();
        const title = escapeHtml(legend.title || '');
        if (/^(#|rgb\(|rgba\(|var\()/i.test(rawColor)) {
            return '<span class="d-inline-block rounded-circle" title="' + title + '" style="width:12px;height:12px;background-color:' + escapeHtml(rawColor) + ';"></span>';
        }
        const colorKey = rawColor.toUpperCase();
        const badgeClass = LEGEND_COLORS[colorKey] || 'bg-secondary';
        return '<span class="d-inline-block rounded-circle ' + badgeClass + '" title="' + title + '" style="width:12px;height:12px;"></span>';
    }

    function getBridge() {
        const bridge = root.FWWebEx && root.FWWebEx.TWebChannel;
        if (!bridge || typeof bridge.send !== 'function' || typeof bridge.onAdvplToJs !== 'function') {
            throw new Error('FWWebEx.TWebChannel nao esta disponivel.');
        }
        return bridge;
    }

    function sendEvent(sendType, replyType, payload, timeoutMs) {
        const timeout = typeof timeoutMs === 'number' && timeoutMs > 0 ? timeoutMs : 30000;
        const bridge = getBridge();
        const id = Date.now().toString(36) + '-' + (++requestSeq);
        const body = Object.assign({}, payload, { id: id });

        return new Promise(function (resolve, reject) {
            let settled = false;
            let timer = null;
            let unsubscribe = function () {};

            const finish = function (err, data) {
                if (settled) {
                    return;
                }
                settled = true;
                clearTimeout(timer);
                unsubscribe();
                if (err) {
                    reject(err);
                } else {
                    resolve(data);
                }
            };

            unsubscribe = bridge.onAdvplToJs(function (type, content) {
                if (type !== replyType) {
                    return false;
                }
                let parsed;
                try {
                    parsed = typeof content === 'string' ? JSON.parse(content) : content;
                } catch (e) {
                    return true;
                }
                if (!parsed || parsed.id !== id) {
                    return false;
                }
                if (parsed.ok === false) {
                    finish(new Error(parsed.error || 'Falha retornada pelo Protheus.'));
                } else {
                    finish(null, parsed);
                }
                return true;
            });

            timer = setTimeout(function () {
                finish(new Error('Tempo esgotado aguardando resposta do Protheus (' + sendType + ').'));
            }, timeout);

            Promise.resolve().then(function () {
                if (!settled) {
                    return bridge.send(sendType, JSON.stringify(body));
                }
            }).catch(function (err) {
                finish(err);
            });
        });
    }

    function createAjaxAdapter(browseId, onStatus) {
        return function (dtParams, callback) {
            const firstOrder = Array.isArray(dtParams.order) && dtParams.order.length > 0
                ? dtParams.order[0]
                : null;
            const req = {
                browseId: browseId,
                draw: dtParams.draw || 1,
                start: dtParams.start || 0,
                length: dtParams.length || 10,
                search: dtParams.search && typeof dtParams.search.value === 'string' ? dtParams.search.value : '',
                order: firstOrder ? { column: firstOrder.column, dir: firstOrder.dir } : null
            };
            sendEvent('FWWEBEX_BROWSE_PAGE', 'FWWEBEX_BROWSE_PAGE_RESULT', req)
                .then(function (res) {
                    if (typeof onStatus === 'function') {
                        onStatus('');
                    }
                    callback({
                        draw: res.draw || req.draw,
                        recordsTotal: res.recordsTotal || 0,
                        recordsFiltered: res.recordsFiltered || 0,
                        data: Array.isArray(res.data) ? res.data : []
                    });
                })
                .catch(function (err) {
                    if (typeof onStatus === 'function') {
                        onStatus(err && err.message ? err.message : 'Erro ao carregar dados.');
                    }
                    callback({
                        draw: req.draw,
                        recordsTotal: 0,
                        recordsFiltered: 0,
                        data: []
                    });
                });
        };
    }

    function applyFilterState(browseId, payload, table, badgeEl, onStatus) {
        return sendEvent('FWWEBEX_BROWSE_FILTER', 'FWWEBEX_BROWSE_FILTER_RESULT', Object.assign({ browseId: browseId }, payload))
            .then(function (res) {
                if (badgeEl) {
                    if (res && res.active) {
                        badgeEl.textContent = 'Filtros ativos: ' + (res.summary || '');
                        badgeEl.classList.remove('d-none');
                    } else {
                        badgeEl.textContent = '';
                        badgeEl.classList.add('d-none');
                    }
                }
                if (table && table.ajax && typeof table.ajax.reload === 'function') {
                    table.ajax.reload();
                }
                return res;
            })
            .catch(function (err) {
                if (typeof onStatus === 'function') {
                    onStatus(err.message);
                }
                throw err;
            });
    }

    function applySeekState(browseId, payload, table, onStatus) {
        return sendEvent('FWWEBEX_BROWSE_SEEK', 'FWWEBEX_BROWSE_SEEK_RESULT', Object.assign({ browseId: browseId }, payload))
            .then(function (res) {
                if (table && table.ajax && typeof table.ajax.reload === 'function') {
                    table.ajax.reload();
                }
                return res;
            })
            .catch(function (err) {
                if (typeof onStatus === 'function') {
                    onStatus(err.message);
                }
                throw err;
            });
    }

    function bindEvents(browseId, table, tableEl, statusEl) {
        const state = { browseId: browseId, table: table, selectedKey: null, selectedColIndex: -1 };
        instances.set(browseId, state);

        const doc = root.document;
        const detailsEl = doc && doc.querySelector ? doc.querySelector('[data-fwwebex-browse-details="' + browseId + '"]') : null;
        const badgeEl = doc && doc.querySelector ? doc.querySelector('[data-fwwebex-browse-filter-badge="' + browseId + '"]') : null;

        const setStatus = function (msg) {
            if (statusEl) {
                statusEl.textContent = msg || '';
            }
        };

        const tbody = tableEl && tableEl.querySelector ? tableEl.querySelector('tbody') : null;

        const focusCell = function (td, opts) {
            if (!tbody || !td) return false;
            const o = opts || {};
            if (tbody.querySelectorAll) {
                tbody.querySelectorAll('td.fwwebex-cell-selected').forEach(function (el) {
                    el.classList.remove('fwwebex-cell-selected');
                    if (el.removeAttribute) el.removeAttribute('tabindex');
                });
            }
            if (td.classList) td.classList.add('fwwebex-cell-selected');
            if (td.setAttribute) td.setAttribute('tabindex', '0');
            const tr = td.parentElement || (td.closest ? td.closest('tr') : null);
            if (tr && tr.children) {
                const colIdx = Array.prototype.indexOf.call(tr.children, td);
                if (colIdx >= 0) state.selectedColIndex = colIdx;
            }
            if (o.focus !== false && typeof td.focus === 'function') {
                try { td.focus({ preventScroll: true }); } catch (_e) { td.focus(); }
            }
            if (o.scroll !== false && typeof td.scrollIntoView === 'function') {
                try { td.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (_e2) { td.scrollIntoView(false); }
            }
            return true;
        };
        state.focusCell = focusCell;

        const selectRow = function (tr, triggerServer) {
            if (!tbody || !tr) return false;
            const rowData = table && typeof table.row === 'function' ? table.row(tr).data() : null;
            if (!rowData) return false;
            if (tbody.querySelectorAll) {
                tbody.querySelectorAll('tr.fwwebex-row-selected, tr.table-active').forEach(function (el) {
                    el.classList.remove('fwwebex-row-selected');
                    el.classList.remove('table-active');
                    if (el.removeAttribute) el.removeAttribute('aria-selected');
                });
            }
            if (tr.classList) tr.classList.add('fwwebex-row-selected');
            if (tr.setAttribute) tr.setAttribute('aria-selected', 'true');
            const changed = String(state.selectedKey) !== String(rowData.__key);
            state.selectedKey = rowData.__key;
            if (triggerServer !== false && changed) {
                sendEvent('FWWEBEX_BROWSE_SELECT', 'FWWEBEX_BROWSE_SELECT_RESULT', {
                    browseId: browseId,
                    key: state.selectedKey
                }).then(function (res) {
                    if (res && typeof res.details === 'string') {
                        setStatus(res.details);
                    }
                    if (detailsEl && res && typeof res.detailsHtml === 'string') {
                        detailsEl.innerHTML = res.detailsHtml;
                    }
                    if (res && Array.isArray(res.reloadTargets)) {
                        reloadTargets(res.reloadTargets);
                    }
                }).catch(function (err) {
                    setStatus(err.message);
                });
            }
            return true;
        };

        const isSegmentedDateInput = function (el) {
            const t = String((el && el.type) || '').toLowerCase();
            return t === 'date' || t === 'time' || t === 'datetime-local' || t === 'month' || t === 'week';
        };
        const isValidDateInputValue = function (rawVal) {
            const s = String(rawVal == null ? '' : rawVal).trim();
            if (!s) return true;
            const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
            if (!m) return false;
            const yr = Number(m[1]);
            const mo = Number(m[2]);
            const dy = Number(m[3]);
            return yr >= 1900 && yr <= 2999 && mo >= 1 && mo <= 12 && dy >= 1 && dy <= 31;
        };
        const getScrollHost = function () {
            if (!tableEl || !tableEl.closest) return null;
            return tableEl.closest('.dataTables_scrollBody') || tableEl.closest('.table-responsive');
        };
        const captureFocusSnapshot = function () {
            const scrollHost = getScrollHost();
            const activeEl = doc && doc.activeElement;
            const activeInTbody = !!(activeEl && activeEl.closest && activeEl.closest('tbody') === tbody);
            const activeEdit = activeInTbody && activeEl.closest ? activeEl.closest('[data-fwwebex-grid-edit="true"]') : null;
            return {
                scrollLeft: scrollHost && typeof scrollHost.scrollLeft === 'number' ? scrollHost.scrollLeft : 0,
                scrollTop: scrollHost && typeof scrollHost.scrollTop === 'number' ? scrollHost.scrollTop : 0,
                activeKey: activeEdit && activeEdit.getAttribute ? activeEdit.getAttribute('data-key') : null,
                activeField: activeEdit && activeEdit.getAttribute ? activeEdit.getAttribute('data-field') : null,
                selectedKey: state.selectedKey,
                selectedColIndex: state.selectedColIndex
            };
        };
        const restoreFocusSnapshot = function (snap) {
            if (!snap) return;
            const scrollHost = getScrollHost();
            if (scrollHost) {
                if (typeof snap.scrollLeft === 'number') scrollHost.scrollLeft = snap.scrollLeft;
                if (typeof snap.scrollTop === 'number') scrollHost.scrollTop = snap.scrollTop;
            }
            if (snap.activeKey != null && snap.activeField && tbody && tbody.querySelectorAll) {
                const candidates = tbody.querySelectorAll('[data-fwwebex-grid-edit="true"]');
                for (let i = 0; i < candidates.length; i += 1) {
                    const c = candidates[i];
                    if (String(c.getAttribute('data-key')) === String(snap.activeKey) &&
                        String(c.getAttribute('data-field')) === String(snap.activeField)) {
                        const td = c.closest ? c.closest('td') : null;
                        if (td) focusCell(td, { focus: false, scroll: false });
                        const activeNow = doc && doc.activeElement;
                        const stillInTbody = !!(activeNow && activeNow.closest && activeNow.closest('tbody') === tbody);
                        if (!stillInTbody && !c.disabled && typeof c.focus === 'function') {
                            try { c.focus({ preventScroll: true }); } catch (_fe) { c.focus(); }
                        }
                        break;
                    }
                }
            }
        };

        if (tbody) {
            tbody.addEventListener('keydown', function (ev) {
                const cellInp = ev.target && ev.target.closest ? ev.target.closest('[data-fwwebex-grid-edit="true"]') : null;
                if (cellInp) {
                    const isReadOnlyInp = !!(cellInp.readOnly || cellInp.disabled || (cellInp.hasAttribute && (cellInp.hasAttribute('readonly') || cellInp.hasAttribute('disabled'))));
                    if (ev.key === 'Escape') {
                        const parentTd = cellInp.closest ? cellInp.closest('td') : null;
                        if (parentTd) {
                            if (ev.preventDefault) ev.preventDefault();
                            focusCell(parentTd, { focus: true, scroll: false });
                        }
                        return;
                    }
                    if (ev.key === 'F3' || ev.keyCode === 114) {
                        const grp = cellInp.closest ? cellInp.closest('.fwwebex-grid-lkp-grp') : null;
                        const lkpBtn = grp && grp.querySelector ? grp.querySelector('[data-fwwebex-lookup-btn]') : null;
                        if (lkpBtn && !lkpBtn.disabled) {
                            if (ev.preventDefault) ev.preventDefault();
                            if (ev.stopPropagation) ev.stopPropagation();
                            if (typeof lkpBtn.click === 'function') lkpBtn.click();
                        }
                        return;
                    }
                    const inpType = String(cellInp.type || '').toLowerCase();
                    const isNativeSegmented = (inpType === 'date' || inpType === 'time' || inpType === 'datetime-local' || inpType === 'month' || inpType === 'week' || inpType === 'number');
                    if (ev.key === 'Enter' && !isReadOnlyInp) {
                        const isDateText = String(cellInp.getAttribute && cellInp.getAttribute('data-type') || '').toUpperCase() === 'D';
                        if ((isNativeSegmented || isDateText) && cellInp.__fwwebexDirty) {
                            commitGridCellEdit(cellInp);
                        }
                        const allCells = tbody.querySelectorAll ? Array.prototype.slice.call(tbody.querySelectorAll('[data-fwwebex-grid-edit="true"]')).filter(function (el) {
                            return !el.disabled && !el.readOnly;
                        }) : [];
                        const idx = allCells.indexOf(cellInp);
                        const nextIdx = ev.shiftKey ? (idx - 1) : (idx + 1);
                        if (idx >= 0 && nextIdx >= 0 && nextIdx < allCells.length) {
                            if (ev.preventDefault) ev.preventDefault();
                            if (typeof allCells[nextIdx].focus === 'function') allCells[nextIdx].focus();
                            const nextType = String(allCells[nextIdx].type || '').toLowerCase();
                            if (nextType === 'text' && typeof allCells[nextIdx].select === 'function') allCells[nextIdx].select();
                        }
                        return;
                    }
                    // Em modo visual (readonly/disabled), setas e Home/End navegam direto entre celulas
                    // Em inputs nativos segmentados editaveis (date/time/number), preserva 100% das setas nativas (Esc volta para a celula)
                    const isNavKey = (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft' || ev.key === 'ArrowDown' || ev.key === 'ArrowUp' || ev.key === 'Home' || ev.key === 'End');
                    if (!isNavKey) {
                        return;
                    }
                    if (!isReadOnlyInp) {
                        if (isNativeSegmented || ev.key === 'Home' || ev.key === 'End') {
                            return;
                        }
                        if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
                            const valLen = String(cellInp.value || '').length;
                            const sStart = typeof cellInp.selectionStart === 'number' ? cellInp.selectionStart : -1;
                            const sEnd = typeof cellInp.selectionEnd === 'number' ? cellInp.selectionEnd : -1;
                            const allSel = (sStart === 0 && sEnd === valLen);
                            if (ev.key === 'ArrowLeft' && !(sStart === 0 && (sEnd === 0 || allSel))) {
                                return;
                            }
                            if (ev.key === 'ArrowRight' && !((sStart === valLen && sEnd === valLen) || allSel)) {
                                return;
                            }
                        }
                    }
                } else if (ev.target && ev.target.closest && ev.target.closest('input, select, textarea, .dropdown-menu')) {
                    // Ignora inputs/selects/textareas/menus abertos fora de celulas editaveis
                    return;
                }

                const curTd = (ev.target && ev.target.closest ? ev.target.closest('td') : null)
                    || (tbody.querySelector ? tbody.querySelector('td.fwwebex-cell-selected') : null);
                if (!curTd) return;
                const curTr = curTd.parentElement || (curTd.closest ? curTd.closest('tr') : null);
                if (!curTr) return;

                const rows = tbody.querySelectorAll ? Array.prototype.slice.call(tbody.querySelectorAll('tr')).filter(function (r) {
                    return r.children && r.children.length > 0;
                }) : [];
                const rowIdx = rows.indexOf(curTr);
                const cells = Array.prototype.slice.call(curTr.children || []).filter(function (c) {
                    return !c.tagName || c.tagName.toUpperCase() === 'TD';
                });
                const colIdx = cells.indexOf(curTd);
                if (rowIdx < 0 || colIdx < 0) return;

                if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'c' || ev.key === 'C')) {
                    const selText = (root.getSelection && root.getSelection()) ? String(root.getSelection()).trim() : '';
                    if (!selText) {
                        const valText = String(curTd.textContent || '').trim();
                        if (valText && root.navigator && root.navigator.clipboard && typeof root.navigator.clipboard.writeText === 'function') {
                            try { root.navigator.clipboard.writeText(valText); } catch (_cp) {}
                            setStatus('Celula copiada: ' + (valText.length > 48 ? (valText.slice(0, 48) + '...') : valText));
                        }
                    }
                    return;
                }

                if (ev.key === 'Enter') {
                    const editTarget = curTd.querySelector ? curTd.querySelector('[data-fwwebex-grid-edit="true"]:not([disabled]):not([readonly]), button:not([disabled]), input[type="checkbox"]:not([disabled])') : null;
                    if (editTarget) {
                        if (ev.preventDefault) ev.preventDefault();
                        if (typeof editTarget.focus === 'function') editTarget.focus();
                        const etType = String(editTarget.type || '').toLowerCase();
                        if (etType === 'text' && typeof editTarget.select === 'function') editTarget.select();
                    }
                    return;
                }

                let targetRow = rowIdx;
                let targetCol = colIdx;
                if (ev.key === 'ArrowRight') {
                    targetCol = Math.min(cells.length - 1, colIdx + 1);
                } else if (ev.key === 'ArrowLeft') {
                    targetCol = Math.max(0, colIdx - 1);
                } else if (ev.key === 'ArrowDown') {
                    targetRow = Math.min(rows.length - 1, rowIdx + 1);
                } else if (ev.key === 'ArrowUp') {
                    targetRow = Math.max(0, rowIdx - 1);
                } else if (ev.key === 'Home') {
                    targetCol = 0;
                    if (ev.ctrlKey) targetRow = 0;
                } else if (ev.key === 'End') {
                    if (ev.ctrlKey) targetRow = rows.length - 1;
                    const endRowCells = Array.prototype.slice.call((rows[targetRow] && rows[targetRow].children) || []);
                    targetCol = Math.max(0, endRowCells.length - 1);
                } else {
                    return;
                }

                if (ev.preventDefault) ev.preventDefault();
                const nextTr = rows[targetRow];
                if (!nextTr) return;
                const nextCells = Array.prototype.slice.call(nextTr.children || []).filter(function (c) {
                    return !c.tagName || c.tagName.toUpperCase() === 'TD';
                });
                const nextTd = nextCells[Math.min(targetCol, Math.max(0, nextCells.length - 1))];
                if (nextTr !== curTr) {
                    selectRow(nextTr, true);
                }
                if (nextTd) {
                    focusCell(nextTd, { focus: true, scroll: true });
                }
            });
            const triggerSafeReload = function (sourceInp) {
                if (!table || !table.ajax || typeof table.ajax.reload !== 'function') return false;
                const curActive = doc && doc.activeElement;
                const editingOtherSegDate = !!(
                    curActive &&
                    curActive !== sourceInp &&
                    (isSegmentedDateInput(curActive) || String(curActive.getAttribute && curActive.getAttribute('data-type') || '').toUpperCase() === 'D') &&
                    curActive.closest &&
                    curActive.closest('tbody') === tbody
                );
                if (editingOtherSegDate) {
                    state.pendingReload = true;
                    return false;
                }
                state.pendingReload = false;
                state.pendingFocusRestore = captureFocusSnapshot();
                table.ajax.reload(null, false);
                return true;
            };

            const commitGridCellEdit = function (cellInp) {
                if (!cellInp || cellInp.__fwwebexCommitting) return;
                const keyAttr = cellInp.getAttribute('data-key');
                const key = /^\d+$/.test(keyAttr) ? Number(keyAttr) : keyAttr;
                const fld = cellInp.getAttribute('data-field') || '';
                const ftype = (cellInp.getAttribute('data-type') || 'C').toUpperCase();
                const pic = cellInp.getAttribute('data-picture') || '';
                const rawVal = cellInp.value == null ? '' : String(cellInp.value);
                let normalizedCompare = rawVal;
                let val = cellInp.value;
                if (ftype === 'D' || String(cellInp.type || '').toLowerCase() === 'date') {
                    const isoVal = normalizeDateToIso(rawVal);
                    if (isoVal === null) {
                        if (cellInp.classList) cellInp.classList.add('is-invalid');
                        setStatus('Data invalida. Use o formato dd/mm/aaaa.');
                        return;
                    }
                    if (cellInp.classList) cellInp.classList.remove('is-invalid');
                    normalizedCompare = isoVal;
                    val = isoVal;
                    if (String(cellInp.type || '').toLowerCase() === 'text') {
                        const formattedBr = isoToBrDate(isoVal);
                        if (cellInp.value !== formattedBr) cellInp.value = formattedBr;
                    }
                    const grp = cellInp.closest ? cellInp.closest('.fwwebex-grid-date-grp') : null;
                    const proxy = grp && grp.querySelector ? grp.querySelector('.fwwebex-grid-date-picker-proxy') : null;
                    if (proxy) proxy.value = isoVal;
                }
                const hasOrig = cellInp.hasAttribute && cellInp.hasAttribute('data-orig-value');
                if (hasOrig && normalizedCompare === String(cellInp.getAttribute('data-orig-value') || '')) {
                    cellInp.__fwwebexDirty = false;
                    return;
                }
                cellInp.__fwwebexDirty = false;
                cellInp.__fwwebexCommitting = true;
                if (root.FWWebEx && root.FWWebEx.FormView && typeof root.FWWebEx.FormView.unformatByPicture === 'function') {
                    if (ftype === 'N') {
                        val = root.FWWebEx.FormView.unformatByPicture(val, 'N', pic);
                    } else if (pic) {
                        val = root.FWWebEx.FormView.unformatByPicture(val, ftype, pic);
                    }
                } else if (ftype === 'N') {
                    const _ns = String(val || '0').trim(); val = Number(_ns.indexOf(',') > -1 ? _ns.replace(/\./g, '').replace(',', '.') : _ns) || 0;
                }
                sendEvent('FWWEBEX_BROWSE_ACTION', 'FWWEBEX_BROWSE_ACTION_RESULT', {
                    targetId: browseId,
                    actionId: '__CELL_EDIT__',
                    key: key,
                    field: fld,
                    value: val
                }).then(function (res) {
                    cellInp.__fwwebexCommitting = false;
                    if ((!res || res.ok !== false) && cellInp.setAttribute) {
                        cellInp.setAttribute('data-orig-value', normalizedCompare);
                    }
                    if (res && res.message) {
                        setStatus(res.message, res.ok === false);
                        if (res.ok === false || res.showToast === true) {
                            showFeedback(browseId, res.message, res.feedbackType || (res.ok === false ? 'warning' : 'info'));
                        }
                    }
                    let reloadedSelf = false;
                    if (res && res.refresh) {
                        reloadedSelf = triggerSafeReload(cellInp);
                    }
                    if (res && Array.isArray(res.reloadTargets)) {
                        const targets = reloadedSelf ? res.reloadTargets.filter(function (id) { return id !== browseId; }) : res.reloadTargets;
                        if (targets.length > 0) {
                            reloadTargets(targets);
                        }
                    }
                }).catch(function (err) {
                    cellInp.__fwwebexCommitting = false;
                    setStatus(err && err.message ? err.message : 'Erro ao atualizar celula.', true);
                });
            };

            tbody.addEventListener('input', function (ev) {
                const cellInp = ev.target && ev.target.closest ? ev.target.closest('[data-fwwebex-grid-edit="true"]') : null;
                if (!cellInp) return;
                if (isSegmentedDateInput(cellInp)) {
                    cellInp.__fwwebexDirty = true;
                    return;
                }
                if (String(cellInp.getAttribute('data-type') || '').toUpperCase() === 'D') {
                    const masked = maskBrDateInput(cellInp.value);
                    if (cellInp.value !== masked) {
                        cellInp.value = masked;
                    }
                    if (cellInp.classList) cellInp.classList.remove('is-invalid');
                    cellInp.__fwwebexDirty = true;
                    const isoNow = normalizeDateToIso(masked);
                    if (isoNow !== null) {
                        const grp = cellInp.closest ? cellInp.closest('.fwwebex-grid-date-grp') : null;
                        const proxy = grp && grp.querySelector ? grp.querySelector('.fwwebex-grid-date-picker-proxy') : null;
                        if (proxy) proxy.value = isoNow;
                    }
                }
            });

            tbody.addEventListener('focusout', function (ev) {
                const cellInp = ev.target && ev.target.closest ? ev.target.closest('[data-fwwebex-grid-edit="true"]') : null;
                if (cellInp && cellInp.__fwwebexDirty) {
                    commitGridCellEdit(cellInp);
                } else if (cellInp && isSegmentedDateInput(cellInp) && state.pendingReload) {
                    triggerSafeReload(cellInp);
                }
            });

            tbody.addEventListener('change', function (ev) {
                const dateProxy = ev.target && ev.target.closest ? ev.target.closest('.fwwebex-grid-date-picker-proxy') : null;
                if (dateProxy) {
                    const grp = dateProxy.closest ? dateProxy.closest('.fwwebex-grid-date-grp') : null;
                    const txtInp = grp && grp.querySelector ? grp.querySelector('[data-fwwebex-grid-edit="true"]') : null;
                    if (txtInp) {
                        txtInp.value = isoToBrDate(dateProxy.value || '');
                        if (txtInp.classList) txtInp.classList.remove('is-invalid');
                        commitGridCellEdit(txtInp);
                    }
                    return;
                }
                const cellInp = ev.target && ev.target.closest ? ev.target.closest('[data-fwwebex-grid-edit="true"]') : null;
                if (cellInp) {
                    if (isSegmentedDateInput(cellInp) && doc && doc.activeElement === cellInp) {
                        // Em input[type=date], change dispara ao terminar apenas o dia; aguarda sair do campo (focusout) ou Enter
                        cellInp.__fwwebexDirty = true;
                        return;
                    }
                    commitGridCellEdit(cellInp);
                    return;
                }
                const chk = ev.target && ev.target.closest ? ev.target.closest('[data-fwwebex-browse-mark="' + browseId + '"]') : null;
                if (!chk) {
                    return;
                }
                const keyAttr = chk.getAttribute('data-key');
                const key = /^\d+$/.test(keyAttr) ? Number(keyAttr) : keyAttr;
                toggleMark(browseId, { all: false, key: key, checked: !!chk.checked }, setStatus);
            });

            tbody.addEventListener('show.bs.dropdown', function (ev) {
                const td = ev.target && ev.target.closest ? ev.target.closest('td.fwwebex-actions-col') : null;
                if (td && td.classList) {
                    td.classList.add('fwwebex-actions-open');
                }
                const dd = ev.target && ev.target.closest ? ev.target.closest('.fwwebex-row-actions-dd') : null;
                const firstItem = dd && dd.querySelector ? dd.querySelector('.dropdown-item') : null;
                if (firstItem && typeof firstItem.focus === 'function') {
                    setTimeout(function () { firstItem.focus(); }, 0);
                }
            });
            tbody.addEventListener('hide.bs.dropdown', function (ev) {
                const td = ev.target && ev.target.closest ? ev.target.closest('td.fwwebex-actions-col') : null;
                if (td && td.classList) {
                    td.classList.remove('fwwebex-actions-open');
                }
            });

            tbody.addEventListener('focusin', function (ev) {
                const fInp = ev.target && ev.target.closest ? ev.target.closest('[data-fwwebex-grid-edit="true"]') : null;
                if (!fInp) return;
                const fTd = fInp.closest ? fInp.closest('td') : null;
                const fTr = fInp.closest ? fInp.closest('tr') : null;
                if (fTr) selectRow(fTr, false);
                if (fTd) focusCell(fTd, { focus: false, scroll: true });
            });

            tbody.addEventListener('click', function (ev) {
                const hitEdit = ev.target && ev.target.closest ? ev.target.closest('[data-fwwebex-grid-edit="true"]') : null;
                if (hitEdit) {
                    const editTd = hitEdit.closest ? hitEdit.closest('td') : null;
                    const editTr = hitEdit.closest ? hitEdit.closest('tr') : null;
                    if (editTr) selectRow(editTr, true);
                    if (editTd) {
                        const isRo = !!(hitEdit.readOnly || hitEdit.disabled || (hitEdit.hasAttribute && (hitEdit.hasAttribute('readonly') || hitEdit.hasAttribute('disabled'))));
                        focusCell(editTd, { focus: isRo, scroll: isRo });
                    }
                    return;
                }
                const dateBtn = ev.target && ev.target.closest ? ev.target.closest('[data-fwwebex-date-btn]') : null;
                if (dateBtn) {
                    if (ev.preventDefault) ev.preventDefault();
                    if (ev.stopPropagation) ev.stopPropagation();
                    const grp = dateBtn.closest ? dateBtn.closest('.fwwebex-grid-date-grp') : null;
                    const txtInp = grp && grp.querySelector ? grp.querySelector('[data-fwwebex-grid-edit="true"]') : null;
                    const proxy = grp && grp.querySelector ? grp.querySelector('.fwwebex-grid-date-picker-proxy') : null;
                    if (proxy && !proxy.disabled) {
                        if (txtInp) {
                            const curIso = normalizeDateToIso(txtInp.value);
                            if (curIso !== null) proxy.value = curIso;
                        }
                        if (typeof proxy.showPicker === 'function') {
                            try { proxy.showPicker(); } catch (_sp) { if (typeof proxy.click === 'function') proxy.click(); }
                        } else if (typeof proxy.focus === 'function') {
                            proxy.focus();
                            if (typeof proxy.click === 'function') proxy.click();
                        }
                    }
                    return;
                }
                if (ev.target && ev.target.closest && ev.target.closest('[data-fwwebex-lookup-btn]')) {
                    const lkpTd = ev.target.closest('td');
                    if (lkpTd) focusCell(lkpTd, { focus: false, scroll: true });
                    return;
                }
                if (ev.target && ev.target.closest && ev.target.closest('.fwwebex-row-actions-btn')) {
                    ev.stopPropagation();
                    return;
                }
                if (ev.target && ev.target.closest && ev.target.closest('[data-fwwebex-browse-mark]')) {
                    return;
                }
                const rowBtn = ev.target && ev.target.closest ? ev.target.closest('[data-fwwebex-browse-row-action][data-fwwebex-browse-id="' + browseId + '"]') : null;
                if (rowBtn) {
                    ev.stopPropagation();
                    const openDd = rowBtn.closest ? rowBtn.closest('.fwwebex-row-actions-dd') : null;
                    if (openDd) {
                        const toggleBtn = openDd.querySelector('[data-bs-toggle="dropdown"]');
                        if (toggleBtn && root.bootstrap && root.bootstrap.Dropdown) {
                            const ddInst = root.bootstrap.Dropdown.getInstance(toggleBtn);
                            if (ddInst && typeof ddInst.hide === 'function') ddInst.hide();
                        }
                        const openTd = openDd.closest('td.fwwebex-actions-col');
                        if (openTd && openTd.classList) openTd.classList.remove('fwwebex-actions-open');
                    }
                    const actionId = rowBtn.getAttribute('data-fwwebex-browse-row-action');
                    const keyAttr = rowBtn.getAttribute('data-key');
                    const key = /^\d+$/.test(keyAttr) ? Number(keyAttr) : keyAttr;
                    sendEvent('FWWEBEX_BROWSE_ACTION', 'FWWEBEX_BROWSE_ACTION_RESULT', {
                        browseId: browseId,
                        actionId: actionId,
                        key: key
                    }).then(function (res) {
                        if (res && res.message) {
                            setStatus(res.message);
                            showFeedback(browseId, res.message, res.feedbackType || "info");
                        }
                        if (res && res.refresh) {
                            table.ajax.reload(null, false);
                        }
                        if (detailsEl && res && typeof res.detailsHtml === 'string') {
                            detailsEl.innerHTML = res.detailsHtml;
                        }
                        if (res && Array.isArray(res.reloadTargets)) {
                            reloadTargets(res.reloadTargets);
                        }
                        if (res && res.formId && res.formOperation != null && root.FWWebEx.FormView && typeof root.FWWebEx.FormView.setOperation === 'function') {
                            root.FWWebEx.FormView.setOperation(res.formId, res.formOperation);
                        }
                        if (res && res.formId && res.formValues && root.FWWebEx.FormView && typeof root.FWWebEx.FormView.loadValues === 'function') {
                            root.FWWebEx.FormView.loadValues(res.formId, res.formValues);
                        }
                        if (res && res.formId && res.fieldStates && root.FWWebEx.FormView && typeof root.FWWebEx.FormView.applyFieldStates === 'function') {
                            root.FWWebEx.FormView.applyFieldStates(res.formId, res.fieldStates);
                        }
                        if (res && res.openModal) {
                            openModal(res.openModal, res.modalTitle);
                        }
                    }).catch(function (err) {
                        setStatus(err.message);
                    });
                    return;
                }
                const tr = ev.target && ev.target.closest ? ev.target.closest('tr') : null;
                if (!tr) {
                    return;
                }
                const clickedTd = ev.target && ev.target.closest ? ev.target.closest('td') : null;
                const rowData = table.row(tr).data();
                if (!rowData) {
                    return;
                }
                tbody.querySelectorAll('tr.fwwebex-row-selected, tr.table-active').forEach(function (el) {
                    el.classList.remove('fwwebex-row-selected');
                    el.classList.remove('table-active');
                    el.removeAttribute('aria-selected');
                });
                tr.classList.add('fwwebex-row-selected');
                tr.setAttribute('aria-selected', 'true');
                state.selectedKey = rowData.__key;
                if (clickedTd) {
                    focusCell(clickedTd, { focus: true, scroll: true });
                }

                sendEvent('FWWEBEX_BROWSE_SELECT', 'FWWEBEX_BROWSE_SELECT_RESULT', {
                    browseId: browseId,
                    key: state.selectedKey
                }).then(function (res) {
                    if (res && typeof res.details === 'string') {
                        setStatus(res.details);
                    }
                    if (detailsEl && res && typeof res.detailsHtml === 'string') {
                        detailsEl.innerHTML = res.detailsHtml;
                    }
                    if (res && Array.isArray(res.reloadTargets)) {
                        reloadTargets(res.reloadTargets);
                    }
                }).catch(function (err) {
                    setStatus(err.message);
                });
            });

            tbody.addEventListener('dblclick', function (ev) {
                const td = ev.target && ev.target.closest ? ev.target.closest('td') : null;
                const tr = td && td.closest ? td.closest('tr') : null;
                if (!tr) {
                    return;
                }
                const rowData = table.row(tr).data();
                if (!rowData) {
                    return;
                }
                const colIndex = td ? td.cellIndex : 0;
                sendEvent('FWWEBEX_BROWSE_DBLCLICK', 'FWWEBEX_BROWSE_DBLCLICK_RESULT', {
                    browseId: browseId,
                    key: rowData.__key,
                    colIndex: colIndex
                }).then(function (res) {
                    if (res && res.message) {
                        setStatus(res.message);
                        showFeedback(browseId, res.message, res.feedbackType || "info");
                    }
                    if (res && res.refresh) {
                        table.ajax.reload(null, false);
                    }
                    if (detailsEl && res && typeof res.detailsHtml === 'string') {
                        detailsEl.innerHTML = res.detailsHtml;
                    }
                    if (res && Array.isArray(res.reloadTargets)) {
                        reloadTargets(res.reloadTargets);
                    }
                    if (res && res.formId && res.formOperation != null && root.FWWebEx.FormView && typeof root.FWWebEx.FormView.setOperation === 'function') {
                        root.FWWebEx.FormView.setOperation(res.formId, res.formOperation);
                    }
                    if (res && res.formId && res.formValues && root.FWWebEx.FormView && typeof root.FWWebEx.FormView.loadValues === 'function') {
                        root.FWWebEx.FormView.loadValues(res.formId, res.formValues);
                    }
                    if (res && res.formId && res.fieldStates && root.FWWebEx.FormView && typeof root.FWWebEx.FormView.applyFieldStates === 'function') {
                        root.FWWebEx.FormView.applyFieldStates(res.formId, res.fieldStates);
                    }
                    if (res && res.openModal) {
                        openModal(res.openModal, res.modalTitle);
                    }
                }).catch(function (err) {
                    setStatus(err.message);
                });
            });
        }

        if (doc && typeof doc.querySelectorAll === 'function') {
            // Botoes de acao (toolbar ou painel lateral de opcoes)
            doc.querySelectorAll('[data-fwwebex-browse-action][data-fwwebex-browse-id="' + browseId + '"]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    const actionId = btn.getAttribute('data-fwwebex-browse-action');
                    sendEvent('FWWEBEX_BROWSE_ACTION', 'FWWEBEX_BROWSE_ACTION_RESULT', {
                        browseId: browseId,
                        actionId: actionId,
                        key: state.selectedKey
                    }).then(function (res) {
                        if (res && res.message) {
                            setStatus(res.message);
                            showFeedback(browseId, res.message, res.feedbackType || "info");
                        }
                        if (res && res.refresh) {
                            table.ajax.reload(null, false);
                        }
                        if (detailsEl && res && typeof res.detailsHtml === 'string') {
                            detailsEl.innerHTML = res.detailsHtml;
                        }
                        if (res && Array.isArray(res.reloadTargets)) {
                            reloadTargets(res.reloadTargets);
                        }
                        if (res && res.formId && res.formOperation != null && root.FWWebEx.FormView && typeof root.FWWebEx.FormView.setOperation === 'function') {
                            root.FWWebEx.FormView.setOperation(res.formId, res.formOperation);
                        }
                        if (res && res.formId && res.formValues && root.FWWebEx.FormView && typeof root.FWWebEx.FormView.loadValues === 'function') {
                            root.FWWebEx.FormView.loadValues(res.formId, res.formValues);
                        }
                        if (res && res.formId && res.fieldStates && root.FWWebEx.FormView && typeof root.FWWebEx.FormView.applyFieldStates === 'function') {
                            root.FWWebEx.FormView.applyFieldStates(res.formId, res.fieldStates);
                        }
                        if (res && res.openModal) {
                            openModal(res.openModal, res.modalTitle);
                        }
                    }).catch(function (err) {
                        setStatus(err.message);
                    });
                });
            });

            // Checkbox Marcar / Desmarcar pagina (WebExMarkBrowse - injetado via DOM sem aspas em JSON)
            const hostElForMark = doc.getElementById ? doc.getElementById(browseId) : null;
            let markAllEl = doc.querySelector ? doc.querySelector('[data-fwwebex-browse-mark-all="' + browseId + '"]') : null;
            if (!markAllEl && hostElForMark && hostElForMark.getAttribute && hostElForMark.getAttribute('data-fwwebex-browse-mark-enabled') === 'true' && tableEl && tableEl.querySelector && doc.createElement) {
                const thMark = tableEl.querySelector('thead th.fwwebex-mark-col') || tableEl.querySelector('thead th');
                if (thMark) {
                    markAllEl = doc.createElement('input');
                    markAllEl.type = 'checkbox';
                    markAllEl.className = 'form-check-input';
                    markAllEl.setAttribute('data-fwwebex-browse-mark-all', browseId);
                    markAllEl.setAttribute('title', 'Marcar / Desmarcar pagina');
                    thMark.textContent = '';
                    thMark.appendChild(markAllEl);
                }
            }
            if (markAllEl) {
                markAllEl.addEventListener('change', function () {
                    const checked = !!markAllEl.checked;
                    const keys = [];
                    if (tbody) {
                        tbody.querySelectorAll('[data-fwwebex-browse-mark="' + browseId + '"]').forEach(function (chk) {
                            chk.checked = checked;
                            const keyAttr = chk.getAttribute('data-key');
                            keys.push(/^\d+$/.test(keyAttr) ? Number(keyAttr) : keyAttr);
                        });
                    }
                    toggleMark(browseId, { all: true, keys: keys, checked: checked }, setStatus, table);
                });
            }

            // Botoes Marcar Todos / Desmarcar Todos / Inverter Selecao (WebExMarkBrowse)
            doc.querySelectorAll('[data-fwwebex-browse-mark-cmd][data-fwwebex-browse-id="' + browseId + '"]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    const mode = btn.getAttribute('data-fwwebex-browse-mark-cmd');
                    toggleMark(browseId, { mode: mode }, setStatus, table);
                });
            });

            // Timer de auto-refresh (WebExMBrowse:SetTimer)
            const hostEl = doc.getElementById ? doc.getElementById(browseId) : null;
            const timerMs = hostEl && hostEl.getAttribute ? Number(hostEl.getAttribute('data-fwwebex-browse-timer') || 0) : 0;
            if (timerMs >= 1000 && typeof root.setInterval === 'function') {
                state.timerId = root.setInterval(function () {
                    if (table && table.ajax && typeof table.ajax.reload === 'function') {
                        table.ajax.reload(null, false);
                    }
                }, timerMs);
            }

            // Botao Relatorio (Imprimir / Excel .xlsx / CSV / Markdown .md)
            doc.querySelectorAll('[data-fwwebex-browse-report-btn="' + browseId + '"]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    triggerReport(browseId, 'preview');
                });
            });

            // Configuracoes visuais da tabela (engrenagem discreta acoplada na barra de titulo)
            dockPrefsToTitleHeader(browseId, hostEl);
            const initDensity = (hostEl && hostEl.getAttribute ? hostEl.getAttribute('data-fwwebex-browse-density') : '') || 'compact';
            applyTablePrefs(browseId, readTablePrefs(browseId, initDensity), false);
            if (root.FWWebEx && root.FWWebEx.StateStore && typeof root.FWWebEx.StateStore.resolve === 'function') {
                root.FWWebEx.StateStore.resolve(resolveStateKey(browseId)).then(function (stRes) {
                    if (stRes && stRes.found && stRes.source === 'server' && stRes.state) {
                        applyTablePrefs(browseId, stRes.state, false);
                    }
                }).catch(function () { /* ignore */ });
            }
            doc.querySelectorAll('[data-fwwebex-browse-density-opt][data-fwwebex-browse-id="' + browseId + '"]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    applyTablePrefs(browseId, { density: btn.getAttribute('data-fwwebex-browse-density-opt') }, true);
                });
            });
            doc.querySelectorAll('[data-fwwebex-browse-pref][data-fwwebex-browse-id="' + browseId + '"]').forEach(function (chk) {
                chk.addEventListener('change', function () {
                    const key = chk.getAttribute('data-fwwebex-browse-pref');
                    if (key) {
                        const patch = {};
                        patch[key] = !!chk.checked;
                        applyTablePrefs(browseId, patch, true);
                    }
                });
            });
            doc.querySelectorAll('[data-fwwebex-browse-prefs-reset="' + browseId + '"]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    resetTablePrefs(browseId);
                });
            });

            // Botao Atualizar
            doc.querySelectorAll('[data-fwwebex-browse-refresh="' + browseId + '"]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    table.ajax.reload(null, false);
                });
            });

            // Filtro: Aplicar e Limpar
            const applyFilterBtn = doc.querySelector('[data-fwwebex-browse-filter-apply="' + browseId + '"]');
            const clearFilterBtn = doc.querySelector('[data-fwwebex-browse-filter-clear="' + browseId + '"]');
            if (applyFilterBtn) {
                applyFilterBtn.addEventListener('click', function () {
                    const activeIds = [];
                    doc.querySelectorAll('[data-fwwebex-browse-filter-check="' + browseId + '"]').forEach(function (chk) {
                        if (chk.checked) {
                            activeIds.push(chk.value);
                        }
                    });
                    const fieldEl = doc.querySelector('[data-fwwebex-browse-filter-field="' + browseId + '"]');
                    const operEl = doc.querySelector('[data-fwwebex-browse-filter-oper="' + browseId + '"]');
                    const valEl = doc.querySelector('[data-fwwebex-browse-filter-value="' + browseId + '"]');
                    const dynamic = (fieldEl && fieldEl.value && valEl && valEl.value)
                        ? { field: fieldEl.value, operator: operEl ? operEl.value : 'CONTAINS', value: valEl.value }
                        : null;
                    applyFilterState(browseId, { clear: false, activeIds: activeIds, dynamic: dynamic }, table, badgeEl, setStatus);
                });
            }
            const activeLegends = new Set();
            const syncLegendButtons = function () {
                doc.querySelectorAll('[data-fwwebex-legend-filter="' + browseId + '"]').forEach(function (btn) {
                    const idx = Number(btn.getAttribute('data-fwwebex-legend-idx') || 0);
                    const isAll = (idx === 0);
                    const isActive = isAll ? (activeLegends.size === 0) : activeLegends.has(idx);
                    if (btn.classList) {
                        btn.classList.toggle('btn-primary', isActive);
                        btn.classList.toggle('active', isActive);
                        btn.classList.toggle('btn-outline-secondary', !isActive);
                    }
                });
            };
            doc.querySelectorAll('[data-fwwebex-legend-filter="' + browseId + '"]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    const idx = Number(btn.getAttribute('data-fwwebex-legend-idx') || 0);
                    if (idx === 0) {
                        activeLegends.clear();
                    } else if (activeLegends.has(idx)) {
                        activeLegends.delete(idx);
                    } else {
                        activeLegends.add(idx);
                    }
                    syncLegendButtons();
                    applyFilterState(browseId, {
                        clear: false,
                        legendOnly: true,
                        legendIndices: Array.from(activeLegends)
                    }, table, badgeEl, setStatus);
                });
            });

            if (clearFilterBtn) {
                clearFilterBtn.addEventListener('click', function () {
                    doc.querySelectorAll('[data-fwwebex-browse-filter-check="' + browseId + '"]').forEach(function (chk) {
                        chk.checked = false;
                    });
                    const fieldEl = doc.querySelector('[data-fwwebex-browse-filter-field="' + browseId + '"]');
                    const valEl = doc.querySelector('[data-fwwebex-browse-filter-value="' + browseId + '"]');
                    if (fieldEl) fieldEl.value = '';
                    if (valEl) valEl.value = '';
                    activeLegends.clear();
                    syncLegendButtons();
                    applyFilterState(browseId, { clear: true }, table, badgeEl, setStatus);
                });
            }

            // Pesquisa (Seek): Aplicar e Limpar
            const seekBtn = doc.querySelector('[data-fwwebex-browse-seek-apply="' + browseId + '"]');
            const seekClearBtn = doc.querySelector('[data-fwwebex-browse-seek-clear="' + browseId + '"]');
            const seekTermEl = doc.querySelector('[data-fwwebex-browse-seek-term="' + browseId + '"]');
            const seekFieldEl = doc.querySelector('[data-fwwebex-browse-seek-field="' + browseId + '"]');
            const runSeek = function () {
                const field = seekFieldEl ? seekFieldEl.value : '';
                const selectedOpt = seekFieldEl && seekFieldEl.options ? seekFieldEl.options[seekFieldEl.selectedIndex] : null;
                const order = selectedOpt && selectedOpt.getAttribute ? Number(selectedOpt.getAttribute('data-order') || 0) : 0;
                const term = seekTermEl ? seekTermEl.value : '';
                applySeekState(browseId, { clear: false, field: field, term: term, order: order }, table, setStatus);
            };
            if (seekBtn) {
                seekBtn.addEventListener('click', runSeek);
            }
            if (seekTermEl) {
                seekTermEl.addEventListener('keydown', function (ev) {
                    if (ev.key === 'Enter') {
                        ev.preventDefault();
                        runSeek();
                    }
                });
            }
            if (seekClearBtn) {
                seekClearBtn.addEventListener('click', function () {
                    if (seekTermEl) seekTermEl.value = '';
                    applySeekState(browseId, { clear: true }, table, setStatus);
                });
            }
        }

        const syncSelectionHighlight = function () {
            let matched = 0;
            if (tbody && state.selectedKey !== null && state.selectedKey !== undefined) {
                tbody.querySelectorAll('tr').forEach(function (tr) {
                    const rowData = table && typeof table.row === 'function' ? table.row(tr).data() : null;
                    if (rowData && String(rowData.__key) === String(state.selectedKey)) {
                        tr.classList.add('fwwebex-row-selected');
                        tr.setAttribute('aria-selected', 'true');
                        if (state.selectedColIndex >= 0 && tr.children && tr.children[state.selectedColIndex]) {
                            focusCell(tr.children[state.selectedColIndex], { focus: false, scroll: false });
                        }
                        matched += 1;
                    } else {
                        tr.classList.remove('fwwebex-row-selected');
                        tr.removeAttribute('aria-selected');
                    }
                });
            }
            if (state.pendingFocusRestore) {
                const snap = state.pendingFocusRestore;
                state.pendingFocusRestore = null;
                try {
                    restoreFocusSnapshot(snap);
                } catch (_rf) {}
            }
            return matched;
        };

        state.syncSelectionHighlight = syncSelectionHighlight;

        if (table && typeof table.on === 'function') {
            table.on('draw', syncSelectionHighlight);
        }

        return state;
    }

    function setReportBusy(active, label) {
        if (typeof document === 'undefined' || !document.body || typeof document.createElement !== 'function') return;
        const overlayId = 'fwwebex_browse_report_busy';
        let el = document.getElementById(overlayId);
        if (!active) {
            if (el) el.style.display = 'none';
            return;
        }
        if (!el) {
            el = document.createElement('div');
            el.id = overlayId;
            el.setAttribute('role', 'status');
            el.setAttribute('aria-live', 'polite');
            el.style.cssText = 'position:fixed;inset:0;z-index:2050;display:flex;align-items:center;justify-content:center;background:rgba(15,18,24,0.42);backdrop-filter:blur(2px);';
            el.innerHTML = '<div class="border rounded-3 shadow-lg px-4 py-3 d-flex flex-column gap-2" style="min-width:290px;max-width:90vw;background:var(--bs-body-bg,#212529);color:var(--bs-body-color,#f8f9fa);border-color:var(--bs-border-color,rgba(255,255,255,0.18)) !important;">' +
                '<div class="d-flex align-items-center gap-2">' +
                    '<span class="spinner-border spinner-border-sm text-primary" aria-hidden="true"></span>' +
                    '<span id="' + overlayId + '_lbl" class="fw-semibold small"></span>' +
                '</div>' +
                '<div class="progress" style="height:4px;">' +
                    '<div class="progress-bar progress-bar-striped progress-bar-animated" style="width:100%;"></div>' +
                '</div>' +
            '</div>';
            document.body.appendChild(el);
        }
        const lbl = document.getElementById(overlayId + '_lbl');
        if (lbl) lbl.textContent = label || 'Carregando dados para o relat\u00f3rio...';
        el.style.display = 'flex';
    }

    function triggerReport(browseId, mode, scope) {
        const inst = instances.get(browseId);
        const tbl = inst && inst.table;
        const sc = String(scope || 'all').toLowerCase() === 'current' ? 'current' : 'all';
        const m = String(mode || 'preview').toLowerCase();
        const busyLabels = {
            xlsx: 'Carregando dados para Excel...',
            csv: 'Carregando dados para CSV...',
            md: 'Carregando dados para Markdown...',
            pdf: 'Carregando dados para PDF...',
            print: 'Preparando impress\u00e3o do relat\u00f3rio...',
            preview: 'Carregando dados para o relat\u00f3rio...'
        };
        setReportBusy(true, busyLabels[m] || busyLabels.preview);
        const pageInfo = (sc === 'current' && tbl && tbl.page && typeof tbl.page.info === 'function') ? tbl.page.info() : null;
        const currentSearch = (tbl && typeof tbl.search === 'function') ? (tbl.search() || '') : '';
        const rawOrder = (tbl && typeof tbl.order === 'function') ? tbl.order() : [];
        const currentOrder = (Array.isArray(rawOrder) && rawOrder.length && Array.isArray(rawOrder[0]))
            ? { column: Number(rawOrder[0][0]), dir: String(rawOrder[0][1] || 'asc') }
            : null;
        return sendEvent('FWWEBEX_BROWSE_ACTION', 'FWWEBEX_BROWSE_ACTION_RESULT', {
            browseId: browseId,
            actionId: '__REPORT__',
            scope: sc,
            start: pageInfo ? Number(pageInfo.start || 0) : 0,
            length: pageInfo ? Number(pageInfo.length || 0) : 0,
            search: currentSearch,
            order: currentOrder
        }).then(function (res) {
            setReportBusy(false);
            const rpt = root.FWWebEx && root.FWWebEx.Report;
            if (res && res.ok && res.reportConfig && rpt) {
                if (typeof rpt.exportDirect === 'function') {
                    rpt.exportDirect(res.reportConfig, mode || 'preview');
                } else if (typeof rpt.openQuickReport === 'function') {
                    rpt.openQuickReport(res.reportConfig);
                }
            } else if (res && res.message) {
                showFeedback(browseId, res.message, 'warning');
            }
            return res;
        }).catch(function (err) {
            setReportBusy(false);
            showFeedback(browseId, err && err.message ? err.message : 'Erro ao gerar relat\u00f3rio.', 'danger');
            return null;
        });
    }


    const DENSITY_ORDER = ['compact', 'normal', 'comfortable'];
    const DEFAULT_TABLE_PREFS = {
        density: 'compact',
        striped: true,
        bordered: false,
        wrap: false
    };

    function resolveStateKey(browseId) {
        const doc = root.document;
        const host = doc && doc.getElementById ? doc.getElementById(browseId) : null;
        const attrKey = host && host.getAttribute ? String(host.getAttribute('data-fwwebex-state-key') || '').trim() : '';
        return attrKey || ('browse:' + browseId);
    }

    function normalizeDensity(val) {
        const v = String(val || '').trim().toLowerCase();
        return DENSITY_ORDER.indexOf(v) >= 0 ? v : 'compact';
    }

    function readTablePrefs(browseId, fallbackDensity) {
        const base = {
            density: normalizeDensity(fallbackDensity || DEFAULT_TABLE_PREFS.density),
            striped: DEFAULT_TABLE_PREFS.striped,
            bordered: DEFAULT_TABLE_PREFS.bordered,
            wrap: DEFAULT_TABLE_PREFS.wrap
        };
        if (root.localStorage) {
            try {
                const raw = root.localStorage.getItem('fwwebex:browse:prefs:' + browseId);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed && typeof parsed === 'object') {
                        if (parsed.density) base.density = normalizeDensity(parsed.density);
                        if (typeof parsed.striped === 'boolean') base.striped = parsed.striped;
                        if (typeof parsed.bordered === 'boolean') base.bordered = parsed.bordered;
                        if (typeof parsed.wrap === 'boolean') base.wrap = parsed.wrap;
                    }
                } else {
                    const legacy = root.localStorage.getItem('fwwebex:browse:density:' + browseId);
                    if (legacy) base.density = normalizeDensity(legacy);
                }
            } catch (_e) { /* ignore storage errors */ }
        }
        return base;
    }

    function applyTablePrefs(browseId, partial, persist) {
        const doc = root.document;
        const host = doc && doc.getElementById ? doc.getElementById(browseId) : null;
        const fallbackDensity = (host && host.getAttribute ? host.getAttribute('data-fwwebex-browse-density') : '') || 'compact';
        const cur = readTablePrefs(browseId, fallbackDensity);
        const next = {
            density: partial && partial.density !== undefined ? normalizeDensity(partial.density) : cur.density,
            striped: partial && typeof partial.striped === 'boolean' ? partial.striped : cur.striped,
            bordered: partial && typeof partial.bordered === 'boolean' ? partial.bordered : cur.bordered,
            wrap: partial && typeof partial.wrap === 'boolean' ? partial.wrap : cur.wrap
        };

        if (host && host.classList) {
            DENSITY_ORDER.forEach(function (d) { host.classList.remove('fwwebex-density-' + d); });
            host.classList.add('fwwebex-density-' + next.density);
            host.classList.toggle('fwwebex-browse-no-striped', !next.striped);
            host.classList.toggle('fwwebex-browse-bordered', !!next.bordered);
            host.classList.toggle('fwwebex-browse-nowrap', !next.wrap);
            host.classList.toggle('fwwebex-browse-wrap', !!next.wrap);
        }
        if (host && host.setAttribute) {
            host.setAttribute('data-fwwebex-browse-density', next.density);
        }
        if (doc && doc.querySelectorAll) {
            doc.querySelectorAll('[data-fwwebex-browse-density-opt][data-fwwebex-browse-id="' + browseId + '"]').forEach(function (btn) {
                const isAct = btn.getAttribute('data-fwwebex-browse-density-opt') === next.density;
                if (btn.classList) {
                    btn.classList.toggle('active', isAct);
                    btn.classList.toggle('btn-primary', isAct);
                    btn.classList.toggle('btn-outline-secondary', !isAct);
                }
            });
            doc.querySelectorAll('[data-fwwebex-browse-pref][data-fwwebex-browse-id="' + browseId + '"]').forEach(function (chk) {
                const key = chk.getAttribute('data-fwwebex-browse-pref');
                if (key && typeof next[key] === 'boolean') {
                    chk.checked = next[key];
                }
            });
        }
        if (persist !== false && root.localStorage) {
            try {
                root.localStorage.setItem('fwwebex:browse:prefs:' + browseId, JSON.stringify(next));
                root.localStorage.setItem('fwwebex:browse:density:' + browseId, next.density);
            } catch (_e2) { /* ignore */ }
        }
        if (persist !== false && root.FWWebEx && root.FWWebEx.StateStore && typeof root.FWWebEx.StateStore.save === 'function') {
            try {
                root.FWWebEx.StateStore.save(resolveStateKey(browseId), next);
            } catch (_eStSave) { /* ignore */ }
        }
        const inst = instances.get(browseId);
        if (inst && inst.table && inst.table.columns && typeof inst.table.columns.adjust === 'function') {
            try { inst.table.columns.adjust(); } catch (_e3) { /* ignore */ }
        }
        return next;
    }

    function resetTablePrefs(browseId) {
        if (root.localStorage) {
            try {
                root.localStorage.removeItem('fwwebex:browse:prefs:' + browseId);
                root.localStorage.removeItem('fwwebex:browse:density:' + browseId);
            } catch (_e) { /* ignore */ }
        }
        if (root.FWWebEx && root.FWWebEx.StateStore && typeof root.FWWebEx.StateStore.remove === 'function') {
            try {
                root.FWWebEx.StateStore.remove(resolveStateKey(browseId));
            } catch (_eStDel) { /* ignore */ }
        }
        return applyTablePrefs(browseId, DEFAULT_TABLE_PREFS, false);
    }

    function applyDensity(browseId, density, persist) {
        return applyTablePrefs(browseId, { density: density }, persist).density;
    }


    function dockPrefsToTitleHeader(browseId, hostEl) {
        const doc = root.document;
        if (!doc || !doc.querySelector || !hostEl) return false;
        const wrap = doc.querySelector('[data-fwwebex-browse-prefs-wrap="' + browseId + '"]');
        if (!wrap) return false;

        let header = null;
        // 1) Card mais proximo do proprio dropdown (funciona direto no WebExFormBrowse e em cards/secoes do WebExFormView)
        const enclosingCard = (wrap.closest ? wrap.closest('.card') : null) || (hostEl.closest ? hostEl.closest('.card') : null);
        if (enclosingCard && enclosingCard.querySelector) {
            header = enclosingCard.querySelector(':scope > .card-header') || enclosingCard.querySelector('.card-header');
        }
        // 2) Fallback: janela BROWSE dentro do WebExLayer por sufixo
        if (!header && hostEl.querySelector) {
            const winCard = hostEl.querySelector('[data-fwwebex-layer-win$="BROWSE"], [data-fwwebex-layer-win="BROWSE"]');
            if (winCard && winCard.querySelector) {
                header = winCard.querySelector(':scope > .card-header') || winCard.querySelector('.card-header');
            }
        }
        if (!header || !doc.createElement) return false;

        // Encontra o botao recolher [-] no cabecalho e agrupa [engrenagem] + [-] a direita
        const collapseBtn = header.querySelector ? header.querySelector('[data-bs-toggle="collapse"]') : null;
        let rightGroup = header.querySelector ? header.querySelector('.fwwebex-hdr-right-tools') : null;
        if (!rightGroup) {
            rightGroup = doc.createElement('div');
            rightGroup.className = 'd-inline-flex align-items-center gap-2 fwwebex-hdr-right-tools';
            if (collapseBtn && collapseBtn.parentNode === header) {
                header.insertBefore(rightGroup, collapseBtn);
                rightGroup.appendChild(wrap);
                rightGroup.appendChild(collapseBtn);
            } else {
                header.appendChild(rightGroup);
                rightGroup.appendChild(wrap);
            }
        } else {
            rightGroup.insertBefore(wrap, rightGroup.firstChild);
        }
        wrap.classList.add('fwwebex-prefs-docked');
        return true;
    }

    function cycleDensity(browseId) {
        const doc = root.document;
        const host = doc && doc.getElementById ? doc.getElementById(browseId) : null;
        const cur = normalizeDensity(host && host.getAttribute ? host.getAttribute('data-fwwebex-browse-density') : 'compact');
        const nextIdx = (DENSITY_ORDER.indexOf(cur) + 1) % DENSITY_ORDER.length;
        return applyDensity(browseId, DENSITY_ORDER[nextIdx], true);
    }

    root.FWWebEx.Browse = {
        __initialized: true,
        triggerReport: triggerReport,
        setDensity: applyDensity,
        cycleDensity: cycleDensity,
        applyTablePrefs: applyTablePrefs,
        resetTablePrefs: resetTablePrefs,
        renderLegend: renderLegend,
        renderMark: renderMark,
        renderEditableCell: renderEditableCell,
        renderRowActions: renderRowActions,
        toggleMark: toggleMark,
        showFeedback: showFeedback,
        reloadTargets: reloadTargets,
        openModal: openModal,
        sendEvent: sendEvent,
        createAjaxAdapter: createAjaxAdapter,
        applyFilterState: applyFilterState,
        applySeekState: applySeekState,
        bindEvents: bindEvents,
        getInstance: function (browseId) {
            return instances.get(browseId);
        }
    };
})(typeof window !== 'undefined' ? window : globalThis);
/* FWWebEx.Browse.Runtime.End */
