//FWWebExHasDataTables:Utilitario para verificar se jQuery + DataTables estao disponiveis
function FWWebExHasDataTables() {
    return !!(FWWebExHasJQuery() && $?.fn && $.fn?.DataTable && $.fn.DataTable?.isDataTable);
}

/**
* FWWebExHasDataTableFilters
*
* Checks if custom filters exist in a DataTable instance.
* Validates if table exists and returns a map of filter names to boolean values.
* Uses FWWebExPanelFilterExHasFilter flag for ExtendedFilter state.
*
* @param {object} table - DataTable instance.
* @param {Array<string>} filterNames - List of filter property names to check.
* @param {object} defaults - Default boolean values for each filter (optional).
* @returns {object|false} An object with filter names mapped to true/false, or false if table is invalid.
*/
function FWWebExHasDataTableFilters(table, filterNames = [], defaults = {}) {

    if (!table || typeof table.settings !== 'function') {
        console.warn("FWWebExHasDataTableFilters: invalid or missing DataTable instance.");
        return false;
    }

    const oInit = table.settings()[0]?.oInit || {};

    // Build hasFilter object with safe defaults
    const hasFilter = filterNames.reduce((acc, name) => {
        const fallback = defaults[name] ?? false;
        const f = oInit[name];
        acc[name] = (f && typeof f === 'object' && Object.keys(f).length > 0) ? true : fallback;
        return acc;
    }, {});

    // Use the dedicated flag for ExtendedFilter if available
    if ('FWWebExPanelFilterExHasFilter' in oInit) {
        hasFilter['FWWebExPanelFilterEx'] = !!oInit.FWWebExPanelFilterExHasFilter;
    }

    return hasFilter;
}

/**
* FWWebExGetDataTableFilters
*
* Retrieves custom filters from a DataTable instance.
* Validates if table exists, applies safe defaults,
* and clears other filters when ExtendedFilter is defined with expression.
*
* @param {object} table - DataTable instance.
* @param {Array<string>} filterNames - List of filter property names to retrieve.
* @param {object} defaults - Default values for each filter (optional).
* @returns {object} An object with the requested filters.
*/
function FWWebExGetDataTableFilters(table, filterNames = [], defaults = {}) {

    if (!table || typeof table.settings !== 'function') {
        console.warn("FWWebExGetDataTableFilters: invalid or missing DataTable instance.");
        return {};
    }

    const oInit = table.settings()[0]?.oInit || {};

    // Build filters object with safe defaults
    const filters = filterNames.reduce((acc, name) => {
        const fallback = defaults[name] || {};
        const f = oInit[name];
        acc[name] = (f && typeof f === 'object') ? f : fallback;
        return acc;
    }, {});

    // ExtendedFilter logic
    const extendedFilter = filters['FWWebExPanelFilterEx'] || {};
    const extendedFilterExpression = extendedFilter["expression"] || '';
    const hasExtendedFilter = FWWebExHasDataTableFilters(table, ['FWWebExPanelFilterEx']);

    if (hasExtendedFilter?.FWWebExPanelFilterEx && Object.keys(extendedFilter).length > 0 && extendedFilterExpression !== '') {
        // Clear all filters except ExtendedFilter itself
        Object.keys(filters).forEach(key => {
            if (key !== 'FWWebExPanelFilterEx') {
                Object.keys(filters[key]).forEach(k => delete filters[key][k]);
            }
        });
    }

    return filters;
}
