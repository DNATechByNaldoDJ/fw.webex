(function(root){
    "use strict";
    const namespace=root.FWWebEx=root.FWWebEx||{};
    const api=namespace.PDF=namespace.PDF||{};
    function dependencyError(message){
        const error=new Error(message);
        error.name="FWWebExPDFDependencyError";
        error.code="FWPDF_HTML_DEPENDENCY_MISSING";
        return error;
    }
    function renderError(cause){
        const message=cause&&cause.message?
            cause.message:"Falha desconhecida durante a renderizacao HTML.";
        const error=new Error("Nao foi possivel renderizar o HTML no PDF: "+message);
        error.name="FWWebExPDFRenderError";
        error.code="FWPDF_HTML_RENDER_FAILED";
        error.cause=cause;
        return error;
    }
    api.hasHTMLSupport=function(){
        return typeof api.create==="function"&&typeof root.html2canvas==="function"&&
            !!root.DOMPurify&&typeof root.DOMPurify.sanitize==="function";
    };
    api.whenHTMLReady=function(timeout){
        timeout=Number.isFinite(Number(timeout))?Math.max(0,Number(timeout)):10000;
        return new Promise(function(resolve,reject){
            const started=Date.now();
            (function check(){
                if(api.hasHTMLSupport()){resolve(api);return;}
                if(Date.now()-started>=timeout){
                    reject(dependencyError(
                        "html2canvas e DOMPurify nao foram carregados no prazo esperado."));
                    return;
                }
                root.setTimeout(check,25);
            })();
        });
    };
    api.renderElement=async function(source,options){
        options=options||{};
        if(source==null)throw renderError(new Error(
            "Informe um elemento DOM ou uma string HTML."));
        if(typeof api.whenReady==="function")
            await api.whenReady(options.timeout);
        await api.whenHTMLReady(options.timeout);
        if(options.sanitize!==false){
            if(typeof source==="string"){
                source=root.DOMPurify.sanitize(source,options.sanitizeOptions||{});
            }else if(source&&source.nodeType===1&&source.ownerDocument&&source.outerHTML){
                const host=source.ownerDocument.createElement("div");
                host.innerHTML=root.DOMPurify.sanitize(
                    source.outerHTML,options.sanitizeOptions||{});
                source=host.firstElementChild||host;
            }
        }
        let pdf;
        try{pdf=options.pdf||api.create(options.documentOptions);}
        catch(error){throw error;}
        const htmlOptions=Object.assign({},options.htmlOptions||{});
        const userCallback=htmlOptions.callback;
        return new Promise(function(resolve,reject){
            htmlOptions.callback=function(document){
                try{
                    if(typeof userCallback==="function")userCallback(document);
                    resolve(document);
                }catch(error){reject(renderError(error));}
            };
            try{
                const worker=pdf.html(source,htmlOptions);
                if(worker&&typeof worker.catch==="function")
                    worker.catch(function(error){reject(renderError(error));});
            }catch(error){reject(renderError(error));}
        });
    };
})(window);
