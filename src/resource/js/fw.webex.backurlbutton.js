/**
 * FWWebEx Custom History Stack
 * ----------------------------------------
 * Sistema de navegacao reversa baseado em sessionStorage.
 * Evita usar o historico nativo do browser (que o Protheus detona).
 * Released to Public Domain, por NaldoDJ(TM) vibes.
 */

(function(global) {
    const STORAGE_KEY = "FWWebExHistoryStack";

    const HistoryStack = {
        push: function(url) {
            if (!url) return;
            let stack = HistoryStack._getStack();
            let current = window.location.href;
            if (stack.length === 0 || stack[stack.length - 1] !== current) {
                stack.push(current);
            }
            sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stack));
            if (url !== current) {
                window.location.href = url;
            }
        },

        pop: function() {
            let stack = HistoryStack._getStack();
            let current = stack.pop(); // tira o atual
            let back = stack.pop();    // pega o anterior
            sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stack));
            return back || "#"; // fallback
        },

        clear: function() {
            sessionStorage.removeItem(STORAGE_KEY);
        },

        _getStack: function() {
            try {
                return JSON.parse(sessionStorage.getItem(STORAGE_KEY)) || [];
            } catch (e) {
                return [];
            }
        }
    };

    // Expoe globalmente
    global.FWWebExHistory = HistoryStack;

    // Atalho para uso direto no botao back
    global.popFromCustomHistory = function() {
        return HistoryStack.pop();
    };

    // Atalho de navegacao com empilhamento
    global.navigateTo = function(url) {
        HistoryStack.push(url);
    };

})(window);
