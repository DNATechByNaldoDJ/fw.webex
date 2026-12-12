function FWWebExDataTableFormLookup(button,fieldName,type,source) {
    const scope = button && button.closest ? (button.closest('form') || document) : document;
    const field = scope.querySelector('[name="'+fieldName+'"]');

    if (!field) {
        return;
    }

    if (type === 'fixed') {
        const values = source.split(';').map(function(item) {
            const parts = item.split('=');
            return {
                value: (parts[0] || '').trim(),
                label: (parts[1] || parts[0] || '').trim()
            };
        }).filter(function(item) {
            return item.value !== '';
        });

        const message = values.map(function(item) {
            return item.value+' - '+item.label;
        }).join('\n');
        const selected = window.prompt(message,field.value || '');

        if (selected !== null) {
            field.value = selected;
            field.dispatchEvent(new Event('change',{ bubbles: true }));
        }
    } else if (type === 'url') {
        window.open(source,'_blank','width=900,height=600');
    } else {
        FWWebExAlert('Lookup nao configurado para '+fieldName,'Lookup','info',{ dismissible: true });
    }
}
