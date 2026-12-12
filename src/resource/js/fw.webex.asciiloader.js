// ===============================
// REGISTRO DO LOADER
// ===============================
FWWebExWaitForElementID("__ASCII_LOADER_ID__", function(el){

    FWWebEx.Ready.withDependencies(
        [
            'FWWebEx:jquery:ready',
            'FWWebEx:ascii:ready'
        ],
        function () {

            const id = "__ASCII_LOADER_ID__";

            FWWebExAsciiEngine.register(id,{
                el: el
                ,frames: __ASCII_LOADER_FRAMES__   //Compatibilidade
                ,script: (__ASCII_LOADER_SCRIPT__ ? __ASCII_LOADER_SCRIPT__ : null) //NOVO (preferencial)
                ,text: "__ASCII_LOADER_TEXT__"
                ,interval: __ASCII_LOADER_INTERVAL__
                ,autoStart: __ASCII_LOADER_AUTO_START__
                ,maxLines: __ASCII_LOADER_MAXLINES__
                ,frameTimeFactor: __ASCII_FRAME_TIME_FACTOR__ || .5
                ,maxFrameTime: __ASCII_FRAME_MAX_FRAME_TIME__
            });

            // ======================================
            // API LOCAL (SEM POLUIR GLOBAL)
            // ======================================
            el.__ascii = {
                start: () => FWWebExAsciiEngine.run(id),
                stop:  () => FWWebExAsciiEngine.stop(id),
                load:  (script) => FWWebExAsciiEngine.loadScript(id, script)
            };
        }
    );

});
