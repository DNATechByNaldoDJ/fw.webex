function FWWebExApplyFilters___ID_CONTAINER__(){
    let filters = {};
    document.querySelectorAll("#__ID_CONTAINER___rows .input-group").forEach(row => {
        const field = row.querySelector(".FWWebExField___ID_CONTAINER__").value;
        const value = row.querySelector(".FWWebExValue___ID_CONTAINER__").value;
        if(field && value) filters[field] = value;
    });
    // garante que jQuery + DataTable estao carregados
    if (FWWebExHasDataTables()) {
        // aplica direto na tabela
        if ($.fn.DataTable.isDataTable("#__ID_TARGET_TABLE__")) {
            let table = $("#__ID_TARGET_TABLE__").DataTable();
            table.settings()[0].oInit.FWWebExPanelFilter = filters;
            table.ajax.reload();
        } else {
            console.warn("Target table #__ID_TARGET_TABLE__ not found to apply filters.");
        }
    } else {
        console.error("DataTables plugin is not available. Please check if the JS file has been imported.");
    }
    bootstrap.Modal.getInstance(document.getElementById("__ID_PANEL__")).hide();
}
