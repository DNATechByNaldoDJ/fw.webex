(function () {
    function __fwwebexInitDT() {
        __PRE_INIT_JS__
        const table = new DataTable(
            "#__ID_TABLE__"
            ,__DATATABLE_OPTIONS__
        );
        __POST_INIT_JS__
    }
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", __fwwebexInitDT);
    } else {
        __fwwebexInitDT();
    }
})();
