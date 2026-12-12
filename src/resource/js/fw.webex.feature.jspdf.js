(function(root){
    "use strict";
    const VERSION="4.2.1";
    function dependencyError(message,code){
        const error=new Error(message);
        error.name="FWWebExPDFDependencyError";
        error.code=code||"FWPDF_DEPENDENCY_MISSING";
        return error;
    }
    function constructor(){
        return root.jspdf&&root.jspdf.jsPDF;
    }
    const namespace=root.FWWebEx=root.FWWebEx||{};
    const api=namespace.PDF=namespace.PDF||{};
    if(api.__fwwebexJsPDFVersion&&api.__fwwebexJsPDFVersion!==VERSION)
        throw dependencyError(
            "FWWebEx.PDF ja foi inicializado com jsPDF "+
                api.__fwwebexJsPDFVersion+"; a feature solicitou "+VERSION+".",
            "FWPDF_VERSION_CONFLICT"
        );
    api.__fwwebexJsPDFVersion=VERSION;
    api.version=VERSION;
    api.isReady=function(){return typeof constructor()==="function";};
    api.getConstructor=function(){
        const PDF=constructor();
        if(!PDF)throw dependencyError("jsPDF "+VERSION+" nao esta disponivel.");
        return PDF;
    };
    api.whenReady=function(timeout){
        timeout=Number.isFinite(Number(timeout))?Math.max(0,Number(timeout)):10000;
        return new Promise(function(resolve,reject){
            const started=Date.now();
            (function check(){
                if(api.isReady()){resolve(api);return;}
                if(Date.now()-started>=timeout){
                    reject(dependencyError("jsPDF "+VERSION+" nao foi carregado no prazo esperado."));
                    return;
                }
                root.setTimeout(check,25);
            })();
        });
    };
    api.create=function(options){
        return new (api.getConstructor())(options||{});
    };
})(window);
