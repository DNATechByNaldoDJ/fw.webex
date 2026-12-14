(function () {
    "use strict";
    if (window.__fwwebexTabsBound) {
        return;
    }
    window.__fwwebexTabsBound = true;

    function emitTabChange(btn, pane) {
        try {
            document.dispatchEvent(new CustomEvent("fwwebex:tab-change", {
                detail: { button: btn || null, pane: pane || null }
            }));
        } catch (e) {}
    }

    function notifyResize() {
        try {
            if (typeof requestAnimationFrame === "function") {
                requestAnimationFrame(function () {
                    window.dispatchEvent(new Event("resize"));
                });
            } else {
                window.dispatchEvent(new Event("resize"));
            }
        } catch (e) {}
    }

    function activateTab(btn) {
        var root = btn && btn.closest ? btn.closest(".fwwebex-tabs") : null;
        if (!root) {
            return;
        }
        var targetSel = btn.getAttribute("data-bs-target") || "";
        var targetPane = targetSel ? document.querySelector(targetSel) : null;
        var nav = btn.closest('[role="tablist"]');
        if (nav) {
            var btns = nav.querySelectorAll('[data-bs-toggle="tab"]');
            for (var i = 0; i < btns.length; i++) {
                btns[i].classList.remove("active");
                btns[i].setAttribute("aria-selected", "false");
            }
        }
        btn.classList.add("active");
        btn.setAttribute("aria-selected", "true");
        if (targetPane && targetPane.parentElement) {
            var panes = targetPane.parentElement.children;
            for (var j = 0; j < panes.length; j++) {
                if (panes[j].classList && panes[j].classList.contains("tab-pane")) {
                    panes[j].classList.remove("show", "active");
                }
            }
            targetPane.classList.add("show", "active");
        }
        emitTabChange(btn, targetPane);
        notifyResize();
    }

    document.addEventListener("shown.bs.tab", function (ev) {
        emitTabChange(ev && ev.target ? ev.target : null, null);
        notifyResize();
    });
    document.addEventListener("click", function (ev) {
        var btn = ev.target && ev.target.closest ? ev.target.closest('.fwwebex-tabs [data-bs-toggle="tab"]') : null;
        if (!btn) {
            return;
        }
        if (window.bootstrap && window.bootstrap.Tab) {
            if (!btn.classList.contains("active")) {
                try {
                    window.bootstrap.Tab.getOrCreateInstance(btn).show();
                } catch (e) {
                    activateTab(btn);
                }
            }
            return;
        }
        ev.preventDefault();
        activateTab(btn);
    });
})();
