// Apply filters to the DataTable
function FWWebExDataTableFilterPanelExApplyFilters___ID_CONTAINER__() {
    const container = document.getElementById("__ID_CONTAINER___rows");
    const expression = FWWebExDataTableFilterPanelExBuildExpression___ID_CONTAINER__(container);

    // Validate for missing connectors between conditions
    const invalidConnectorPattern = /\)\s*\w+\s*(?:=|\!=|>|<|>=|<=|LIKE|NOT LIKE|IN|NOT IN)\s*[^()]+(?=\s*(?:\(|$))/i;
    if (invalidConnectorPattern.test(expression)) {
        FWWebExAlert("Invalid filter expression: missing logical connector (AND/OR) between conditions.", 'Alert' , 'warning', { dismissible: true });
        return; // Prevent application if missing connectors
    }

    // Validate for starting with AND/OR
    if (FWWebExAllTrim(expression).startsWith('AND ') || FWWebExAllTrim(expression).startsWith('OR ')) {
        FWWebExAlert("Invalid filter expression: cannot start with AND or OR.", 'Alert' ,'warning', { dismissible: true });
        return; // Prevent application if invalid
    }

    // Validate for ending with AND/OR
    if (FWWebExAllTrim(expression).endsWith(' AND') || FWWebExAllTrim(expression).endsWith(' OR')) {
        FWWebExAlert("Invalid filter expression: cannot end with AND or OR.", 'Alert' ,'warning', { dismissible: true });
        return;
    }

    // Helper function to convert internal filter to SQL expression
    function buildInternalExpression(filter,fieldsTypes) {
        if (!fieldsTypes) {
            console.warn("Field types not provided for internal filter. Skipping internal filter processing.");
            return '';
        }
        const parts = [];
        for (const [field,value] of Object.entries(filter)) {
            if (!fieldsTypes[field]) {
                console.warn(`Field type for ${field} not found. Skipping this condition.`);
                continue;
            }
            const type = fieldsTypes[field];
            let formattedValue;

            if (type === 'C') { // Character
                formattedValue = `'${value.replace(/'/g,"''")}'`;
            } else if (type === 'N') { // Numeric
                formattedValue = value;
            } else if (type === 'D') { // Date
                formattedValue = `'${value.replace(/-/g,'')}'`;
            } else if (type === 'L') { // Logical
                formattedValue = value === 'T' || value === true ? 'T' : 'F';
            } else {
                console.warn(`Unsupported field type ${type} for field ${field}. Skipping.`);
                continue;
            }

            parts.push(`${field} = ${formattedValue}`);
        }
        return parts.join(' AND ');
    }

    // Parse and process internal filter if provided
    let internalExpression = '';
    const jInternalFilter = '__JSON_INTERNAL_FILTER__';
    const jInternalFieldsAndTypes = '__JSON_INTERNAL_FIELDS_AND_TYPES__';

    if (jInternalFilter && jInternalFilter.trim() !== '') {
        try {
            const internalFilter = JSON.parse(jInternalFilter);
            if (Object.keys(internalFilter).length > 0) {
                if (!jInternalFieldsAndTypes) {
                    console.error("jInternalFieldsAndTypes is required when jInternalFilter is provided.");
                    internalExpression = '';
                } else {
                    const fieldsTypes = JSON.parse(jInternalFieldsAndTypes);
                    internalExpression = buildInternalExpression(internalFilter,fieldsTypes);
                }
            }
        } catch (err) {
            console.error("Error parsing jInternalFilter:",err.message);
            internalExpression = '';
        }
    }

    // Combine internal and user expressions
    let hasFilter = false;
    let finalExpression = '';
    if (internalExpression && expression) {
        hasFilter = true;
        finalExpression = `(${internalExpression}) AND (${expression})`;
    } else if (internalExpression) {
        finalExpression = internalExpression;
    } else if (expression) {
        hasFilter = true;
        finalExpression = expression;
    }

    // Encode the final expression
    const encodedExpression = btoa(finalExpression || '');

    // Apply to DataTable
    if (FWWebExHasDataTables()) {
        if ($.fn.DataTable.isDataTable("#__ID_TARGET_TABLE__")) {
            let table = $("#__ID_TARGET_TABLE__").DataTable();
            table.settings()[0].oInit.FWWebExPanelFilterEx = { expression: encodedExpression };
            table.settings()[0].oInit.FWWebExPanelFilterExHasFilter = hasFilter;
            table.ajax.reload();
        } else {
            console.warn("Target table #__ID_TARGET_TABLE__ not found to apply filters.");
        }
    } else {
        console.error("DataTables plugin is not available. Please check if the JS file has been imported.");
    }
    bootstrap.Modal.getInstance(document.getElementById("__ID_PANEL__")).hide();
}
