(function(){
    const root=document.getElementById("__ID__");
    if(!root||root.__labelPDF)return;
    Promise.resolve().then(function(){
        const labels=window.FWWebExLabels;
        if(!labels||!labels.contract||!labels.renderer||!labels.layout)
            throw new Error("FWWebEx Labels: runtime compartilhado indisponivel.");
        root.__labelPDF={
            generate:labels.renderer.generate,
            normalize:labels.contract.normalize,
            serialize:labels.contract.serialize,
            validate:labels.contract.validate,
            resolveLayout:labels.layout.resolve,
            layout:labels.layout
        };
    });
})();
