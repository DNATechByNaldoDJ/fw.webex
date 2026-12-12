(function () {
    const bId = "__BROWSE_ID__";
    const expCls = "__EXP_CLS__";
    function bindBranchToggle() {
        const host = document.getElementById(bId);
        if (!host) return;
        const btn = host.querySelector('[data-fwwebex-branch-toggle="' + bId + '"]');
        const leftCol = host.querySelector('[data-fwwebex-layer-col="LEFT"]');
        const centerCol = host.querySelector('[data-fwwebex-layer-col="CENTER"]');
        if (!btn || !leftCol || !centerCol || btn.__fwwebexBranchToggleBound) return;
        btn.__fwwebexBranchToggleBound = true;
        const origMd = Array.from(centerCol.classList || []).filter(function (c) { return /^col-md-\d+$/.test(c); });
        const baseCls = origMd.length ? origMd[0] : "__BASE_CLS__";
        btn.addEventListener("click", function () {
            const willHide = !leftCol.classList.contains("d-none");
            if (willHide) {
                leftCol.classList.add("d-none");
                leftCol.classList.remove("d-flex");
                if (leftCol.style && leftCol.style.setProperty) {
                    leftCol.style.setProperty("display", "none", "important");
                }
                centerCol.classList.remove(baseCls);
                centerCol.classList.add(expCls);
                btn.textContent = "Exibir Filiais";
            } else {
                leftCol.classList.remove("d-none");
                leftCol.classList.add("d-flex");
                if (leftCol.style && leftCol.style.removeProperty) {
                    leftCol.style.removeProperty("display");
                }
                centerCol.classList.remove(expCls);
                centerCol.classList.add(baseCls);
                btn.textContent = "Ocultar Filiais";
            }
            try {
                if (window.jQuery && window.jQuery.fn && window.jQuery.fn.DataTable) {
                    const tbl = host.querySelector("table.dataTable");
                    if (tbl && window.jQuery.fn.DataTable.isDataTable(tbl)) {
                        window.jQuery(tbl).DataTable().columns.adjust();
                    }
                }
                if (typeof window.dispatchEvent === "function" && typeof Event === "function") {
                    window.dispatchEvent(new Event("resize"));
                }
            } catch (e) {}
        });
    }
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", bindBranchToggle);
    } else {
        bindBranchToggle();
    }
})();
