(
    function(){
        var useLocal = (
            location.protocol === "file:"
        );
        var assets = __jAssets__;
        var styleAssets = [];
        var scriptAssets = [];
        function resolveAssetURL(path) {
            path = String(path || "").trim();
            if (!path) return "";
            if (/^(?:data:|blob:|https?:|file:)/i.test(path)) {
                return path;
            }
            path = path.replace(/\\/g, "/").split(/[?#]/, 1)[0];
            path = path.substring(path.lastIndexOf("/") + 1);
            return new URL("./" + path, document.baseURI).href;
        }
        function ensureLateDOMContentLoadedShim() {
            if (document.__fwwebexLateDCLShim) return;
            document.__fwwebexLateDCLShim = true;
            var origAdd = document.addEventListener;
            if (typeof origAdd !== "function") return;
            document.addEventListener = function(type, listener, options) {
                if (type === "DOMContentLoaded" && document.readyState !== "loading" && typeof listener === "function") {
                    setTimeout(function() {
                        try { listener.call(document, new Event("DOMContentLoaded")); } catch (err) { if (typeof console !== "undefined" && console.error) console.error(err); }
                    }, 0);
                    return;
                }
                return origAdd.call(this, type, listener, options);
            };
        }
        Object.keys(assets).forEach(function(id){
            var asset = assets[id];
            if (!asset) return;
            if (asset.type === "style") {
                styleAssets.push(asset);
            } else if (asset.type === "script") {
                scriptAssets.push(asset);
            }
        });
        styleAssets.forEach(function(asset){
            var assetURL = resolveAssetURL(useLocal ? asset.local : asset.remote);
            if (!assetURL) return;
            var el = document.createElement("link");
            el.rel = "stylesheet";
            el.href = assetURL;
            el.setAttribute("data-id", asset.id);
            document.head.appendChild(el);
        });
        function loadScriptsOrdered() {
            ensureLateDOMContentLoadedShim();
            scriptAssets.forEach(function(asset){
                var assetURL = resolveAssetURL(useLocal ? asset.local : asset.remote);
                if (!assetURL) return;
                var el = document.createElement("script");
                el.src = assetURL;
                el.type = "text/javascript";
                el.async = false;
                el.setAttribute("data-id", asset.id);
                document.head.appendChild(el);
            });
        }
        if (scriptAssets.length > 0) {
            if (document.readyState === "loading") {
                document.addEventListener("DOMContentLoaded", loadScriptsOrdered, { once: true });
            } else {
                loadScriptsOrdered();
            }
        }
    }
)();
