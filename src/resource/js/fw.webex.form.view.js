/*
 * FWWebEx :: WebExFormView Runtime (Fase 17)
 * Compilar no RPO como resource: fw.webex.form.view.js
 * Released to Public Domain.
 */
(function (root) {
    root.FWWebEx = root.FWWebEx || {};
    if (root.FWWebEx.FormView) {
        return;
    }

    function nextReqId(prefix) {
        return (prefix || 'fv_') + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
    }

    function sendEvent(eventName, replyEventName, payload, timeoutMs) {
        const rawTimeout = Number(timeoutMs);
        const timeout = (Number.isFinite(rawTimeout) && rawTimeout >= 1000) ? Math.min(600000, Math.round(rawTimeout)) : 20000;
        const reqId = payload.id || nextReqId('fv_');
        const body = Object.assign({}, payload, { id: reqId });
        const bridge = root.FWWebEx && root.FWWebEx.TWebChannel;

        if (bridge && typeof bridge.send === 'function' && typeof bridge.onAdvplToJs === 'function') {
            return new Promise(function (resolve, reject) {
                let settled = false;
                let unsubscribe = function () {};
                const finish = function (err, data) {
                    if (settled) return;
                    settled = true;
                    clearTimeout(timer);
                    unsubscribe();
                    if (err) reject(err); else resolve(data);
                };
                unsubscribe = bridge.onAdvplToJs(function (codeType, codeContent) {
                    if (codeType !== replyEventName) return false;
                    let parsed;
                    try {
                        parsed = typeof codeContent === 'string' ? JSON.parse(codeContent) : codeContent;
                    } catch (e) {
                        return true;
                    }
                    if (!parsed || parsed.id !== reqId) return false;
                    finish(null, parsed);
                    return true;
                });
                const timer = setTimeout(function () {
                    finish(new Error('Timeout aguardando ' + replyEventName));
                }, timeout);
                Promise.resolve().then(function () {
                    if (!settled) return bridge.send(eventName, JSON.stringify(body));
                }).catch(function (err) {
                    finish(err);
                });
            });
        }

        return new Promise(function (resolve, reject) {
            const ws = root.twebchannel;
            if (!ws || typeof ws.jsToAdvpl !== 'function') {
                reject(new Error('twebchannel indisponivel'));
                return;
            }
            const prev = ws.advplToJs;
            let settled = false;
            const timer = setTimeout(function () {
                if (!settled) {
                    settled = true;
                    reject(new Error('Timeout aguardando ' + replyEventName));
                }
            }, timeout);
            ws.advplToJs = function (codeType, codeContent) {
                if (codeType === replyEventName) {
                    try {
                        const data = typeof codeContent === 'string' ? JSON.parse(codeContent) : codeContent;
                        if (data && data.id === reqId) {
                            if (!settled) {
                                settled = true;
                                clearTimeout(timer);
                                resolve(data);
                            }
                            return;
                        }
                    } catch (e) {
                        if (!settled) {
                            settled = true;
                            clearTimeout(timer);
                            reject(e);
                        }
                        return;
                    }
                }
                if (typeof prev === 'function') {
                    return prev(codeType, codeContent);
                }
            };
            ws.jsToAdvpl(eventName, JSON.stringify(body));
        });
    }

    function sanitizePictureString(picture) {
        let s = String(picture == null ? '' : picture).replace(/\u00A0/g, ' ').trim();
        if (!s) return '';
        if ((s.charAt(0) === "'" && s.charAt(s.length - 1) === "'") ||
            (s.charAt(0) === '"' && s.charAt(s.length - 1) === '"')) {
            s = s.slice(1, -1).trim();
        }
        if (/^E@/i.test(s)) {
            s = '@E' + s.slice(2);
        } else if (s === '!@') {
            s = '@!';
        } else if (/^@\s+E([9#.,\s]|$)/i.test(s)) {
            s = '@E ' + s.replace(/^@\s+E\s*/i, '');
        }
        return s;
    }

    function isNonPictureExpression(raw) {
        if (!raw) return true;
        if (/^(PesqPict|Pertence|NaoVazio)\s*\(/i.test(raw)) return true;
        if (/M->/i.test(raw)) return true;
        if (/^@(BMP|BMPS\d*|M|H|&|\*|")$/i.test(raw)) return true;
        if (/^[A-Za-z0-9]{2,}_[0-9]+$/.test(raw)) return true;
        if (/^(0|12|21|l|ZZ)$/.test(raw)) return true;
        if (raw.charAt(0) !== '@' && /[a-z]{2,}/.test(raw)) {
            if (!/[9#]/.test(raw)) return true;
        }
        return false;
    }

    function parsePicture(picture) {
        const raw = sanitizePictureString(picture);
        const res = {
            raw: raw,
            ignore: false,
            upper: false,
            rawStore: false,
            european: false,
            zeroBlank: false,
            clearOnKey: false,
            dateMask: false,
            leftJustify: false,
            parensPadded: false,
            parensCompact: false,
            creditSuffix: false,
            debitSuffix: false,
            onlyDigits: false,
            alphaOnly: false,
            alnumOnly: false,
            scrollWidth: 0,
            numSuffix: '',
            template: ''
        };
        if (!raw || isNonPictureExpression(raw)) {
            res.ignore = true;
            return res;
        }

        let rest = raw;
        if (rest.charAt(0) === '@') {
            while (rest.charAt(0) === '@') {
                rest = rest.slice(1);
            }
            if (!rest) {
                res.ignore = true;
                return res;
            }
            if (rest.charAt(0) === ' ') {
                rest = rest.trim();
            } else if (/^9(\s+|$)/.test(rest)) {
                res.onlyDigits = true;
                rest = rest.slice(1).trim();
            } else if (/^[0-9]/.test(rest)) {
                if (/^[0-9]+$/.test(rest) && rest.indexOf('9') < 0) {
                    res.ignore = true;
                    return res;
                }
                rest = rest.trim();
            } else if (/^X{2,}$/i.test(rest)) {
                rest = rest.toUpperCase();
            } else {
                let idx = 0;
                const len = rest.length;
                while (idx < len) {
                    const ch = rest.charAt(idx);
                    const up = ch.toUpperCase();
                    if (ch === ' ') {
                        while (idx < len && rest.charAt(idx) === ' ') idx++;
                        break;
                    }
                    if (up === '!') {
                        const nxt = idx + 1 < len ? rest.charAt(idx + 1) : '';
                        if (res.rawStore && (nxt === '.' || nxt === '/' || nxt === '-' || nxt === ':' || nxt === '!')) {
                            break;
                        }
                        if (res.upper && (nxt === '!' || nxt === '.' || nxt === '/' || nxt === '-' || nxt === ':')) {
                            break;
                        }
                        res.upper = true;
                        idx++;
                    } else if (up === 'R') {
                        res.rawStore = true;
                        idx++;
                    } else if (up === 'E') {
                        res.european = true;
                        idx++;
                    } else if (up === 'Z') {
                        res.zeroBlank = true;
                        idx++;
                    } else if (up === 'K') {
                        res.clearOnKey = true;
                        idx++;
                    } else if (up === 'D') {
                        res.dateMask = true;
                        idx++;
                        const dm = rest.slice(idx).match(/^(\d+)/);
                        if (dm) idx += dm[1].length;
                    } else if (up === 'B') {
                        res.leftJustify = true;
                        idx++;
                    } else if (ch === '(') {
                        res.parensPadded = true;
                        idx++;
                    } else if (ch === ')') {
                        res.parensCompact = true;
                        idx++;
                    } else if (up === 'C') {
                        res.creditSuffix = true;
                        idx++;
                    } else if (up === 'X') {
                        const restAfter = rest.slice(idx + 1);
                        if (/^X/i.test(restAfter)) {
                            break;
                        }
                        res.debitSuffix = true;
                        idx++;
                    } else if (up === 'A') {
                        const restAfter = rest.slice(idx + 1);
                        if (/^[AN9\-.\/]/i.test(restAfter)) {
                            break;
                        }
                        res.alphaOnly = true;
                        idx++;
                    } else if (up === 'N') {
                        const restAfter = rest.slice(idx + 1);
                        if (/^[AN9\-.\/]/i.test(restAfter)) {
                            break;
                        }
                        res.alnumOnly = true;
                        idx++;
                    } else if (up === 'S') {
                        idx++;
                        if (idx < len && rest.charAt(idx) === '!') {
                            res.upper = true;
                            idx++;
                        }
                        const sm = rest.slice(idx).match(/^(\d+)/);
                        if (sm) {
                            res.scrollWidth = Number(sm[1]) || 0;
                            idx += sm[1].length;
                        }
                        if (idx < len && rest.charAt(idx) === '!') {
                            res.upper = true;
                            idx++;
                        }
                    } else if (up === 'I') {
                        idx++;
                    } else if (ch === ']' || ch === "'") {
                        idx++;
                    } else if (/^[0-9]$/.test(ch) && res.upper && idx + 1 >= len) {
                        idx++;
                    } else {
                        break;
                    }
                }
                rest = rest.slice(idx).trim();
            }
        }

        if (res.european && rest) {
            const sufMatch = rest.match(/(\s*%\s*|\s+[a-zA-Z]{1,4})$/);
            if (sufMatch) {
                res.numSuffix = sufMatch[1];
                rest = rest.slice(0, rest.length - sufMatch[1].length).trim();
            }
        }

        res.template = rest;
        return res;
    }

    function isLikelyPicture(rawPic, fieldName) {
        if (!rawPic || rawPic === fieldName) return false;
        const spec = parsePicture(rawPic);
        return !spec.ignore;
    }

    function isMaskToken(ch) {
        return ch === '9' || ch === '#' || ch === 'A' || ch === 'N' || ch === 'X' || ch === '!' || ch === 'L' || ch === 'Y';
    }

    function matchMaskToken(ch, token) {
        if (token === '9') return /^[0-9]$/.test(ch);
        if (token === '#') return /^[0-9+\- ]$/.test(ch);
        if (token === 'A') return /^[A-Za-z]$/.test(ch);
        if (token === 'N') return /^[A-Za-z0-9]$/.test(ch);
        if (token === 'L') return /^[TFYNtfyn]$/.test(ch);
        if (token === 'Y') return /^[YNyn]$/.test(ch);
        if (token === '!' || token === 'X') return true;
        return false;
    }

    function applyTextTemplate(rawVal, spec) {
        let src = String(rawVal == null ? '' : rawVal);
        if (!spec || spec.ignore) return src;
        if (spec.upper) src = src.toUpperCase();
        let tpl = spec.template || '';
        if (!tpl && spec.dateMask) {
            tpl = '99/99/9999';
        }
        if (!tpl) {
            if (spec.onlyDigits) return src.replace(/[^0-9]/g, '');
            if (spec.alphaOnly) return src.replace(/[^A-Za-z ]/g, '');
            if (spec.alnumOnly) return src.replace(/[^A-Za-z0-9 ]/g, '');
            return src;
        }

        let out = '';
        let si = 0;
        for (let ti = 0; ti < tpl.length && si < src.length; ti++) {
            const tk = tpl.charAt(ti);
            if (isMaskToken(tk)) {
                while (si < src.length && !matchMaskToken(src.charAt(si), tk)) {
                    si++;
                }
                if (si < src.length) {
                    let c = src.charAt(si++);
                    if (tk === '!' || tk === 'L' || tk === 'Y' || spec.upper) c = c.toUpperCase();
                    out += c;
                }
            } else {
                out += tk;
                if (src.charAt(si) === tk) {
                    si++;
                }
            }
        }
        return out;
    }

    function stripTextTemplate(displayVal, spec) {
        let str = String(displayVal == null ? '' : displayVal);
        if (!spec || spec.ignore) return str;
        if (spec.upper) str = str.toUpperCase();
        const tpl = spec.template || '';
        if (!spec.rawStore || !tpl) return str;
        let out = '';
        for (let i = 0; i < tpl.length && i < str.length; i++) {
            const tk = tpl.charAt(i);
            const ch = str.charAt(i);
            if (isMaskToken(tk)) {
                out += (tk === '!' || spec.upper) ? ch.toUpperCase() : ch;
            }
        }
        return out;
    }

    function inferDecimalsFromTemplate(tpl, fallbackDec) {
        if (tpl) {
            const lastDot = tpl.lastIndexOf('.');
            const lastComma = tpl.lastIndexOf(',');
            const sepPos = Math.max(lastDot, lastComma);
            if (sepPos >= 0) {
                const after = tpl.slice(sepPos + 1).replace(/[^9#]/g, '');
                if (after.length > 0 && !(lastComma > lastDot && after.length === 3 && lastDot < 0)) {
                    return after.length;
                }
            }
            if (/[9#]/.test(tpl) && lastDot < 0) {
                return 0;
            }
        }
        return Number.isFinite(Number(fallbackDec)) ? Math.max(0, Number(fallbackDec)) : 2;
    }

    function parseNumericInput(raw, picture) {
        const str = String(raw == null ? '' : raw).trim();
        if (str === '') return 0;
        const spec = parsePicture(picture);
        const isDb = /\bDB\s*$/i.test(str);
        const isParenNeg = /^\(.*\)$/.test(str);
        const clean = str.replace(/[^0-9,.-]/g, '');
        if (!clean) return 0;
        const useBR = spec.european || (spec.template && /\.[0-99#]{3},[9#]+$/.test(spec.template));
        let num;
        if (useBR) {
            if (clean.indexOf(',') >= 0) {
                num = Number(clean.replace(/\./g, '').replace(',', '.'));
            } else {
                const dotParts = clean.split('.');
                if (dotParts.length > 2 || (dotParts.length === 2 && dotParts[1].length === 3)) {
                    num = Number(clean.replace(/\./g, ''));
                } else {
                    num = Number(clean);
                }
            }
        } else {
            num = Number(clean.replace(/,/g, ''));
        }
        if (!Number.isFinite(num)) return 0;
        if ((isDb || isParenNeg) && num > 0) num = -num;
        return num;
    }

    function formatNumericInput(val, picture, decimals) {
        const spec = parsePicture(picture);
        const num = typeof val === 'number' ? val : parseNumericInput(val, picture);
        if (spec.zeroBlank && num === 0) return '';
        const dec = (decimals !== undefined && decimals !== null && decimals !== '')
            ? Math.max(0, Number(decimals))
            : inferDecimalsFromTemplate(spec.template, 2);
        const useBR = spec.european || (spec.template && /\.[9#$*]{3},[9#]+$/.test(spec.template));
        const useParens = (spec.parensPadded || spec.parensCompact) && num < 0;
        const absNum = ((spec.debitSuffix || useParens) && num < 0) ? Math.abs(num) : num;
        let formatted;
        if (useBR) {
            try {
                formatted = new Intl.NumberFormat('pt-BR', {
                    minimumFractionDigits: dec,
                    maximumFractionDigits: dec
                }).format(absNum);
            } catch (e) {
                const fixed = absNum.toFixed(dec);
                const parts = fixed.split('.');
                parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
                formatted = parts.length > 1 ? parts[0] + ',' + parts[1] : parts[0];
            }
        } else if (spec.template && (spec.template.indexOf(',') >= 0 || spec.template.indexOf('.') >= 0)) {
            const fixed = absNum.toFixed(dec);
            const parts = fixed.split('.');
            if (spec.template.indexOf(',') >= 0) {
                parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
            }
            formatted = parts.length > 1 ? parts[0] + '.' + parts[1] : parts[0];
        } else {
            formatted = String(absNum);
        }
        if (spec.template && (spec.template.charAt(0) === '$' || spec.template.charAt(0) === '*')) {
            const fillChar = spec.template.charAt(0);
            const targetLen = spec.template.length;
            if (formatted.length < targetLen) {
                formatted = fillChar.repeat(targetLen - formatted.length) + formatted;
            }
        }
        if (useParens) {
            if (spec.parensPadded && spec.template && formatted.length < spec.template.length) {
                formatted = '(' + ' '.repeat(spec.template.length - formatted.length) + formatted + ')';
            } else {
                formatted = '(' + formatted + ')';
            }
        }
        if (spec.numSuffix) {
            formatted += spec.numSuffix;
        }
        if (spec.creditSuffix && num > 0) {
            formatted += ' CR';
        } else if (spec.debitSuffix && num < 0) {
            formatted += ' DB';
        }
        return formatted;
    }

    function formatByPicture(val, ftype, picture, decimals) {
        const t = String(ftype || 'C').toUpperCase();
        if (t === 'N') {
            return formatNumericInput(val, picture, decimals);
        }
        const spec = parsePicture(picture);
        return applyTextTemplate(val, spec);
    }

    function unformatByPicture(raw, ftype, picture) {
        const t = String(ftype || 'C').toUpperCase();
        if (t === 'N') {
            return parseNumericInput(raw, picture);
        }
        const spec = parsePicture(picture);
        return stripTextTemplate(raw, spec);
    }

    function collectValues(formEl) {
        const values = {};
        if (!formEl || !formEl.querySelectorAll) {
            return values;
        }
        formEl.querySelectorAll('[data-fwwebex-fv-field]').forEach(function (el) {
            const name = el.getAttribute('data-fwwebex-fv-field');
            const ftype = (el.getAttribute('data-fwwebex-fv-type') || 'C').toUpperCase();
            if (!name) return;
            if (el.type === 'checkbox') {
                values[name] = !!el.checked;
            } else {
                const rawPic = el.getAttribute ? el.getAttribute('data-fwwebex-fv-picture') : '';
                const pic = isLikelyPicture(rawPic, name) ? rawPic : '';
                if (ftype === 'N') {
                    values[name] = parseNumericInput(el.value, pic);
                } else if (pic) {
                    values[name] = unformatByPicture(el.value, ftype, pic);
                } else {
                    values[name] = el.value;
                }
            }
        });
        return values;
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

    function ensureMessageCenter() {
        root.FWWebEx = root.FWWebEx || {};
        if (root.FWWebEx.MessageCenter && typeof root.FWWebEx.MessageCenter.push === 'function') {
            return root.FWWebEx.MessageCenter;
        }
        const messages = [];
        let seq = 0;
        let activeFilter = 'all';
        let focusId = null;
        const DESKTOP_PREF_KEY = 'fwwebex.msgcenter.desktop';

        function isDesktopSupported() {
            if (!root || typeof root.Notification !== 'function') return false;
            if (root.isSecureContext === false) return false;
            return true;
        }

        function getDesktopPref() {
            try {
                return !!(root.localStorage && root.localStorage.getItem(DESKTOP_PREF_KEY) === '1');
            } catch (e) {
                return false;
            }
        }

        function setDesktopPref(on) {
            try {
                if (root.localStorage) {
                    root.localStorage.setItem(DESKTOP_PREF_KEY, on ? '1' : '0');
                }
            } catch (e) {}
        }

        function isDesktopEnabled() {
            return isDesktopSupported() && root.Notification.permission === 'granted' && getDesktopPref();
        }

        function notifyDesktop(rec, opts) {
            if (!rec || !isDesktopEnabled()) return null;
            const force = !!(opts && opts.forceDesktop);
            const doc = root.document;
            const isHidden = !!(doc && (doc.hidden === true || doc.visibilityState === 'hidden'));
            if (!force && !isHidden) return null;
            const typeLabels = { danger: 'Erro', warning: 'Aviso', success: 'Sucesso', info: 'Info' };
            const prefix = typeLabels[rec.type] || 'Mensagem';
            const title = 'FWWebEx - ' + prefix + (rec.source ? (' (' + rec.source + ')') : '');
            const body = rec.message.length > 180 ? (rec.message.slice(0, 177) + '...') : rec.message;
            try {
                const n = new root.Notification(title, {
                    body: body,
                    tag: 'fwwebex-msg-' + rec.id
                });
                n.onclick = function () {
                    try { if (typeof root.focus === 'function') root.focus(); } catch (e) {}
                    try { api.open(rec.id); } catch (e) {}
                    try { if (typeof n.close === 'function') n.close(); } catch (e) {}
                };
                return n;
            } catch (e) {
                return null;
            }
        }

        function refreshDrawerIfOpen() {
            const doc = root.document;
            const drawer = doc && doc.getElementById ? doc.getElementById('fwwebex-msgcenter-drawer') : null;
            if (drawer) renderDrawer();
        }

        function toggleDesktopNotifications() {
            if (!isDesktopSupported()) return Promise.resolve(false);
            if (isDesktopEnabled()) {
                setDesktopPref(false);
                refreshDrawerIfOpen();
                return Promise.resolve(false);
            }
            if (root.Notification.permission === 'granted') {
                setDesktopPref(true);
                refreshDrawerIfOpen();
                return Promise.resolve(true);
            }
            if (root.Notification.permission === 'denied') {
                setDesktopPref(false);
                refreshDrawerIfOpen();
                return Promise.resolve(false);
            }
            try {
                const req = root.Notification.requestPermission();
                return Promise.resolve(req).then(function (perm) {
                    const ok = (perm === 'granted');
                    setDesktopPref(ok);
                    refreshDrawerIfOpen();
                    if (ok) {
                        try {
                            new root.Notification('FWWebEx - Alertas OS', {
                                body: 'Notificacoes do sistema ativadas para alertas em segundo plano.'
                            });
                        } catch (e) {}
                    }
                    return ok;
                }).catch(function () {
                    setDesktopPref(false);
                    refreshDrawerIfOpen();
                    return false;
                });
            } catch (e) {
                return Promise.resolve(false);
            }
        }

        function escHtml(s) { if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(s);
            return String(s == null ? '' : s)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }

        function nowTime() {
            const d = new Date();
            const p = function (n) { return n < 10 ? ('0' + n) : String(n); };
            return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
        }

        const FAB_POS_KEY = 'fwwebex.msgcenter.fabpos';

        function clampFabPos(fab, left, top) {
            const vw = Number(root.innerWidth || 1280);
            const vh = Number(root.innerHeight || 720);
            const rect = (fab && fab.getBoundingClientRect) ? fab.getBoundingClientRect() : { width: 140, height: 34 };
            const w = rect.width || 140;
            const h = rect.height || 34;
            const maxL = Math.max(8, vw - w - 8);
            const maxT = Math.max(8, vh - h - 8);
            return {
                left: Math.min(Math.max(8, Math.round(left)), maxL),
                top: Math.min(Math.max(8, Math.round(top)), maxT)
            };
        }

        function applyFabPos(fab, left, top) {
            const pos = clampFabPos(fab, left, top);
            fab.style.left = pos.left + 'px';
            fab.style.top = pos.top + 'px';
            fab.style.right = 'auto';
            fab.style.bottom = 'auto';
            return pos;
        }

        function loadFabPos() {
            try {
                const raw = root.localStorage ? root.localStorage.getItem(FAB_POS_KEY) : null;
                if (!raw) return null;
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed.left === 'number' && typeof parsed.top === 'number') {
                    return parsed;
                }
            } catch (e) {}
            return null;
        }

        function saveFabPos(pos) {
            try {
                if (root.localStorage && pos) {
                    root.localStorage.setItem(FAB_POS_KEY, JSON.stringify({ left: pos.left, top: pos.top }));
                }
            } catch (e) {}
        }

        function bindFabDrag(fab) {
            if (!fab || !fab.addEventListener || fab.__fwwebexDragBound) return;
            fab.__fwwebexDragBound = true;
            let dragging = false;
            let moved = false;
            let startX = 0;
            let startY = 0;
            let origLeft = 0;
            let origTop = 0;
            let lastPos = null;

            function getPoint(ev) {
                if (ev && ev.touches && ev.touches.length) return { x: ev.touches[0].clientX, y: ev.touches[0].clientY };
                return { x: ev ? ev.clientX : 0, y: ev ? ev.clientY : 0 };
            }

            function onStart(ev) {
                if (ev && ev.type === 'mousedown' && ev.button !== 0) return;
                const pt = getPoint(ev);
                const rect = fab.getBoundingClientRect ? fab.getBoundingClientRect() : { left: 18, top: 18 };
                dragging = true;
                moved = false;
                startX = pt.x;
                startY = pt.y;
                origLeft = rect.left;
                origTop = rect.top;
                fab.style.cursor = 'grabbing';
            }

            function onMove(ev) {
                if (!dragging) return;
                const pt = getPoint(ev);
                const dx = pt.x - startX;
                const dy = pt.y - startY;
                if (!moved && Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
                moved = true;
                if (ev && ev.preventDefault) ev.preventDefault();
                lastPos = applyFabPos(fab, origLeft + dx, origTop + dy);
            }

            function onEnd() {
                if (!dragging) return;
                dragging = false;
                fab.style.cursor = 'grab';
                if (moved) {
                    fab.__fwwebexJustDragged = true;
                    if (lastPos) saveFabPos(lastPos);
                }
            }

            fab.addEventListener('mousedown', onStart);
            fab.addEventListener('touchstart', onStart, { passive: true });
            if (root.addEventListener) {
                root.addEventListener('mousemove', onMove);
                root.addEventListener('mouseup', onEnd);
                root.addEventListener('touchmove', onMove, { passive: false });
                root.addEventListener('touchend', onEnd);
                root.addEventListener('resize', function () {
                    const saved = loadFabPos();
                    if (saved && fab.parentNode) applyFabPos(fab, saved.left, saved.top);
                });
            }
        }

        function updateFab() {
            const doc = root.document;
            try {
                if (doc && typeof doc.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
                    doc.dispatchEvent(new CustomEvent('fwwebex:msgcenter:change', { detail: { count: messages.length } }));
                }
            } catch (e) { /* ignora em ambiente sem CustomEvent */ }
            if (!doc || !doc.body || !doc.createElement) return;
            let fab = doc.getElementById ? doc.getElementById('fwwebex-msgcenter-fab') : null;
            if (!messages.length) {
                if (fab && fab.parentNode) fab.parentNode.removeChild(fab);
                return;
            }
            const thFab = resolveMsgTheme(doc);
            if (!fab) {
                fab = doc.createElement('button');
                fab.id = 'fwwebex-msgcenter-fab';
                fab.type = 'button';
                fab.setAttribute('aria-label', 'Abrir Central de Mensagens');
                fab.setAttribute('title', 'Clique para abrir | Arraste para mover');
                fab.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:2180;display:inline-flex;align-items:center;gap:7px;padding:7px 13px;border-radius:999px;border:1px solid ' + thFab.border + ';background:' + thFab.surfaceBg + ';color:' + thFab.text + ';font-size:12px;font-weight:600;box-shadow:' + thFab.fabShadow + ';cursor:grab;user-select:none;touch-action:none;';
                if (fab.addEventListener) {
                    fab.addEventListener('click', function () {
                        if (fab.__fwwebexJustDragged) {
                            fab.__fwwebexJustDragged = false;
                            return;
                        }
                        api.open(null);
                    });
                }
                doc.body.appendChild(fab);
                bindFabDrag(fab);
                const saved = loadFabPos();
                if (saved) applyFabPos(fab, saved.left, saved.top);
            } else {
                fab.style.background = thFab.surfaceBg;
                fab.style.color = thFab.text;
                fab.style.borderColor = thFab.border;
                fab.style.boxShadow = thFab.fabShadow;
            }
            const hasDanger = messages.some(function (m) { return m.type === 'danger'; });
            const hasWarn = messages.some(function (m) { return m.type === 'warning'; });
            const dotColor = hasDanger ? '#ef4444' : (hasWarn ? '#f59e0b' : '#3b82f6');
            fab.innerHTML = '<span style="color:' + thFab.muted + ';font-size:12px;line-height:1;letter-spacing:-1px;" aria-hidden="true">&#x22EE;</span>'
                + '<span style="width:8px;height:8px;border-radius:50%;background:' + dotColor + ';display:inline-block;"></span>'
                + '<span>Mensagens</span>'
                + '<span style="background:' + thFab.pillBg + ';padding:1px 7px;border-radius:999px;font-size:11px;">' + messages.length + '</span>';
        }

        function resolveMsgTheme(doc) {
            let isLight = false;
            try {
                const htmlEl = doc && doc.documentElement;
                const bodyEl = doc && doc.body;
                const bsTheme = String(
                    (htmlEl && htmlEl.getAttribute && htmlEl.getAttribute('data-bs-theme')) ||
                    (bodyEl && bodyEl.getAttribute && bodyEl.getAttribute('data-bs-theme')) || ''
                ).toLowerCase();
                const fwTheme = String(
                    (htmlEl && htmlEl.getAttribute && htmlEl.getAttribute('data-fwwebex-theme')) ||
                    (bodyEl && bodyEl.getAttribute && bodyEl.getAttribute('data-fwwebex-theme')) || ''
                ).toLowerCase();
                if (bsTheme === 'light' || fwTheme === 'light' || fwTheme === 'sunset' || fwTheme === 'poui' || fwTheme === 'totvs') {
                    isLight = true;
                } else if (bsTheme === 'dark' || fwTheme === 'dark') {
                    isLight = false;
                } else if (root.getComputedStyle && bodyEl) {
                    const bg = String(root.getComputedStyle(bodyEl).backgroundColor || '');
                    const m = bg.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
                    if (m) {
                        const lum = (0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3]));
                        isLight = (lum > 140);
                    }
                }
            } catch (_e) {}
            if (isLight) {
                return {
                    isLight: true,
                    drawerBg: 'var(--bs-body-bg, #ffffff)',
                    surfaceBg: 'var(--bs-tertiary-bg, #f8fafc)',
                    cardBg: 'var(--bs-body-bg, #ffffff)',
                    btnBg: 'var(--bs-tertiary-bg, #f1f5f9)',
                    preBg: 'var(--bs-secondary-bg, #f1f5f9)',
                    pillBg: 'rgba(15,23,42,0.08)',
                    text: 'var(--bs-body-color, #1e293b)',
                    textStrong: 'var(--bs-emphasis-color, #0f172a)',
                    preText: 'var(--bs-body-color, #334155)',
                    muted: 'var(--bs-secondary-color, #64748b)',
                    border: 'var(--bs-border-color, #cbd5e1)',
                    borderSoft: 'var(--bs-border-color-translucent, #e2e8f0)',
                    link: 'var(--bs-primary, #0d6efd)',
                    activeBorder: 'var(--bs-primary, #0d6efd)',
                    activeBg: 'var(--bs-primary, #0d6efd)',
                    activeFg: '#ffffff',
                    drawerShadow: '-12px 0 32px rgba(15,23,42,0.18)',
                    fabShadow: '0 8px 24px rgba(15,23,42,0.16)',
                    desktopOnBorder: '#16a34a',
                    desktopOnBg: '#dcfce7',
                    desktopOnFg: '#166534',
                    badges: {
                        danger:  { bg: '#fee2e2', fg: '#991b1b', lbl: 'Erro' },
                        warning: { bg: '#fef3c7', fg: '#92400e', lbl: 'Aviso' },
                        success: { bg: '#dcfce7', fg: '#166534', lbl: 'Sucesso' },
                        info:    { bg: '#dbeafe', fg: '#1e40af', lbl: 'Info' }
                    }
                };
            }
            return {
                isLight: false,
                drawerBg: 'var(--bs-body-bg, #0d1117)',
                surfaceBg: 'var(--bs-tertiary-bg, #161b22)',
                cardBg: 'var(--bs-tertiary-bg, #161b22)',
                btnBg: 'var(--bs-secondary-bg, #21262d)',
                preBg: 'var(--bs-body-bg, #0d1117)',
                pillBg: 'rgba(148,163,184,0.22)',
                text: 'var(--bs-body-color, #e6edf3)',
                textStrong: 'var(--bs-emphasis-color, #f0f6fc)',
                preText: 'var(--bs-body-color, #cbd5e1)',
                muted: 'var(--bs-secondary-color, #8b949e)',
                border: 'var(--bs-border-color, #30363d)',
                borderSoft: 'var(--bs-border-color-translucent, #21262d)',
                link: 'var(--bs-link-color, #93c5fd)',
                activeBorder: 'var(--bs-primary, #3b82f6)',
                activeBg: 'var(--bs-primary, #1d4ed8)',
                activeFg: '#ffffff',
                drawerShadow: '-12px 0 32px rgba(0,0,0,0.6)',
                fabShadow: '0 8px 24px rgba(0,0,0,0.45)',
                desktopOnBorder: '#15803d',
                desktopOnBg: '#064e3b',
                desktopOnFg: '#a7f3d0',
                badges: {
                    danger:  { bg: '#7f1d1d', fg: '#fecaca', lbl: 'Erro' },
                    warning: { bg: '#78350f', fg: '#fde68a', lbl: 'Aviso' },
                    success: { bg: '#064e3b', fg: '#a7f3d0', lbl: 'Sucesso' },
                    info:    { bg: '#1e3a8a', fg: '#bfdbfe', lbl: 'Info' }
                }
            };
        }

        function renderDrawer() {
            const doc = root.document;
            if (!doc || !doc.body || !doc.createElement) return null;
            const th = resolveMsgTheme(doc);
            let drawer = doc.getElementById ? doc.getElementById('fwwebex-msgcenter-drawer') : null;
            if (!drawer) {
                drawer = doc.createElement('div');
                drawer.id = 'fwwebex-msgcenter-drawer';
                drawer.setAttribute('role', 'dialog');
                drawer.setAttribute('aria-label', 'Central de Mensagens');
                doc.body.appendChild(drawer);
            }
            drawer.style.cssText = 'position:fixed;top:0;right:0;width:480px;max-width:94vw;height:100vh;z-index:2200;background:' + th.drawerBg + ';color:' + th.text + ';border-left:1px solid ' + th.border + ';box-shadow:' + th.drawerShadow + ';display:flex;flex-direction:column;font-size:13px;';
            const filtered = messages.filter(function (m) {
                if (activeFilter === 'all') return true;
                return m.type === activeFilter;
            });
            const badgeMap = th.badges;
            const filterBtns = [
                { k: 'all', lbl: 'Todas (' + messages.length + ')' },
                { k: 'danger', lbl: 'Erros' },
                { k: 'warning', lbl: 'Avisos' },
                { k: 'info', lbl: 'Info' }
            ].map(function (f) {
                const act = (activeFilter === f.k);
                return '<button type="button" data-mc-filter="' + f.k + '" style="padding:3px 9px;border-radius:999px;border:1px solid ' + (act ? th.activeBorder : th.border) + ';background:' + (act ? th.activeBg : th.btnBg) + ';color:' + (act ? th.activeFg : th.text) + ';font-size:11px;cursor:pointer;">' + f.lbl + '</button>';
            }).join('');

            const cardsHtml = filtered.length ? filtered.map(function (m) {
                const b = badgeMap[m.type] || badgeMap.info;
                const isOpen = (focusId === m.id) || (focusId === null && filtered[0] && filtered[0].id === m.id && !!m.details);
                let detHtml = '';
                if (m.details) {
                    detHtml = '<details ' + (isOpen ? 'open' : '') + ' style="margin-top:8px;">'
                        + '<summary style="cursor:pointer;color:' + th.link + ';font-size:11.5px;user-select:none;">Detalhamento completo (Log)</summary>'
                        + '<div style="margin-top:6px;display:flex;justify-content:flex-end;">'
                        + '<button type="button" data-mc-copy="' + m.id + '" style="padding:2px 8px;border-radius:4px;border:1px solid ' + th.border + ';background:' + th.btnBg + ';color:' + th.text + ';font-size:11px;cursor:pointer;">Copiar log</button>'
                        + '</div>'
                        + '<pre style="margin:6px 0 0 0;padding:8px;background:' + th.preBg + ';border:1px solid ' + th.border + ';border-radius:4px;color:' + th.preText + ';font-size:11px;line-height:1.45;max-height:260px;overflow:auto;white-space:pre-wrap;word-break:break-word;">' + escHtml(m.details) + '</pre>'
                        + '</details>';
                }
                return '<div style="padding:10px 12px;margin-bottom:8px;background:' + th.cardBg + ';border:1px solid ' + (focusId === m.id ? '#f59e0b' : th.border) + ';border-radius:6px;">'
                    + '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:5px;">'
                    + '<div style="display:flex;align-items:center;gap:6px;">'
                    + '<span style="background:' + b.bg + ';color:' + b.fg + ';padding:1px 7px;border-radius:4px;font-size:10.5px;font-weight:700;">' + b.lbl + '</span>'
                    + (m.source ? '<span style="color:' + th.muted + ';font-size:11px;font-family:monospace;">' + escHtml(m.source) + '</span>' : '')
                    + '</div>'
                    + '<span style="color:' + th.muted + ';font-size:11px;">' + escHtml(m.time) + '</span>'
                    + '</div>'
                    + '<div style="color:' + th.textStrong + ';font-size:12.5px;line-height:1.4;word-break:break-word;">' + escHtml(m.message) + '</div>'
                    + detHtml
                    + '</div>';
            }).join('') : '<div style="padding:24px;text-align:center;color:' + th.muted + ';">Nenhuma mensagem nesta categoria.</div>';

            let desktopBtnHtml = '';
            if (isDesktopSupported()) {
                const dOn = isDesktopEnabled();
                const dDenied = (root.Notification.permission === 'denied');
                const dStyle = dOn
                    ? 'padding:3px 9px;border-radius:4px;border:1px solid ' + th.desktopOnBorder + ';background:' + th.desktopOnBg + ';color:' + th.desktopOnFg + ';font-size:11px;font-weight:600;cursor:pointer;'
                    : (dDenied
                        ? 'padding:3px 9px;border-radius:4px;border:1px solid ' + th.border + ';background:' + th.btnBg + ';color:' + th.muted + ';font-size:11px;cursor:not-allowed;opacity:0.7;'
                        : 'padding:3px 9px;border-radius:4px;border:1px solid ' + th.border + ';background:' + th.btnBg + ';color:' + th.text + ';font-size:11px;cursor:pointer;');
                const dLbl = dOn ? 'Alertas OS: ON' : (dDenied ? 'Alertas OS: Bloq.' : 'Alertas OS: OFF');
                const dTitle = dOn
                    ? 'Desativar notificacoes do sistema (Windows/OS)'
                    : (dDenied
                        ? 'Notificacoes bloqueadas nas configuracoes do navegador'
                        : 'Ativar notificacoes do sistema quando a janela estiver em segundo plano');
                desktopBtnHtml = '<button type="button" data-mc-desktop="true" style="' + dStyle + '" title="' + dTitle + '">' + dLbl + '</button>';
            }

            drawer.innerHTML =
                '<div style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;background:' + th.surfaceBg + ';border-bottom:1px solid ' + th.border + ';">'
                + '<span style="font-weight:700;font-size:14px;color:' + th.textStrong + ';">Central de Mensagens</span>'
                + '<div style="display:flex;align-items:center;gap:6px;">'
                + desktopBtnHtml
                + '<button type="button" data-mc-clear="true" style="padding:3px 9px;border-radius:4px;border:1px solid ' + th.border + ';background:' + th.btnBg + ';color:' + th.text + ';font-size:11.5px;cursor:pointer;">Limpar</button>'
                + '<button type="button" data-mc-close="true" style="padding:3px 9px;border-radius:4px;border:1px solid ' + th.border + ';background:' + th.btnBg + ';color:' + th.text + ';font-size:13px;cursor:pointer;" title="Fechar (Esc)">&times;</button>'
                + '</div></div>'
                + '<div style="display:flex;flex-wrap:wrap;gap:6px;padding:8px 14px;background:' + th.drawerBg + ';border-bottom:1px solid ' + th.borderSoft + ';">' + filterBtns + '</div>'
                + '<div style="flex:1;overflow-y:auto;padding:12px 14px;">' + cardsHtml + '</div>';

            if (drawer.querySelectorAll) {
                drawer.querySelectorAll('[data-mc-filter]').forEach(function (b) {
                    if (b.addEventListener) {
                        b.addEventListener('click', function () {
                            activeFilter = b.getAttribute('data-mc-filter') || 'all';
                            renderDrawer();
                        });
                    }
                });
                drawer.querySelectorAll('[data-mc-copy]').forEach(function (b) {
                    if (b.addEventListener) {
                        b.addEventListener('click', function () {
                            const id = Number(b.getAttribute('data-mc-copy'));
                            const item = messages.find(function (x) { return x.id === id; });
                            if (item && root.navigator && root.navigator.clipboard && root.navigator.clipboard.writeText) {
                                root.navigator.clipboard.writeText(item.details || item.message).catch(function () {});
                            }
                            b.textContent = 'Copiado!';
                            setTimeout(function () { b.textContent = 'Copiar log'; }, 1800);
                        });
                    }
                });
            }
            const btnDesktop = drawer.querySelector ? drawer.querySelector('[data-mc-desktop]') : null;
            if (btnDesktop && btnDesktop.addEventListener) {
                btnDesktop.addEventListener('click', function () { api.toggleDesktopNotifications(); });
            }
            const btnClear = drawer.querySelector ? drawer.querySelector('[data-mc-clear]') : null;
            if (btnClear && btnClear.addEventListener) {
                btnClear.addEventListener('click', function () { api.clear(); });
            }
            const btnClose = drawer.querySelector ? drawer.querySelector('[data-mc-close]') : null;
            if (btnClose && btnClose.addEventListener) {
                btnClose.addEventListener('click', function () { api.close(); });
            }
            return drawer;
        }

        const api = {
            push: function (entry) {
                if (!entry || !entry.message) return null;
                const rec = {
                    id: ++seq,
                    type: (entry.type === 'danger' || entry.type === 'warning' || entry.type === 'success' || entry.type === 'info') ? entry.type : 'info',
                    message: String(entry.message),
                    details: entry.details ? String(entry.details) : '',
                    source: entry.source ? String(entry.source) : '',
                    time: nowTime()
                };
                messages.unshift(rec);
                if (messages.length > 50) messages.length = 50;
                updateFab();
                notifyDesktop(rec, entry);
                return rec;
            },
            open: function (id) {
                focusId = (id != null) ? Number(id) : null;
                activeFilter = 'all';
                return renderDrawer();
            },
            close: function () {
                const doc = root.document;
                const drawer = doc && doc.getElementById ? doc.getElementById('fwwebex-msgcenter-drawer') : null;
                if (drawer && drawer.parentNode) drawer.parentNode.removeChild(drawer);
                focusId = null;
            },
            clear: function () {
                messages.length = 0;
                api.close();
                updateFab();
            },
            getMessages: function () {
                return messages.slice();
            },
            isDesktopSupported: isDesktopSupported,
            isDesktopEnabled: isDesktopEnabled,
            toggleDesktopNotifications: toggleDesktopNotifications
        };
        root.FWWebEx.MessageCenter = api;
        return api;
    }

    function showFeedback(formId, message, type, opts) {
        const doc = root.document;
        if (!doc || !message) return false;
        const o = opts || {};
        const host = doc.getElementById ? doc.getElementById(formId) : null;
        const mode = String(o.feedbackMode || (host && host.getAttribute ? (host.getAttribute('data-fwwebex-fv-feedback-mode') || 'HEADER') : 'HEADER')).toUpperCase();
        const bsType = (type === 'danger' || type === 'warning' || type === 'success' || type === 'info') ? type : 'info';
        const detailsText = o.details ? String(o.details) : '';
        const msgCenter = ensureMessageCenter();
        const rec = msgCenter.push({
            type: bsType,
            message: message,
            details: detailsText,
            source: o.source || formId || '',
            forceDesktop: !!o.forceDesktop
        });
        if (o.openMessageCenter && rec) {
            msgCenter.open(rec.id);
        }
        if (mode === 'NONE') return false;
        if (mode === 'POPUP') {
            if (typeof root.FWWebExAlert === 'function') {
                root.FWWebExAlert(message, bsType === 'danger' ? 'Erro' : (bsType === 'success' ? 'Sucesso' : 'Aviso'), bsType, { dismissible: true });
                return true;
            }
            if (typeof root.alert === 'function') {
                root.alert(message);
                return true;
            }
        }
        const toastEnabledAttr = host && host.getAttribute ? host.getAttribute('data-fwwebex-toast-enabled') : null;
        const toastAllowed = (o.toastEnabled !== undefined) ? !!o.toastEnabled : (toastEnabledAttr !== 'false');
        if (mode === 'TOAST' || toastAllowed) {
            const toastApi = ensureToastEngine();
            const toastPos = o.toastPosition || (host && host.getAttribute && host.getAttribute('data-fwwebex-toast-pos')) || 'top-center';
            const toastDurAttr = host && host.getAttribute ? host.getAttribute('data-fwwebex-toast-duration') : null;
            const toastDur = (o.toastDuration !== undefined && o.toastDuration !== null && o.toastDuration !== '')
                ? Number(o.toastDuration)
                : ((toastDurAttr !== null && toastDurAttr !== '') ? Number(toastDurAttr) : 5000);
            toastApi.show(message, { type: bsType, position: toastPos, duration: toastDur });
            if (mode === 'TOAST') return true;
        }
        const slot = doc.getElementById ? doc.getElementById(formId + '_feedback') : null;
        if (slot) {
            const detBtn = (detailsText && rec)
                ? ('<button type="button" class="btn btn-sm btn-outline-light py-0 px-2 flex-shrink-0" data-fwwebex-open-msg="' + rec.id + '">Ver detalhes</button>')
                : '';
            slot.innerHTML = '<div class="alert alert-' + bsType + ' fade show d-flex align-items-center justify-content-between gap-2 py-2 px-3 mb-0 small" role="alert">'
                + '<span class="flex-grow-1">' + String(message).replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</span>'
                + '<div class="d-flex align-items-center gap-2 flex-shrink-0">' + detBtn
                + '<button type="button" class="btn-close flex-shrink-0" style="width:0.65em;height:0.65em;padding:0.25rem;" data-bs-dismiss="alert" aria-label="Fechar"></button></div></div>';
            const btnDet = slot.querySelector ? slot.querySelector('[data-fwwebex-open-msg]') : null;
            if (btnDet && btnDet.addEventListener && rec) {
                btnDet.addEventListener('click', function () {
                    msgCenter.open(rec.id);
                });
            }
            return true;
        }
        return toastAllowed;
    }

    function applyFieldValidation(inputEl, valid, message) {
        if (!inputEl || !inputEl.classList) return;
        const doc = root.document;
        const fb = doc && doc.getElementById ? doc.getElementById(inputEl.id + '_fb') : null;
        if (valid) {
            inputEl.classList.remove('is-invalid');
            inputEl.classList.add('is-valid');
            if (fb) fb.textContent = '';
        } else {
            inputEl.classList.remove('is-valid');
            inputEl.classList.add('is-invalid');
            if (fb) fb.textContent = message || 'Valor invalido.';
        }
    }

    function bind(formId) {
        const doc = root.document;
        if (!doc || !doc.getElementById) return false;
        const host = doc.getElementById(formId);
        if (!host || host.__fwwebexFvBound) return false;
        host.__fwwebexFvBound = true;

        host.querySelectorAll('[data-fwwebex-fv-picture]').forEach(function (el) {
            const pic = el.getAttribute('data-fwwebex-fv-picture') || '';
            const ftype = (el.getAttribute('data-fwwebex-fv-type') || 'C').toUpperCase();
            const dec = el.getAttribute('data-fwwebex-fv-decimals');
            const spec = parsePicture(pic);
            if (spec.ignore) return;
            if (spec.scrollWidth > 0 && el.style) {
                el.style.maxWidth = (spec.scrollWidth + 2) + 'ch';
            }
            if (spec.leftJustify && el.classList) {
                el.classList.remove('text-end');
                el.classList.add('text-start');
            }
            if (el.value != null && String(el.value).trim() !== '') {
                el.value = formatByPicture(el.value, ftype, pic, dec);
            }
            if (spec.clearOnKey) {
                el.addEventListener('focus', function () {
                    if (typeof el.select === 'function') el.select();
                });
            }
            const hasTextRule = (spec.upper || spec.template || spec.onlyDigits || spec.alphaOnly || spec.alnumOnly || spec.dateMask);
            if (ftype !== 'N' && hasTextRule) {
                el.addEventListener('input', function () {
                    const formatted = applyTextTemplate(el.value, spec);
                    if (el.value !== formatted) el.value = formatted;
                });
            }
            el.addEventListener('blur', function () {
                if (ftype === 'N') {
                    if (String(el.value || '').trim() !== '') {
                        el.value = formatNumericInput(el.value, pic, dec);
                    }
                } else if (hasTextRule) {
                    el.value = applyTextTemplate(el.value, spec);
                }
            });
        });

        host.querySelectorAll('[data-fwwebex-fv-field]').forEach(function (el) {
            const clearInvalid = function () {
                if (el.classList && el.classList.contains('is-invalid')) {
                    el.classList.remove('is-invalid');
                    const fb = doc && doc.getElementById ? doc.getElementById(el.id + '_fb') : null;
                    if (fb) fb.textContent = '';
                }
            };
            if (typeof el.addEventListener === 'function') {
                el.addEventListener('input', clearInvalid);
                el.addEventListener('change', clearInvalid);
            }
        });

        host.querySelectorAll('[data-fwwebex-fv-collapse-btn="true"]').forEach(function (btn) {
            const sel = btn.getAttribute('data-bs-target');
            const target = sel && doc.querySelector ? doc.querySelector(sel) : null;
            if (!target) return;
            target.addEventListener('shown.bs.collapse', function (ev) {
                if (ev && ev.target !== target) return;
                btn.textContent = '-';
                btn.setAttribute('aria-expanded', 'true');
            });
            target.addEventListener('hidden.bs.collapse', function (ev) {
                if (ev && ev.target !== target) return;
                btn.textContent = '+';
                btn.setAttribute('aria-expanded', 'false');
            });
        });

        host.querySelectorAll('[data-fwwebex-fv-valid="true"]').forEach(function (el) {
            const runValid = function (force) {
                const field = el.getAttribute('data-fwwebex-fv-field');
                const ftype = (el.getAttribute('data-fwwebex-fv-type') || 'C').toUpperCase();
                const pic = el.getAttribute ? el.getAttribute('data-fwwebex-fv-picture') : '';
                const val = el.type === 'checkbox' ? !!el.checked : (ftype === 'N' ? parseNumericInput(el.value, pic) : el.value);
                const sig = String(val);
                if (!force && el.__fwwebexLastValidSig === sig && el.__fwwebexLastValidOk === true) {
                    return;
                }
                el.__fwwebexLastValidSig = sig;
                sendEvent('FWWEBEX_FORMVIEW_VALID', 'FWWEBEX_FORMVIEW_VALID_RESULT', {
                    targetId: formId,
                    field: field,
                    value: val,
                    values: collectValues(host)
                }).then(function (res) {
                    const isValid = !!(res && res.valid);
                    el.__fwwebexLastValidOk = isValid;
                    applyFieldValidation(el, isValid, res && res.message);
                    if (res && res.fieldStates) { applyFieldStates(formId, res.fieldStates); }
                }).catch(function () {});
            };
            if (typeof el.addEventListener === 'function') {
                el.addEventListener('change', function () { runValid(true); });
                el.addEventListener('blur', function () { runValid(false); });
            }
        });

        const submitBtn = host.querySelector('[data-fwwebex-fv-submit="' + formId + '"]');
        if (submitBtn) {
            submitBtn.addEventListener('click', function () {
                if (submitBtn.disabled || host.__fwwebexFvSubmitting) {
                    return;
                }
                const requiredMissing = [];
                host.querySelectorAll('[data-fwwebex-fv-field][required]').forEach(function (el) {
                    if (!el.value || String(el.value).trim() === '') {
                        applyFieldValidation(el, false, 'Campo obrigat&oacute;rio.');
                        requiredMissing.push(el.getAttribute('data-fwwebex-fv-field'));
                    }
                });
                if (requiredMissing.length > 0) {
                    const firstInv = host.querySelector ? host.querySelector('[data-fwwebex-fv-field="' + requiredMissing[0] + '"]') : null;
                    if (firstInv) {
                        if (typeof firstInv.scrollIntoView === 'function') firstInv.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        if (typeof firstInv.focus === 'function') firstInv.focus();
                    }
                    showFeedback(formId, 'Preencha os campos obrigatorios: ' + requiredMissing.join(', '), 'warning');
                    return;
                }
                const prevFb = doc.getElementById ? doc.getElementById(formId + '_feedback') : null;
                if (prevFb) prevFb.innerHTML = '';
                host.__fwwebexFvSubmitting = true;
                submitBtn.disabled = true;
                submitBtn.__fwwebexOrigHtml = submitBtn.innerHTML;
                submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>Gravando...';
                const values = collectValues(host);
                const submitTimeout = Number(host && typeof host.getAttribute === 'function' ? host.getAttribute('data-fwwebex-submit-timeout') : 0) || 20000;
                sendEvent('FWWEBEX_FORMVIEW_SUBMIT', 'FWWEBEX_FORMVIEW_SUBMIT_RESULT', {
                    targetId: formId,
                    values: values
                }, submitTimeout).then(function (res) {
                    host.__fwwebexFvSubmitting = false;
                    const msg = res && (res.message || res.error);
                    let keepLocked = false;
                    if (res && res.ok) {
                        host.querySelectorAll('[data-fwwebex-fv-field].is-invalid').forEach(function (badEl) {
                            badEl.classList.remove('is-invalid');
                            const fb = root.document && root.document.getElementById ? root.document.getElementById(badEl.id + '_fb') : null;
                            if (fb) fb.textContent = '';
                        });
                        if (res.formOperation != null) {
                            setOperation(formId, res.formOperation);
                        } else if (Number(host.__fwwebexFvOp) === 3 || res.lockSubmit === true) {
                            keepLocked = true;
                        }
                    } else if (res && res.errorField) {
                        const targetEl = host.querySelector('[data-fwwebex-fv-field="' + String(res.errorField) + '"]');
                        if (targetEl && typeof targetEl.scrollIntoView === 'function') targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        if (targetEl && typeof targetEl.focus === 'function') targetEl.focus();
                        if (targetEl) {
                            applyFieldValidation(targetEl, false, msg || 'Valor invalido.');
                            if (typeof targetEl.focus === 'function') targetEl.focus();
                        }
                    }
                    if (submitBtn.__fwwebexOrigHtml !== undefined) {
                        submitBtn.innerHTML = submitBtn.__fwwebexOrigHtml;
                    }
                    if (!keepLocked) {
                        submitBtn.disabled = false;
                    }
                    if (res && res.fieldStates) {
                        applyFieldStates(formId, res.fieldStates);
                    }
                    if (msg) {
                        showFeedback(formId, msg, res.feedbackType || (res.ok ? 'success' : (res.error ? 'danger' : 'warning')), {
                            feedbackMode: res && res.feedbackMode,
                            toastPosition: res && res.toastPosition,
                            toastDuration: res && res.toastDuration,
                            toastEnabled: res && res.toastEnabled,
                            details: res && (res.details || res.autoLog || res.rawLog || ''),
                            source: res && (res.source || res.routine || formId),
                            forceDesktop: !!(res && res.forceDesktop),
                            openMessageCenter: !!(res && res.openMessageCenter)
                        });
                    }
                    if (!msg && res && res.openMessageCenter) {
                        ensureMessageCenter().open(null);
                    }
                    if (res && Array.isArray(res.reloadTargets) && root.FWWebEx.Browse && typeof root.FWWebEx.Browse.reloadTargets === 'function') {
                        root.FWWebEx.Browse.reloadTargets(res.reloadTargets);
                    }
                    if (res && res.ok && res.closeModal) {
                        const modalEl = host.closest ? host.closest('.modal') : null;
                        if (modalEl && root.bootstrap && root.bootstrap.Modal) {
                            const inst = root.bootstrap.Modal.getInstance(modalEl) || new root.bootstrap.Modal(modalEl);
                            inst.hide();
                        }
                    }
                }).catch(function (err) {
                    host.__fwwebexFvSubmitting = false;
                    if (submitBtn.__fwwebexOrigHtml !== undefined) {
                        submitBtn.innerHTML = submitBtn.__fwwebexOrigHtml;
                    }
                    submitBtn.disabled = false;
                    showFeedback(formId, err && err.message ? err.message : 'Erro ao enviar formulario.', 'danger');
                });
            });
        }

        const cancelBtn = host.querySelector('[data-fwwebex-fv-cancel="' + formId + '"]');
        if (cancelBtn) {
            cancelBtn.addEventListener('click', function () {
                sendEvent('FWWEBEX_FORMVIEW_CANCEL', 'FWWEBEX_FORMVIEW_CANCEL_RESULT', {
                    targetId: formId
                }).then(function (res) {
                    const msg = res && (res.message || res.error);
                    if (msg) {
                        showFeedback(formId, msg, res.feedbackType || (res.ok === false ? 'danger' : 'info'));
                    }
                }).catch(function (err) {
                    showFeedback(formId, err && err.message ? err.message : 'Erro ao cancelar formulario.', 'danger');
                });
            });
        }

        host.querySelectorAll('[data-fwwebex-fv-userbtn]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                const btnId = btn.getAttribute('data-fwwebex-fv-userbtn');
                const values = collectValues(host);
                const submitTimeout = Number(host && typeof host.getAttribute === 'function' ? host.getAttribute('data-fwwebex-submit-timeout') : 0) || 20000;
                sendEvent('FWWEBEX_FORMVIEW_SUBMIT', 'FWWEBEX_FORMVIEW_SUBMIT_RESULT', {
                    targetId: formId,
                    userButton: btnId,
                    values: values
                }, submitTimeout).then(function (res) {
                    const msg = res && (res.message || res.error);
                    if (msg) {
                        showFeedback(formId, msg, res.feedbackType || (res.ok ? 'info' : (res.error ? 'danger' : 'warning')), {
                            feedbackMode: res && res.feedbackMode,
                            toastPosition: res && res.toastPosition,
                            toastDuration: res && res.toastDuration,
                            toastEnabled: res && res.toastEnabled,
                            details: res && (res.details || res.autoLog || res.rawLog || ''),
                            source: res && (res.source || res.routine || formId),
                            forceDesktop: !!(res && res.forceDesktop),
                            openMessageCenter: !!(res && res.openMessageCenter)
                        });
                    }
                    if (res && Array.isArray(res.reloadTargets) && root.FWWebEx.Browse && typeof root.FWWebEx.Browse.reloadTargets === 'function') {
                        root.FWWebEx.Browse.reloadTargets(res.reloadTargets);
                    }
                }).catch(function (err) {
                    showFeedback(formId, err && err.message ? err.message : 'Erro ao executar acao do botao.', 'danger');
                });
            });
        });

        if (host.addEventListener && !host.__fwwebexKbBound) {
            host.__fwwebexKbBound = true;
            host.addEventListener('keydown', function (ev) {
                const keyLow = ev && ev.key ? String(ev.key).toLowerCase() : '';
                if ((ev.ctrlKey || ev.metaKey) && (keyLow === 's' || keyLow === 'enter')) {
                    if (submitBtn && !submitBtn.disabled && (!submitBtn.classList || !submitBtn.classList.contains('d-none'))) {
                        if (ev.preventDefault) ev.preventDefault();
                        if (typeof submitBtn.click === 'function') submitBtn.click();
                    }
                    return;
                }
                if (ev.key === 'Enter' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
                    const tgt = ev.target;
                    const tag = tgt && tgt.tagName ? String(tgt.tagName).toUpperCase() : '';
                    if ((tag === 'INPUT' && tgt.type !== 'button' && tgt.type !== 'submit') || tag === 'SELECT') {
                        if (tgt.getAttribute && tgt.getAttribute('data-fwwebex-grid-edit') === 'true') return;
                        const fields = host.querySelectorAll ? Array.prototype.slice.call(host.querySelectorAll('[data-fwwebex-fv-field]')).filter(function (f) {
                            return !f.disabled && !f.readOnly && f.type !== 'hidden';
                        }) : [];
                        const idx = fields.indexOf(tgt);
                        const nextIdx = ev.shiftKey ? (idx - 1) : (idx + 1);
                        if (idx >= 0 && nextIdx >= 0 && nextIdx < fields.length) {
                            if (ev.preventDefault) ev.preventDefault();
                            if (typeof fields[nextIdx].focus === 'function') fields[nextIdx].focus();
                            if (typeof fields[nextIdx].select === 'function') fields[nextIdx].select();
                        }
                    }
                }
            });
        }
        installFieldSearch(host, formId);
        dockActionBarToModalHeader(host, formId);
        return true;
    }

    function normalizeSearchText(val) {
        let s = String(val == null ? '' : val).trim().toUpperCase();
        if (typeof s.normalize === 'function') {
            s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        }
        return s;
    }

    function filterFields(formId, rawTerm) {
        const doc = root.document;
        if (!doc || !doc.getElementById) return 0;
        const host = doc.getElementById(formId);
        if (!host || !host.querySelectorAll) return 0;
        const q = normalizeSearchText(rawTerm);
        const wraps = Array.prototype.slice.call(host.querySelectorAll('[data-fwwebex-fv-field-wrap]'));
        let visibleCount = 0;
        wraps.forEach(function (w) {
            if (!w.classList) return;
            if (!q) {
                w.classList.remove('fwwebex-fv-search-hidden');
                visibleCount++;
                return;
            }
            const fid = normalizeSearchText(w.getAttribute ? w.getAttribute('data-fwwebex-fv-field-wrap') : '');
            const lblEl = w.querySelector ? w.querySelector('label') : null;
            const lbl = normalizeSearchText(lblEl ? lblEl.textContent : '');
            const match = fid.indexOf(q) >= 0 || lbl.indexOf(q) >= 0;
            if (match) {
                w.classList.remove('fwwebex-fv-search-hidden');
                visibleCount++;
            } else {
                w.classList.add('fwwebex-fv-search-hidden');
            }
        });
        const groups = Array.prototype.slice.call(host.querySelectorAll('.fwwebex-fv-group-card'));
        groups.forEach(function (grp) {
            if (!grp.classList || !grp.querySelectorAll) return;
            if (!q) {
                grp.classList.remove('fwwebex-fv-search-hidden');
                return;
            }
            const children = Array.prototype.slice.call(grp.querySelectorAll('[data-fwwebex-fv-field-wrap]'));
            const anyVisible = children.some(function (c) {
                return c.classList && !c.classList.contains('fwwebex-fv-search-hidden') && !c.classList.contains('d-none');
            });
            if (anyVisible) {
                grp.classList.remove('fwwebex-fv-search-hidden');
                const body = grp.querySelector ? grp.querySelector('.collapse') : null;
                if (body && body.classList && !body.classList.contains('show')) {
                    body.classList.add('show');
                }
            } else {
                grp.classList.add('fwwebex-fv-search-hidden');
            }
        });
        const clrBtn = host.querySelector('[data-fwwebex-fv-search-clear="' + formId + '"]');
        if (clrBtn && clrBtn.classList) {
            if (q) clrBtn.classList.remove('d-none');
            else clrBtn.classList.add('d-none');
        }
        return visibleCount;
    }

    function focusFieldByTerm(formId, rawTerm) {
        const doc = root.document;
        if (!doc || !doc.getElementById) return false;
        const host = doc.getElementById(formId);
        if (!host || !host.querySelectorAll) return false;
        const q = normalizeSearchText(rawTerm);
        if (!q) return false;
        const wraps = Array.prototype.slice.call(host.querySelectorAll('[data-fwwebex-fv-field-wrap]'));
        let targetWrap = null;
        for (let i = 0; i < wraps.length; i++) {
            const fid = normalizeSearchText(wraps[i].getAttribute ? wraps[i].getAttribute('data-fwwebex-fv-field-wrap') : '');
            if (fid === q) { targetWrap = wraps[i]; break; }
        }
        if (!targetWrap) {
            for (let i = 0; i < wraps.length; i++) {
                if (wraps[i].classList && !wraps[i].classList.contains('fwwebex-fv-search-hidden')) {
                    targetWrap = wraps[i];
                    break;
                }
            }
        }
        if (!targetWrap) return false;
        if (targetWrap.closest) {
            const pane = targetWrap.closest('.tab-pane');
            if (pane && pane.id && doc.querySelector) {
                const tabBtn = host.querySelector('[data-bs-target="#' + pane.id + '"], [href="#' + pane.id + '"]');
                if (tabBtn && typeof tabBtn.click === 'function' && (!pane.classList || !pane.classList.contains('active'))) {
                    tabBtn.click();
                }
            }
        }
        const inp = targetWrap.querySelector ? targetWrap.querySelector('[data-fwwebex-fv-field]') : null;
        if (inp) {
            if (typeof inp.scrollIntoView === 'function') {
                try { inp.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) {}
            }
            if (typeof inp.focus === 'function') inp.focus();
            if (typeof inp.select === 'function') inp.select();
            return true;
        }
        return false;
    }

    function installFieldSearch(host, formId) {
        const doc = root.document;
        if (!host || !doc || !doc.createElement || !host.querySelectorAll) return false;
        if (host.querySelector('[data-fwwebex-fv-field-search="' + formId + '"]')) return true;
        const wraps = Array.prototype.slice.call(host.querySelectorAll('[data-fwwebex-fv-field-wrap]'));
        if (wraps.length < 2) return false;

        const dlId = formId + '_fv_field_list';
        const wrap = doc.createElement('div');
        wrap.className = 'fwwebex-fv-search-wrap';
        const inp = doc.createElement('input');
        inp.type = 'text';
        inp.className = 'form-control form-control-sm fwwebex-fv-search-input';
        inp.placeholder = 'Buscar campo...';
        inp.setAttribute('autocomplete', 'off');
        inp.setAttribute('list', dlId);
        inp.setAttribute('data-fwwebex-fv-field-search', formId);

        const clr = doc.createElement('button');
        clr.type = 'button';
        clr.className = 'btn btn-sm btn-outline-secondary fwwebex-fv-search-clear d-none';
        clr.title = 'Limpar busca';
        clr.innerHTML = '&times;';
        clr.setAttribute('data-fwwebex-fv-search-clear', formId);

        const dl = doc.createElement('datalist');
        dl.id = dlId;
        wraps.forEach(function (w) {
            const fid = w.getAttribute ? w.getAttribute('data-fwwebex-fv-field-wrap') : '';
            if (!fid) return;
            const lblEl = w.querySelector ? w.querySelector('label') : null;
            const lbl = lblEl ? String(lblEl.textContent || '').replace(/\*/g, '').trim() : '';
            const opt = doc.createElement('option');
            opt.value = fid;
            if (lbl) opt.label = fid + ' - ' + lbl;
            dl.appendChild(opt);
        });

        wrap.appendChild(inp);
        wrap.appendChild(clr);
        wrap.appendChild(dl);

        if (inp.addEventListener) {
            inp.addEventListener('input', function () {
                filterFields(formId, inp.value);
            });
            inp.addEventListener('change', function () {
                const q = normalizeSearchText(inp.value);
                if (!q) return;
                const exact = wraps.some(function (w) {
                    return normalizeSearchText(w.getAttribute ? w.getAttribute('data-fwwebex-fv-field-wrap') : '') === q;
                });
                if (exact) {
                    filterFields(formId, inp.value);
                    focusFieldByTerm(formId, inp.value);
                }
            });
            inp.addEventListener('keydown', function (ev) {
                if (ev.key === 'Escape') {
                    inp.value = '';
                    filterFields(formId, '');
                } else if (ev.key === 'Enter') {
                    if (ev.preventDefault) ev.preventDefault();
                    focusFieldByTerm(formId, inp.value);
                }
            });
        }
        if (clr.addEventListener) {
            clr.addEventListener('click', function () {
                inp.value = '';
                filterFields(formId, '');
                if (typeof inp.focus === 'function') inp.focus();
            });
        }

        const mainHdr = host.querySelector('.fwwebex-fv-main-hdr');
        if (mainHdr) {
            const collapseBtn = mainHdr.querySelector('[data-fwwebex-fv-collapse-btn]');
            if (collapseBtn && collapseBtn.parentNode === mainHdr && mainHdr.insertBefore) {
                mainHdr.insertBefore(wrap, collapseBtn);
            } else if (collapseBtn && collapseBtn.parentNode && collapseBtn.parentNode.insertBefore) {
                collapseBtn.parentNode.insertBefore(wrap, collapseBtn);
            } else if (mainHdr.appendChild) {
                mainHdr.appendChild(wrap);
            }
        } else if (host.insertBefore) {
            wrap.className += ' mb-2';
            host.insertBefore(wrap, host.firstChild || null);
        }
        return true;
    }

    function dockActionBarToModalHeader(host, formId) {
        const doc = root.document;
        if (!host || !doc || !host.closest || !host.querySelector) return false;
        const modalEl = host.closest('.modal');
        if (!modalEl || !modalEl.querySelector) return false;
        const modalHeader = modalEl.querySelector('.modal-header');
        const actionBar = host.querySelector('[data-fwwebex-fv-actionbar="' + formId + '"]');
        if (!modalHeader || !actionBar) return false;
        if (actionBar.getAttribute && actionBar.getAttribute('data-fwwebex-fv-docked') === 'true') return true;

        // Auto-group excess user buttons (>2) into an "Outras Acoes" dropdown to keep header clean
        if (actionBar.querySelectorAll && doc.createElement) {
            const userBtns = Array.prototype.slice.call(actionBar.querySelectorAll('[data-fwwebex-fv-userbtn]'));
            if (userBtns.length > 2) {
                const extra = userBtns.slice(2);
                const wrap = doc.createElement('div');
                wrap.className = 'fwwebex-fv-overflow-wrap';
                const toggle = doc.createElement('button');
                toggle.type = 'button';
                toggle.className = 'btn btn-sm btn-outline-secondary';
                toggle.setAttribute('data-fwwebex-fv-more', formId);
                toggle.innerHTML = 'Outras A&ccedil;&otilde;es &#x25BE;';
                const menu = doc.createElement('div');
                menu.className = 'fwwebex-fv-overflow-menu';
                extra.forEach(function (eb) {
                    menu.appendChild(eb);
                    if (eb.addEventListener) {
                        eb.addEventListener('click', function () {
                            if (menu.classList) menu.classList.remove('show');
                        });
                    }
                });
                if (toggle.addEventListener) {
                    toggle.addEventListener('click', function (ev) {
                        if (ev && ev.stopPropagation) ev.stopPropagation();
                        if (menu.classList) menu.classList.toggle('show');
                    });
                }
                if (doc.addEventListener) {
                    doc.addEventListener('click', function (ev) {
                        if (wrap.contains && ev && ev.target && !wrap.contains(ev.target)) {
                            if (menu.classList) menu.classList.remove('show');
                        }
                    });
                }
                wrap.appendChild(toggle);
                wrap.appendChild(menu);
                const cancelEl = actionBar.querySelector('[data-fwwebex-fv-cancel="' + formId + '"]');
                if (cancelEl && actionBar.insertBefore) {
                    actionBar.insertBefore(wrap, cancelEl);
                } else {
                    actionBar.appendChild(wrap);
                }
            }
        }

        if (actionBar.classList) {
            actionBar.classList.remove('mt-3', 'pt-2', 'border-top');
            actionBar.classList.add('fwwebex-fv-header-actions');
        }
        if (actionBar.setAttribute) {
            actionBar.setAttribute('data-fwwebex-fv-docked', 'true');
        }
        if (actionBar.addEventListener) {
            actionBar.addEventListener('mousedown', function (ev) {
                if (ev && ev.stopPropagation) ev.stopPropagation();
            });
        }
        if (modalHeader.classList) {
            modalHeader.classList.add('fwwebex-fv-has-actions');
        }

        const expBtn = modalHeader.querySelector('[data-fwwebex-modal-expand]');
        const closeBtn = modalHeader.querySelector('.btn-close');
        const ctrlGroup = (expBtn && expBtn.parentNode && expBtn.parentNode !== modalHeader)
            ? expBtn.parentNode
            : (closeBtn && closeBtn.parentNode && closeBtn.parentNode !== modalHeader ? closeBtn.parentNode : closeBtn);
        if (ctrlGroup && ctrlGroup.classList) {
            ctrlGroup.classList.remove('ms-auto');
        }
        if (ctrlGroup && ctrlGroup.parentNode === modalHeader && modalHeader.insertBefore) {
            modalHeader.insertBefore(actionBar, ctrlGroup);
        } else if (modalHeader.appendChild) {
            modalHeader.appendChild(actionBar);
        }
        return true;
    }

    function loadValues(formId, values) {
        const doc = root.document;
        if (!doc || !doc.getElementById || !values || typeof values !== 'object') return false;
        const host = doc.getElementById(formId);
        if (!host || !host.querySelectorAll) return false;
        host.querySelectorAll('[data-fwwebex-fv-field]').forEach(function (el) {
            const name = el.getAttribute('data-fwwebex-fv-field');
            if (!name || !Object.prototype.hasOwnProperty.call(values, name)) return;
            const v = values[name];
            if (el.type === 'checkbox') {
                el.checked = !!v;
            } else {
                const ftype = (el.getAttribute && el.getAttribute('data-fwwebex-fv-type') || 'C').toUpperCase();
                const rawPic = el.getAttribute ? el.getAttribute('data-fwwebex-fv-picture') : '';
                const pic = isLikelyPicture(rawPic, name) ? rawPic : '';
                const dec = el.getAttribute ? el.getAttribute('data-fwwebex-fv-decimals') : '';
                if (pic) {
                    el.value = v == null || v === '' ? '' : formatByPicture(v, ftype, pic, dec);
                } else {
                    el.value = v == null ? '' : String(v);
                }
            }
            if (el.classList) {
                el.classList.remove('is-invalid');
                el.classList.remove('is-valid');
            }
        });
        return true;
    }

    function setOperation(formId, operation) {
        const doc = root.document;
        if (!doc || !doc.getElementById) return false;
        const host = doc.getElementById(formId);
        if (!host) return false;
        const opNum = Number(operation);
        host.__fwwebexFvOp = opNum;
        host.__fwwebexFvSubmitting = false;
        let label = 'Edicao';
        let badgeCls = 'fwwebex-fv-badge--update';
        if (opNum === 1) { label = 'Visualizar'; badgeCls = 'fwwebex-fv-badge--view'; }
        else if (opNum === 3) { label = 'Incluir'; badgeCls = 'fwwebex-fv-badge--insert'; }
        else if (opNum === 4) { label = 'Alterar'; badgeCls = 'fwwebex-fv-badge--update'; }
        else if (opNum === 5) { label = 'Excluir'; badgeCls = 'fwwebex-fv-badge--delete'; }

        const fbSlot = doc.getElementById(formId + '_feedback');
        if (fbSlot) fbSlot.innerHTML = '';

        const badge = host.querySelector ? host.querySelector('[data-fwwebex-fv-op-badge="true"]') : null;
        if (badge) {
            badge.textContent = label;
            if (badge.classList) {
                badge.classList.remove('bg-secondary', 'bg-success', 'bg-primary', 'bg-danger',
                    'fwwebex-fv-badge--view', 'fwwebex-fv-badge--insert', 'fwwebex-fv-badge--update', 'fwwebex-fv-badge--delete');
                badge.classList.add(badgeCls);
            }
        }
        const readOnlyOp = (opNum === 1 || opNum === 5);
        if (host.querySelectorAll) {
            host.querySelectorAll('[data-fwwebex-fv-field]').forEach(function (el) {
                const canChange = el.getAttribute('data-fwwebex-fv-canchange') !== 'false';
                const locked = readOnlyOp || !canChange;
                if (el.type === 'checkbox' || (el.tagName && String(el.tagName).toUpperCase() === 'SELECT')) {
                    el.disabled = locked;
                } else {
                    el.readOnly = locked;
                }
            });
            host.querySelectorAll('[data-fwwebex-grid-edit="true"], [data-fwwebex-lookup-btn]').forEach(function (el) {
                el.disabled = readOnlyOp;
                if ('readOnly' in el) el.readOnly = readOnlyOp;
            });
        }
        const submitBtn = (host.querySelector ? host.querySelector('[data-fwwebex-fv-submit="' + formId + '"]') : null) || (doc.querySelector ? doc.querySelector('[data-fwwebex-fv-submit="' + formId + '"]') : null);
        if (submitBtn) {
            submitBtn.disabled = false;
            if (submitBtn.classList) {
                if (opNum === 1) submitBtn.classList.add('d-none');
                else submitBtn.classList.remove('d-none');
            }
        }
        return true;
    }

    function applyFieldStates(formId, fieldStates) {
        const doc = root.document;
        if (!doc || !doc.getElementById || !fieldStates || typeof fieldStates !== 'object') return false;
        const host = doc.getElementById(formId);
        if (!host || !host.querySelector) return false;
        Object.keys(fieldStates).forEach(function (fieldName) {
            const st = fieldStates[fieldName];
            if (!st || typeof st !== 'object') return;
            const wrap = host.querySelector('[data-fwwebex-fv-field-wrap="' + fieldName + '"]');
            if (wrap && wrap.classList && typeof st.visible === 'boolean') {
                if (st.visible) wrap.classList.remove('d-none');
                else wrap.classList.add('d-none');
            }
            const el = host.querySelector('[data-fwwebex-fv-field="' + fieldName + '"]');
            if (!el) return;
            if (typeof st.readonly === 'boolean') {
                if (el.type === 'checkbox' || (el.tagName && String(el.tagName).toUpperCase() === 'SELECT')) {
                    el.disabled = st.readonly;
                } else {
                    el.readOnly = st.readonly;
                }
            }
            if (typeof st.required === 'boolean') {
                if (st.required) {
                    if (typeof el.setAttribute === 'function') el.setAttribute('required', 'required');
                    el.required = true;
                } else {
                    if (typeof el.removeAttribute === 'function') el.removeAttribute('required');
                    el.required = false;
                }
            }
            if (Object.prototype.hasOwnProperty.call(st, 'value')) {
                if (el.type === 'checkbox') {
                    el.checked = !!st.value;
                } else {
                    const ftype = (el.getAttribute && el.getAttribute('data-fwwebex-fv-type') || 'C').toUpperCase();
                    const rawPic = el.getAttribute ? el.getAttribute('data-fwwebex-fv-picture') : '';
                    const pic = isLikelyPicture(rawPic, fieldName) ? rawPic : '';
                    const dec = el.getAttribute ? el.getAttribute('data-fwwebex-fv-decimals') : '';
                    if (pic && st.value != null && st.value !== '') {
                        el.value = formatByPicture(st.value, ftype, pic, dec);
                    } else {
                        el.value = st.value == null ? '' : String(st.value);
                    }
                }
                if (el.classList) {
                    el.classList.remove('is-invalid');
                }
            }
        });
        return true;
    }

    let f1ActiveAnchor = null;

    function closeFieldHelpPopover(restoreFocus) {
        const doc = root.document;
        if (!doc) return;
        const pop = doc.getElementById ? doc.getElementById('fwwebex-f1-help-popover') : null;
        if (pop && pop.parentNode) {
            pop.parentNode.removeChild(pop);
        }
        if (restoreFocus && f1ActiveAnchor && typeof f1ActiveAnchor.focus === 'function') {
            try { f1ActiveAnchor.focus(); } catch (e) {}
        }
        f1ActiveAnchor = null;
    }

    function escapeF1Html(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function renderFieldHelpPopover(anchorEl, data, initialMode) {
        const doc = root.document;
        if (!doc || !doc.body || !data) return null;
        closeFieldHelpPopover(false);
        f1ActiveAnchor = anchorEl || null;

        let mode = initialMode === 'valid' ? 'valid' : 'help';
        const pop = doc.createElement('div');
        pop.id = 'fwwebex-f1-help-popover';
        pop.className = 'fwwebex-f1-popover';
        pop.setAttribute('role', 'dialog');
        pop.setAttribute('aria-label', 'Ajuda do Campo ' + (data.field || ''));

        function paint() {
            const isValid = (mode === 'valid');
            const toggleLabel = isValid ? 'Ajuda' : 'Validacao';
            const secTitle = isValid ? 'Validacao:' : ('Ajuda' + (data.title ? (' - ' + escapeF1Html(data.title)) : '') + ':');
            let bodyHtml = '';
            if (!isValid) {
                bodyHtml = '<div>' + escapeF1Html(data.help || 'Ajuda nao disponivel.') + '</div>';
                if (data.solution) {
                    bodyHtml += '<div class="mt-2 fw-semibold text-info">Solucao:</div><div>' + escapeF1Html(data.solution) + '</div>';
                }
            } else {
                if (data.summary) {
                    bodyHtml += '<div class="fwwebex-f1-meta-line">' + escapeF1Html(data.summary) + '</div>';
                }
                if (data.picture || data.lookup) {
                    const extras = [];
                    if (data.picture) extras.push('Picture: ' + data.picture);
                    if (data.lookup) extras.push('F3: ' + data.lookup);
                    bodyHtml += '<div class="fwwebex-f1-desc mb-1">' + escapeF1Html(extras.join(' | ')) + '</div>';
                }
                if (data.validFunc) {
                    bodyHtml += '<div class="fwwebex-f1-expr">' + escapeF1Html(data.validFunc) + '</div>';
                }
                if (data.vldUser) {
                    bodyHtml += '<div class="fwwebex-f1-expr">Vld. Usuario: ' + escapeF1Html(data.vldUser) + '</div>';
                }
                if (data.when) {
                    bodyHtml += '<div class="fwwebex-f1-expr">When: ' + escapeF1Html(data.when) + '</div>';
                }
                if (data.validDesc) {
                    bodyHtml += '<div class="fwwebex-f1-desc">' + escapeF1Html(data.validDesc) + '</div>';
                }
            }
            pop.innerHTML =
                '<div class="fwwebex-f1-hdr">' +
                    '<button type="button" class="btn btn-sm btn-outline-warning py-0 px-2" data-fwwebex-f1-toggle="true">' + toggleLabel + '</button>' +
                    '<span class="fwwebex-f1-field">' + escapeF1Html(data.field || '') + '</span>' +
                    '<button type="button" class="btn btn-sm btn-outline-secondary py-0 px-1" data-fwwebex-f1-close="true" title="Fechar (Esc)">&times;</button>' +
                '</div>' +
                '<div class="fwwebex-f1-sec-lbl">' + secTitle + '</div>' +
                '<div class="fwwebex-f1-body">' + bodyHtml + '</div>';

            const btnToggle = pop.querySelector ? pop.querySelector('[data-fwwebex-f1-toggle]') : null;
            if (btnToggle && btnToggle.addEventListener) {
                btnToggle.addEventListener('click', function () {
                    mode = (mode === 'valid') ? 'help' : 'valid';
                    paint();
                });
            }
            const btnClose = pop.querySelector ? pop.querySelector('[data-fwwebex-f1-close]') : null;
            if (btnClose && btnClose.addEventListener) {
                btnClose.addEventListener('click', function () {
                    closeFieldHelpPopover(true);
                });
            }
        }

        paint();
        doc.body.appendChild(pop);

        if (anchorEl && typeof anchorEl.getBoundingClientRect === 'function') {
            const rect = anchorEl.getBoundingClientRect();
            const vw = root.innerWidth || 1024;
            const vh = root.innerHeight || 768;
            const popW = pop.offsetWidth || 360;
            const popH = pop.offsetHeight || 200;
            let left = rect.left;
            if (left + popW > vw - 12) left = Math.max(12, vw - popW - 12);
            let top = rect.bottom + 4;
            if (top + popH > vh - 12 && rect.top - popH - 4 > 12) {
                top = rect.top - popH - 4;
            }
            pop.style.left = Math.max(8, Math.round(left)) + 'px';
            pop.style.top = Math.max(8, Math.round(top)) + 'px';
        }
        return pop;
    }

    function openFieldHelp(anchorEl, targetId, fieldName) {
        const fld = String(fieldName || '').trim();
        if (!fld) return Promise.resolve(null);
        return sendEvent(
            'FWWEBEX_FORMVIEW_HELP',
            'FWWEBEX_FORMVIEW_HELP_RESULT',
            { targetId: String(targetId || ''), field: fld }
        ).then(function (resp) {
            if (resp && resp.ok !== false) {
                renderFieldHelpPopover(anchorEl, resp, 'help');
            }
            return resp;
        }).catch(function () {
            return null;
        });
    }

    if (root.document && typeof root.document.addEventListener === 'function' && !root.__fwwebexF1Bound) {
        root.__fwwebexF1Bound = true;
        root.document.addEventListener('keydown', function (ev) {
            if (!ev) return;
            if (ev.key === 'Escape' || ev.keyCode === 27) {
                const mcDrawer = root.document.getElementById ? root.document.getElementById('fwwebex-msgcenter-drawer') : null;
                if (mcDrawer && root.FWWebEx && root.FWWebEx.MessageCenter) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    root.FWWebEx.MessageCenter.close();
                    return;
                }
                const pop = root.document.getElementById ? root.document.getElementById('fwwebex-f1-help-popover') : null;
                if (pop) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    closeFieldHelpPopover(true);
                }
                return;
            }
            if (ev.key !== 'F1' && ev.keyCode !== 112) return;
            const active = root.document.activeElement;
            if (!active || !active.getAttribute) return;
            const fvField = active.getAttribute('data-fwwebex-fv-field');
            const gridField = active.getAttribute('data-fwwebex-grid-edit') === 'true' ? active.getAttribute('data-field') : '';
            const fieldName = fvField || gridField;
            if (!fieldName) return;
            ev.preventDefault();
            ev.stopPropagation();
            const formHost = active.closest ? active.closest('.fwwebex-formview') : null;
            const targetId = (fvField && formHost && formHost.id) ? formHost.id : (active.getAttribute('data-browse') || '');
            openFieldHelp(active, targetId, fieldName);
        }, true);
        root.document.addEventListener('mousedown', function (ev) {
            const pop = root.document.getElementById ? root.document.getElementById('fwwebex-f1-help-popover') : null;
            if (!pop || !ev || !ev.target) return;
            if (pop.contains && pop.contains(ev.target)) return;
            closeFieldHelpPopover(false);
        }, true);
    }

    root.FWWebEx.FormView = {
        parsePicture: parsePicture,
        formatByPicture: formatByPicture,
        unformatByPicture: unformatByPicture,
        collectValues: collectValues,
        loadValues: loadValues,
        setOperation: setOperation,
        applyFieldStates: applyFieldStates,
        filterFields: filterFields,
        focusFieldByTerm: focusFieldByTerm,
        showFeedback: showFeedback,
        applyFieldValidation: applyFieldValidation,
        openFieldHelp: openFieldHelp,
        renderFieldHelpPopover: renderFieldHelpPopover,
        closeFieldHelpPopover: closeFieldHelpPopover,
        sendEvent: sendEvent,
        bind: bind
    };
})(typeof window !== 'undefined' ? window : globalThis);
