(function(){

    const input = document.getElementById("FWWebExSearchValue___ID_SEARCH__");

    if (!input) {
        return;
    }

    let FWWebExSearchTimer___ID_SEARCH__;

    // Use 'input' event for better handling of changes (e.g., paste, clear)
    input.addEventListener("input", function(e) {

        clearTimeout(FWWebExSearchTimer___ID_SEARCH__);

        FWWebExSearchTimer___ID_SEARCH__ = setTimeout(() => {

            let term = this.value.trim().toLowerCase();

            // garante que jQuery + DataTable estao carregados
            if (FWWebExHasDataTables()) {
                if ($.fn.DataTable.isDataTable("#__ID_TARGET_TABLE__")) {
                    let table = $("#__ID_TARGET_TABLE__").DataTable();
                    let tableInfo = table.page.info();
                    // Disable ServerSide if FWWebExPanelFilterEx
                    const hasExtendedFilter = FWWebExHasDataTableFilters(table, ['FWWebExPanelFilterEx']);
                    let isServerSide = !hasExtendedFilter?.FWWebExPanelFilterEx && table.settings()[0].oFeatures.bServerSide;
                    // Reset search settings when term is empty
                    if (!term) {
                        table.settings()[0].oInit.FWWebExSearchFilter = {}; // Clear custom search filter
                        if (isServerSide) {
                            table.search('').columns().search('').page(0).draw(); // Reset global and column searches, go to first page
                            table.ajax.reload(); // Reload from server
                        } else {
                            table.search('').columns().search('').page(0).draw(); // Client-side reset
                        }
                        return;
                    }
                    // Handle server-side search
                    if (isServerSide) {
                        let searchFilter = {};
                        const fields = __FIELDS__;
                        fields.fields.forEach(field => {
                            searchFilter[field.data] = term;
                        });
                        table.settings()[0].oInit.FWWebExSearchFilter = searchFilter;
                        table.ajax.reload();
                    } else {
                        // Client-side search
                        // Split the search term by ";" into multiple tokens
                        const terms = term
                            .split(";")
                            .map(t => t.trim().toLowerCase())
                            .filter(t => t.length > 0); // remove empty entries

                        table.rows().every(function () {
                            const rowData = this.data();

                            // Check if any field in the row matches ANY of the terms (local filtering)
                            const match = Object.values(rowData).some(val => {
                                const strVal = String(val).toLowerCase();
                                return terms.some(t => strVal.includes(t));
                            });

                            // Show or hide the row locally based on the match result
                            $(this.node()).toggle(match);
                        });
                    }
                } else {
                    console.warn("Target table #__ID_TARGET_TABLE__ not found to apply search.");
                }
            } else {
                console.error("DataTables plugin is not available. Please check if the JS file has been imported.");
            }

        }, 300); // Debounce 300ms

    });

})();
