(function(root){
    'use strict';
    const fw=root.FWWebEx=root.FWWebEx||{};
    if(fw.Loader)return;
    const running=new WeakMap();
    const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    function run(host,task,render){
        if(running.has(host))return running.get(host);
        const loader=host.querySelector('[data-fw-loader]');
        const status=host.querySelector('[data-fw-status]');
        const retry=host.querySelector('[data-fw-retry]');
        host.setAttribute('aria-busy','true');
        if(loader)loader.hidden=false;
        if(status)status.textContent='Carregando dados...';
        if(retry)retry.disabled=true;
        const pending=(async()=>{
            try{
                await paint();
                const data=await task();
                await render(data);
                if(status)status.textContent='Carregamento concluido.';
                return true;
            }catch(error){
                if(status)status.textContent='Falha: '+(error.message||String(error));
                return false;
            }finally{
                host.setAttribute('aria-busy','false');
                if(loader)loader.hidden=true;
                if(retry)retry.disabled=false;
                running.delete(host);
            }
        })();
        running.set(host,pending);
        return pending;
    }
    fw.Loader={run,paint};
})(window);
