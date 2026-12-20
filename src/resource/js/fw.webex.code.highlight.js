/*
  FWWebEx CodeHighlight - Motor Reutilizavel de Colorizacao de Sintaxe
  Suporta SQL (com :PARAM e macros BeginSql) e AdvPL / TL++ (100% offline).
  Exposto em window.FWWebEx.CodeHighlight para reuso global no FWWebEx.
  Released to Public Domain.
*/
(function (global) {
    'use strict';

    var root = global.FWWebEx = global.FWWebEx || {};

    var SQL_KW_RE = /^(SELECT|FROM|WHERE|AND|OR|NOT|IN|IS|NULL|LIKE|BETWEEN|INNER|LEFT|RIGHT|FULL|OUTER|CROSS|JOIN|ON|GROUP|BY|HAVING|ORDER|ASC|DESC|UNION|ALL|DISTINCT|TOP|LIMIT|OFFSET|AS|CASE|WHEN|THEN|ELSE|END|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|ALTER|DROP|TABLE|INDEX|VIEW|COUNT|SUM|AVG|MIN|MAX|COALESCE|CAST|CONVERT)$/i;
    var ADVPL_KW_RE = /^(NAMESPACE|USING|CLASS|FROM|END|ENDCLASS|METHOD|STATIC|PUBLIC|PRIVATE|PROTECTED|DATA|LOCAL|PARAMTYPE|VAR|AS|OPTIONAL|DEFAULT|IF|ELSEIF|ELSE|ENDIF|WHILE|ENDDO|FOR|TO|STEP|NEXT|DO|CASE|OTHERWISE|ENDCASE|TRY|CATCH|FINALLY|ENDTRY|RETURN|USER|FUNCTION|PROCEDURE|BEGINSQL|ENDSQL|ALIAS|CHARACTER|NUMERIC|LOGICAL|ARRAY|DATE|JSON|OBJECT|CODEBLOCK|BLOCK|VARIANT|NIL|SELECT|WHERE|AND|OR|INNER|LEFT|RIGHT|JOIN|ON|ORDER|BY|GROUP|HAVING|INSERT|INTO|VALUES|UPDATE|SET|DELETE|NOT|IN|IS|NULL|LIKE|BETWEEN|AS|ASC|DESC)$/i;
    var ADVPL_TYPE_RE = /^(WebEx[A-Za-z0-9_]+|FW[A-Za-z0-9_]+|JSONObject|ClassBase)$/;

    function esc(v) {
        return String(v == null ? '' : v)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function highlightSql(code) {
        var s = String(code || '');
        var out = '';
        var i = 0;
        while (i < s.length) {
            if (s[i] === '-' && s[i + 1] === '-') {
                var nl = s.indexOf('\n', i);
                var endC = nl < 0 ? s.length : nl;
                out += '<span class="fwwebex-sql-cmt">' + esc(s.slice(i, endC)) + '</span>';
                i = endC;
                continue;
            }
            if (s[i] === '/' && s[i + 1] === '*') {
                var endB = s.indexOf('*/', i + 2);
                var stopB = endB < 0 ? s.length : endB + 2;
                out += '<span class="fwwebex-sql-cmt">' + esc(s.slice(i, stopB)) + '</span>';
                i = stopB;
                continue;
            }
            if (s[i] === "'") {
                var j = i + 1;
                while (j < s.length) {
                    if (s[j] === "'" && s[j + 1] === "'") { j += 2; continue; }
                    if (s[j] === "'") { j++; break; }
                    j++;
                }
                out += '<span class="fwwebex-sql-str">' + esc(s.slice(i, j)) + '</span>';
                i = j;
                continue;
            }
            if (s[i] === ':' && i + 1 < s.length && /[A-Za-z_]/.test(s[i + 1])) {
                var pEnd = i + 2;
                while (pEnd < s.length && /[A-Za-z0-9_]/.test(s[pEnd])) pEnd++;
                out += '<span class="fwwebex-sql-param">' + esc(s.slice(i, pEnd)) + '</span>';
                i = pEnd;
                continue;
            }
            if (s[i] === '%') {
                var mEnd = s.indexOf('%', i + 1);
                if (mEnd > i && mEnd - i <= 60 && s.slice(i, mEnd).indexOf('\n') < 0) {
                    out += '<span class="fwwebex-advpl-macro">' + esc(s.slice(i, mEnd + 1)) + '</span>';
                    i = mEnd + 1;
                    continue;
                }
            }
            if (/[A-Za-z_]/.test(s[i])) {
                var wEnd = i + 1;
                while (wEnd < s.length && /[A-Za-z0-9_$]/.test(s[wEnd])) wEnd++;
                var word = s.slice(i, wEnd);
                if (SQL_KW_RE.test(word)) {
                    out += '<span class="fwwebex-sql-kw">' + esc(word) + '</span>';
                } else {
                    out += esc(word);
                }
                i = wEnd;
                continue;
            }
            if (/[0-9]/.test(s[i]) && (i === 0 || !/[A-Za-z0-9_]/.test(s[i - 1]))) {
                var nEnd = i + 1;
                while (nEnd < s.length && /[0-9.]/.test(s[nEnd])) nEnd++;
                out += '<span class="fwwebex-sql-num">' + esc(s.slice(i, nEnd)) + '</span>';
                i = nEnd;
                continue;
            }
            out += esc(s[i]);
            i++;
        }
        return out;
    }

    function highlightAdvpl(code) {
        var s = String(code || '');
        var out = '';
        var i = 0;
        while (i < s.length) {
            if (s[i] === '/' && s[i + 1] === '/') {
                var nl = s.indexOf('\n', i);
                var endC = nl < 0 ? s.length : nl;
                out += '<span class="fwwebex-sql-cmt">' + esc(s.slice(i, endC)) + '</span>';
                i = endC;
                continue;
            }
            if (s[i] === '/' && s[i + 1] === '*') {
                var endB = s.indexOf('*/', i + 2);
                var stopB = endB < 0 ? s.length : endB + 2;
                out += '<span class="fwwebex-sql-cmt">' + esc(s.slice(i, stopB)) + '</span>';
                i = stopB;
                continue;
            }
            if (s[i] === '#' && (i === 0 || s[i - 1] === '\n' || /[ \t]/.test(s[i - 1]))) {
                var dEnd = i + 1;
                while (dEnd < s.length && /[A-Za-z0-9_]/.test(s[dEnd])) dEnd++;
                out += '<span class="fwwebex-advpl-pre">' + esc(s.slice(i, dEnd)) + '</span>';
                i = dEnd;
                continue;
            }
            if (s[i] === '"' || s[i] === "'") {
                var q = s[i];
                var j = i + 1;
                while (j < s.length) {
                    if (s[j] === q && s[j + 1] === q) { j += 2; continue; }
                    if (s[j] === q) { j++; break; }
                    if (s[j] === '\n') break;
                    j++;
                }
                out += '<span class="fwwebex-sql-str">' + esc(s.slice(i, j)) + '</span>';
                i = j;
                continue;
            }
            if (s[i] === '%') {
                var mEnd = s.indexOf('%', i + 1);
                if (mEnd > i && mEnd - i <= 60 && s.slice(i, mEnd).indexOf('\n') < 0) {
                    out += '<span class="fwwebex-advpl-macro">' + esc(s.slice(i, mEnd + 1)) + '</span>';
                    i = mEnd + 1;
                    continue;
                }
            }
            if (s[i] === '.' && (s.slice(i, i + 3).toUpperCase() === '.T.' || s.slice(i, i + 3).toUpperCase() === '.F.')) {
                out += '<span class="fwwebex-sql-kw">' + esc(s.slice(i, i + 3)) + '</span>';
                i += 3;
                continue;
            }
            if (/[A-Za-z_]/.test(s[i])) {
                var wEnd = i + 1;
                while (wEnd < s.length && /[A-Za-z0-9_]/.test(s[wEnd])) wEnd++;
                var word = s.slice(i, wEnd);
                if (ADVPL_KW_RE.test(word)) {
                    out += '<span class="fwwebex-sql-kw">' + esc(word) + '</span>';
                } else if (ADVPL_TYPE_RE.test(word)) {
                    out += '<span class="fwwebex-advpl-type">' + esc(word) + '</span>';
                } else {
                    out += esc(word);
                }
                i = wEnd;
                continue;
            }
            if (/[0-9]/.test(s[i]) && (i === 0 || !/[A-Za-z0-9_]/.test(s[i - 1]))) {
                var nEnd = i + 1;
                while (nEnd < s.length && /[0-9.]/.test(s[nEnd])) nEnd++;
                out += '<span class="fwwebex-sql-num">' + esc(s.slice(i, nEnd)) + '</span>';
                i = nEnd;
                continue;
            }
            out += esc(s[i]);
            i++;
        }
        return out;
    }

    function highlight(code, lang) {
        var l = String(lang || 'sql').toLowerCase();
        if (l === 'advpl' || l === 'tlpp' || l === 'beginsql') {
            return highlightAdvpl(code);
        }
        return highlightSql(code);
    }

    function attachOverlay(textareaEl, initialLang, opts) {
        if (!textareaEl || !textareaEl.parentNode) {
            return {
                setValue: function (v) { if (textareaEl) textareaEl.value = String(v || ''); },
                setLang: function () {},
                sync: function () {}
            };
        }
        var o = opts || {};
        var currentLang = initialLang || 'sql';
        var wrap = document.createElement('div');
        wrap.className = 'fwwebex-codehl-wrap' + (o.small ? ' fwwebex-codehl-wrap-sm' : '');
        var pre = document.createElement('pre');
        pre.className = 'fwwebex-codehl-pre';
        pre.setAttribute('aria-hidden', 'true');
        textareaEl.parentNode.insertBefore(wrap, textareaEl);
        wrap.appendChild(pre);
        wrap.appendChild(textareaEl);

        function sync() {
            pre.innerHTML = highlight(textareaEl.value, currentLang) + '\n';
            pre.scrollTop = textareaEl.scrollTop;
            pre.scrollLeft = textareaEl.scrollLeft;
        }
        textareaEl.addEventListener('input', sync);
        textareaEl.addEventListener('scroll', function () {
            pre.scrollTop = textareaEl.scrollTop;
            pre.scrollLeft = textareaEl.scrollLeft;
        });
        sync();
        return {
            setValue: function (val, lang) {
                if (lang) currentLang = lang;
                textareaEl.value = String(val || '');
                sync();
            },
            setLang: function (lang) {
                if (lang) currentLang = lang;
                sync();
            },
            sync: sync
        };
    }

    root.CodeHighlight = {
        highlightSql: highlightSql,
        highlightAdvpl: highlightAdvpl,
        highlight: highlight,
        attachOverlay: attachOverlay
    };
})(typeof window !== 'undefined' ? window : globalThis);
