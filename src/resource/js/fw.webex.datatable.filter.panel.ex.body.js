// Create a private context for this instance using an IIFE
const FWWebExDataTableFilterPanelExContext___ID_CONTAINER__ = (function() {
    // Initialize fields and types for this instance
    const fields = __FIELDS__;
    const fieldsTypes = {};
    fields.fields.forEach(field => {
        fieldsTypes[field.data] = field.advplDataType;
    });
    const operatorsByType = {
        'C': ['=','!=','>','<','>=','<=','LIKE','NOT LIKE','IN','NOT IN'],
        'N': ['=','!=','>','<','>=','<=','IN','NOT IN'],
        'D': ['=','!=','>','<','>=','<=','IN','NOT IN'],
        'L': ['=','!=']
    };

    // Return context accessor
    return function() {
        return { fields,fieldsTypes,operatorsByType };
    };
})();

// Update field options based on selected field type
function FWWebExDataTableFilterPanelExUpdateField___ID_CONTAINER__(row) {
    const context = FWWebExDataTableFilterPanelExContext___ID_CONTAINER__();
    const field = row.querySelector('.field').value;
    const type = context.fieldsTypes[field];
    const selectOp = row.querySelector('.operator');
    selectOp.innerHTML = '';
    context.operatorsByType[type].forEach(op => {
        const opt = document.createElement('option');
        opt.value = op;
        opt.textContent = op;
        selectOp.appendChild(opt);
    });
    let valueInput = row.querySelector('.value');
    let newValue;
    if (type === 'L') {
        const select = document.createElement('select');
        select.className = 'form-select value';
        select.innerHTML = `
            <option value="T">True</option>
            <option value="F">False</option>
        `;
        valueInput.replaceWith(select);
        newValue = select;
        newValue.addEventListener('change',FWWebExDataTableFilterPanelExUpdatePreview___ID_CONTAINER__);
    } else {
        const input = document.createElement('input');
        input.className = 'form-control value';
        input.placeholder = '...';
        if (type === 'D') input.type = 'date';
        else if (type === 'N') input.type = 'number';
        else input.type = 'text';
        valueInput.replaceWith(input);
        newValue = input;
        newValue.addEventListener('input',FWWebExDataTableFilterPanelExUpdatePreview___ID_CONTAINER__);
    }
    FWWebExDataTableFilterPanelExUpdatePreview___ID_CONTAINER__();
}

// Handle connector change
function FWWebExDataTableFilterPanelExHandleConnectorChange___ID_CONTAINER__(e) {
    const select = e.target;
    const newVal = select.value;
    if (newVal === '') {
        const item = select.closest('.filter-condition, .filter-group-wrapper');
        if (item && item.nextElementSibling) {
            FWWebExAlert("Cannot delete/clear AND/OR unless the subsequent expression has been deleted.", 'Alert', 'warning', { dismissible: true });
            select.value = select.dataset.oldValue || 'AND';
            return;
        }
    }
    select.dataset.oldValue = newVal;
    FWWebExDataTableFilterPanelExUpdatePreview___ID_CONTAINER__();
}

// Add a new condition row
function FWWebExDataTableFilterPanelExAddCondition___ID_CONTAINER__(container) {
    const context = FWWebExDataTableFilterPanelExContext___ID_CONTAINER__();
    const children = Array.from(container.children);
    const preview = FWWebExAllTrim(FWWebExDataTableFilterPanelExGetPreview___ID_CONTAINER__());
    if (children.length > 0) {
        const lastChild = children[children.length - 1];
        if (lastChild.classList.contains('filter-condition')) {
            const field = lastChild.querySelector('.field').value;
            const op = lastChild.querySelector('.operator').value;
            const value = lastChild.querySelector('.value').value.trim();
            if (!field || !op || !value) {
                FWWebExAlert("Complete the previous condition before adding a new one.", 'Alert','warning', { dismissible: true });
                return;
            }
        } else if (lastChild.classList.contains('filter-group-wrapper')) {
            const innerConditions = lastChild.querySelector('.conditions');
            if (innerConditions.children.length === 0) {
                FWWebExAlert("Add at least one condition to the previous group before adding a new one.", 'Alert','warning', { dismissible: true });
                return;
            }
        }
    }
    if ((preview && children.length > 0) || (!preview && children.length - 2 > 0)) {
        const lastChild = children[children.length - 1];
        let lastConnector;
        if (lastChild.classList.contains('filter-condition')) {
            lastConnector = lastChild.querySelector(':scope > .connector');
        } else if (lastChild.classList.contains('filter-group-wrapper')) {
            lastConnector = lastChild.querySelector('.mt-2 .connector');
        }
        if (!lastConnector || lastConnector.value === '') {
            FWWebExAlert("Inconsistency: there must be an AND or OR operator before adding a new condition or Group.", 'Alert','warning', { dismissible: true });
            return;
        }
    }
    const row = document.createElement('div');
    row.className = 'filter-condition input-group input-group-sm mb-2';
    row.setAttribute("style", "display:flex; gap:1px; align-items:center;");
    let html = `
        <select class="form-select field" style="max-width: 20ch;"></select>
        <select class="form-select operator" style="max-width: 15ch;"></select>
        <input type="text" class="form-control value" placeholder="..." style="flex:1;">
        <select class="form-select connector" style="max-width: 95px;">
            <option value=""></option>
            <option>AND</option>
            <option>OR</option>
        </select>
        <button class="btn btn-outline-danger remove-btn" type="button">x</button>
    `;
    row.innerHTML = html;
    container.appendChild(row);
    const selectField = row.querySelector('.field');
    context.fields.fields.forEach(field => {
        const opt = document.createElement('option');
        opt.value = field.data.trim();
        opt.textContent = field.title.trim();
        selectField.appendChild(opt);
    });
    selectField.addEventListener('change',() => { FWWebExDataTableFilterPanelExUpdateField___ID_CONTAINER__(row); });
    const operatorSelect = row.querySelector('.operator');
    operatorSelect.addEventListener('change',FWWebExDataTableFilterPanelExUpdatePreview___ID_CONTAINER__);
    const valueEl = row.querySelector('.value');
    valueEl.addEventListener('input',FWWebExDataTableFilterPanelExUpdatePreview___ID_CONTAINER__);
    const connectorEl = row.querySelector(':scope > .connector');
    if (connectorEl) connectorEl.addEventListener('change',FWWebExDataTableFilterPanelExHandleConnectorChange___ID_CONTAINER__);
    row.querySelector('.remove-btn').addEventListener('click',() => { row.remove(); FWWebExDataTableFilterPanelExUpdatePreview___ID_CONTAINER__(); });
    if (selectField.value) FWWebExDataTableFilterPanelExUpdateField___ID_CONTAINER__(row);
    FWWebExDataTableFilterPanelExUpdatePreview___ID_CONTAINER__();
}

// Add a new group
function FWWebExDataTableFilterPanelExAddGroup___ID_CONTAINER__(container) {
    const children = Array.from(container.children);
    const preview = FWWebExAllTrim(FWWebExDataTableFilterPanelExGetPreview___ID_CONTAINER__());
    if (children.length > 0) {
        const lastChild = children[children.length - 1];
        if (lastChild.classList.contains('filter-condition')) {
            const field = lastChild.querySelector('.field').value;
            const op = lastChild.querySelector('.operator').value;
            const value = lastChild.querySelector('.value').value.trim();
            if (!field || !op || !value) {
                FWWebExAlert("Complete the previous condition before adding a new one.", 'Alert' ,'warning', { dismissible: true });
                return;
            }
        } else if (lastChild.classList.contains('filter-group-wrapper')) {
            const innerConditions = lastChild.querySelector('.conditions');
            if (innerConditions.children.length === 0) {
                FWWebExAlert("Add at least one condition to the previous group before adding a new one.", 'Alert' ,'warning', { dismissible: true });
                return;
            }
        }
    }
    if ((preview && children.length > 0) || (!preview && children.length - 3 > 0)) {
        const lastChild = children[children.length - 1];
        let lastConnector;
        if (lastChild.classList.contains('filter-condition')) {
            lastConnector = lastChild.querySelector(':scope > .connector');
        } else if (lastChild.classList.contains('filter-group-wrapper')) {
            lastConnector = lastChild.querySelector('.mt-2 .connector');
        }
        if (!lastConnector || lastConnector.value === '') {
            FWWebExAlert("Inconsistency: there must be an AND or OR operator before adding a new condition or Group.", 'Alert' , 'warning', { dismissible: true });
            return;
        }
    }
    const wrapper = document.createElement('div');
    wrapper.className = 'filter-group-wrapper mb-2';
    wrapper.setAttribute("style", "display:flex; gap:1px; align-items:center;");
    const group = document.createElement('div');
    group.className = 'filter-group border p-2';
    group.setAttribute("style", "flex:1;");
    group.innerHTML = `
        <div class="conditions"></div>
        <div class="mt-2 d-flex">
            <button class="btn btn-sm add-condition">(+)Expr.</button>
            <button class="btn btn-sm add-group ms-1">(+)(Expr.)</button>
            <select class="form-select connector ms-1" style="max-width: 95px;">
                <option value=""></option>
                <option>AND</option>
                <option>OR</option>
            </select>
            <button class="btn btn-sm btn-outline-danger remove-btn ms-1">x</button>
        </div>
    `;
    wrapper.appendChild(group);
    container.appendChild(wrapper);
    group.querySelector('.add-condition').addEventListener('click',() => { FWWebExDataTableFilterPanelExAddCondition___ID_CONTAINER__(group.querySelector('.conditions')); });
    group.querySelector('.add-group').addEventListener('click',() => { FWWebExDataTableFilterPanelExAddGroup___ID_CONTAINER__(group.querySelector('.conditions')); });
    group.querySelector('.remove-btn').addEventListener('click',() => { wrapper.remove(); FWWebExDataTableFilterPanelExUpdatePreview___ID_CONTAINER__(); });
    const connectorEl = group.querySelector('.mt-2 .connector');
    if (connectorEl) connectorEl.addEventListener('change',FWWebExDataTableFilterPanelExHandleConnectorChange___ID_CONTAINER__);
    FWWebExDataTableFilterPanelExUpdatePreview___ID_CONTAINER__();
}

// Build SQL-like expression from conditions
function FWWebExDataTableFilterPanelExBuildExpression___ID_CONTAINER__(container) {
    const context = FWWebExDataTableFilterPanelExContext___ID_CONTAINER__();
    const parts = [];
    const children = Array.from(container.children);
    children.forEach((child,index) => {
        if (child.classList.contains('filter-condition')) {
            const connectorEl = child.querySelector(':scope > .connector');
            const connector = connectorEl ? connectorEl.value : '';
            const field = child.querySelector('.field').value;
            const op = child.querySelector('.operator').value;
            const valueEl = child.querySelector('.value');
            let value = valueEl.value.trim();
            const type = context.fieldsTypes[field];

            // Basic validation: skip incomplete conditions
            if (!field || !op || !value) {
                console.warn(`Incomplete condition ignored: field=${field},op=${op},value=${value}`);
                return; // Skip to avoid invalid SQL
            }

            if (type === 'D' && value) {
                value = value.replace(/-/g,'');
            }
            let cond;
            if (op === 'LIKE' || op === 'NOT LIKE') {
                value = `'%${value.replace(/'/g,"''")}%'`;
                cond = `${field} ${op} ${value}`;
            } else if (op === 'IN' || op === 'NOT IN') {
                const values = value.split(',').map(v => v.trim()).filter(v => v);
                if (values.length === 0) {
                    console.warn(`Empty list in IN/NOT IN ignored for field=${field}`);
                    return; // Skip empty lists
                }
                const formatted = values.map(v => {
                    if (type === 'N') return v;
                    return `'${v.replace(/'/g,"''")}'`;
                });
                cond = `${field} ${op} (${formatted.join(',')})`;
            } else {
                if (type !== 'N') {
                    value = `'${value.replace(/'/g,"''")}'`;
                } else if (type === 'N' && isNaN(parseFloat(value))) {
                    console.warn(`Non-numeric value ignored for field=${field}`);
                    return; // Skip non-numeric values for numeric fields
                }
                cond = `${field} ${op} ${value}`;
            }
            // Append connector only if not the last child and connector is valid
            if (index < children.length - 1 && connector) {
                parts.push(cond+' '+connector);
            } else {
                parts.push(cond);
            }
        } else if (child.classList.contains('filter-group-wrapper')) {
            const connectorEl = child.querySelector('.mt-2 .connector');
            const connector = connectorEl ? connectorEl.value : '';
            const innerExpr = FWWebExDataTableFilterPanelExBuildExpression___ID_CONTAINER__(child.querySelector('.conditions'));
            if (innerExpr) {
                // Append connector only if not the last child and connector is valid
                if (index < children.length - 1 && connector) {
                    parts.push(`(${innerExpr}) ${connector}`);
                } else {
                    parts.push(`(${innerExpr})`);
                }
            }
        }
    });
    return parts.join(' ');
}

// Update preview textarea with current expression
function FWWebExDataTableFilterPanelExUpdatePreview___ID_CONTAINER__() {
    const container = document.getElementById("__ID_CONTAINER___rows");
    const expression = FWWebExDataTableFilterPanelExBuildExpression___ID_CONTAINER__(container);
    document.getElementById("__ID_CONTAINER___preview").value = expression;
}

// Get preview textarea with current expression
function FWWebExDataTableFilterPanelExGetPreview___ID_CONTAINER__() {
    return(document.getElementById("__ID_CONTAINER___preview").value);
}
