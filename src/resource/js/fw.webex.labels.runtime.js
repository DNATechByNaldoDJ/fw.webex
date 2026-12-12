(function(){
    const installed=window.FWWebExLabels;
    if(installed&&installed.contract&&installed.renderer&&installed.layout&&
        installed.geometry&&typeof installed.geometry.pageRotationGeometry==="function"&&
        installed.snap&&typeof installed.snap.resolve==="function"&&
        typeof installed.contract.normalize==="function"&&
        typeof installed.contract.createSampleRecords==="function"&&
        typeof installed.renderer.generate==="function"&&
        typeof installed.layout.resolve==="function"&&
        typeof installed.layout.arrange==="function")return;
    const SCHEMA="fwwebex.labels",CONTRACT_VERSION=2;
    const UNSAFE_PATH_SEGMENTS=new Set(["__proto__","prototype","constructor"]);
    function clone(value){return value==null?value:JSON.parse(JSON.stringify(value));}
    function defined(value,fallback){return value===undefined||value===null?fallback:value;}
    function finite(value,fallback){
        const number=Number(value);return Number.isFinite(number)?number:fallback;
    }
    function contractError(code,message,path){
        const problem=issue(code,"error",path||"",message,"Corrija o contrato e tente novamente.");
        const error=new Error(message);error.name="FWWebExLabelContractError";
        error.code=code;error.issues=[problem];return error;
    }
    function pointer(){
        return "/"+Array.prototype.slice.call(arguments).map(function(part){
            return String(part).replace(/~/g,"~0").replace(/\//g,"~1");
        }).join("/");
    }
    function pathParts(path){
        const source=String(path||"");
        if(!source||source.charAt(0)==="."||source.charAt(source.length-1)==="."||
            source.indexOf("..")>=0)return null;
        const parts=source.split(".");
        return parts.every(function(part){
            return /^[A-Za-z_][A-Za-z0-9_]*$/.test(part)&&
                !UNSAFE_PATH_SEGMENTS.has(part);
        })?parts:null;
    }
    function isSafePath(path){return pathParts(path)!==null;}
    function normalizeInsets(value,fallback){
        fallback=finite(fallback,0);
        if(typeof value==="number")return {top:value,right:value,bottom:value,left:value};
        value=value&&typeof value==="object"?value:{};
        const vertical=finite(value.y,fallback),horizontal=finite(value.x,fallback);
        return {
            top:finite(value.top,vertical),
            right:finite(value.right,horizontal),
            bottom:finite(value.bottom,vertical),
            left:finite(value.left,horizontal)
        };
    }
    function insetBox(box,insets){
        return {
            x:box.x+insets.left,y:box.y+insets.top,
            width:box.width-insets.left-insets.right,
            height:box.height-insets.top-insets.bottom
        };
    }
    function outsetBox(box,insets){
        return {
            x:box.x-insets.left,y:box.y-insets.top,
            width:box.width+insets.left+insets.right,
            height:box.height+insets.top+insets.bottom
        };
    }
    function elementBoxModel(element,boxOverride){
        element=element&&typeof element==="object"?element:{};
        const source=boxOverride&&typeof boxOverride==="object"?
                boxOverride:(element.box||{}),
            elementBox={
                x:finite(source.x,0),y:finite(source.y,0),
                width:finite(source.width,0),height:finite(source.height,0)
            },type=String(element.type||"").toLowerCase();
        let margin=normalizeInsets(0,0),padding=normalizeInsets(0,0),
            contentInsets=normalizeInsets(0,0),quietZone=0;
        if(type==="text"){
            const style=element.style||{};
            margin=normalizeInsets(style.margin,0);
            padding=normalizeInsets(style.padding,0);
            contentInsets=clone(padding);
        }else if(type==="container"){
            padding=normalizeInsets(element.layout&&element.layout.padding,0);
            contentInsets=clone(padding);
        }else if(type==="barcode"){
            quietZone=finite(element.quietZone,0);
            contentInsets.left=quietZone;contentInsets.right=quietZone;
        }
        return {
            elementBox:elementBox,outerBox:clone(elementBox),
            marginBox:outsetBox(elementBox,margin),
            contentBox:insetBox(elementBox,contentInsets),
            margin:margin,padding:padding,contentInsets:contentInsets,
            quietZone:quietZone
        };
    }
    function minimumStructuralBox(element){
        element=element&&typeof element==="object"?element:{};
        const type=String(element.type||"").toLowerCase();
        if(type==="text"){
            const style=element.style||{},padding=normalizeInsets(style.padding,0),
                minimumFont=Math.max(.1,finite(style.minFontSize,3)),
                lineHeight=Math.max(.5,finite(style.lineHeightFactor,1.15)),
                contentHeight=minimumFont*.352778*lineHeight;
            return {width:Math.max(0,padding.left)+Math.max(0,padding.right)+.1,
                height:Math.max(0,padding.top)+Math.max(0,padding.bottom)+contentHeight,
                contentWidth:.1,contentHeight:contentHeight};
        }
        if(type==="barcode"){
            const quiet=Math.max(0,finite(element.quietZone,0)),
                module=Math.max(.1,finite(element.minModuleWidth,.1)),
                readable=element.displayValue!==false?
                    Math.max(.1,finite(element.humanReadableMinFontSize,3))*.352778+
                        Math.max(0,finite(element.textMargin,0)):0;
            return {width:quiet*2+module,height:readable+.1,
                contentWidth:module,contentHeight:readable+.1};
        }
        if(type==="container"){
            const padding=normalizeInsets(element.layout&&element.layout.padding,0);
            return {width:Math.max(0,padding.left)+Math.max(0,padding.right)+.1,
                height:Math.max(0,padding.top)+Math.max(0,padding.bottom)+.1,
                contentWidth:.1,contentHeight:.1};
        }
        return {width:.1,height:.1,contentWidth:.1,contentHeight:.1};
    }
    function normalizeEditor(value){
        const source=value&&typeof value==="object"&&!Array.isArray(value)?value:{},
            grid=source.grid&&typeof source.grid==="object"&&!Array.isArray(source.grid)?
                source.grid:{},
            snap=source.snap&&typeof source.snap==="object"&&!Array.isArray(source.snap)?
                source.snap:{},
            guides=(Array.isArray(source.guides)?source.guides:[]).map(function(guide,index){
                if(!guide||typeof guide!=="object"||Array.isArray(guide))return null;
                const axis=guide.axis==="x"||guide.axis==="vertical"?"x":
                    guide.axis==="y"||guide.axis==="horizontal"?"y":null,
                    position=Number(guide.position);
                if(!axis||!Number.isFinite(position))return null;
                const normalized={axis:axis,position:position};
                if(guide.id!==undefined)normalized.id=String(guide.id);
                if(guide.name!==undefined)normalized.name=String(guide.name);
                else if(guide.label!==undefined)normalized.name=String(guide.label);
                if(guide.locked!==undefined)normalized.locked=guide.locked===true;
                normalized.order=index;
                return normalized;
            }).filter(Boolean).map(function(guide){delete guide.order;return guide;});
        return {
            grid:{
                enabled:grid.enabled===true,
                step:Math.max(.01,finite(grid.step,1))
            },
            snap:{
                enabled:snap.enabled===true,
                tolerancePx:Math.max(0,finite(snap.tolerancePx,8)),
                referenceElementId:snap.referenceElementId==null?null:
                    String(snap.referenceElementId),
                chainMode:snap.chainMode===true
            },
            guides:guides
        };
    }
    function getPath(source,path){
        if(!path)return source;
        const parts=pathParts(path);if(!parts)return undefined;
        return parts.reduce(function(current,key){
            if(current===undefined||current===null||
                !Object.prototype.hasOwnProperty.call(Object(current),key))return undefined;
            return current[key];
        },source);
    }
    function setPath(target,path,value){
        const keys=pathParts(path);
        if(!keys)throw contractError("VARIABLE_PATH_UNSAFE","Caminho de variavel inseguro: "+path+".","");
        let current=target;
        keys.forEach(function(key,index){
            if(index===keys.length-1)current[key]=value;
            else{
                if(!Object.prototype.hasOwnProperty.call(current,key)||!current[key]||
                    typeof current[key]!=="object"||Array.isArray(current[key]))current[key]={};
                current=current[key];
            }
        });
        return target;
    }
    function normalizeElement(source,index,sourceVersion){
        source=source||{};
        const type=String(source.type||"text").toLowerCase();
        const flatBox=source.box||{x:source.x,y:source.y,width:source.width,height:source.height};
        const element={
            id:String(source.id||("element-"+(index+1))),
            name:String(defined(source.name,"")),
            type:type,
            template:String(defined(source.template,defined(source.value,""))),
            box:{
                x:finite(flatBox.x,0),y:finite(flatBox.y,0),
                width:finite(flatBox.width,0),height:finite(flatBox.height,0)
            },
            rotation:finite(source.rotation,0),
            zIndex:finite(source.zIndex,index),
            locked:source.locked===true,
            hidden:source.hidden===true,
            containerId:source.containerId==null?null:String(source.containerId)
        };
        if(type==="text"){
            const style=source.style||{},fit=source.fit||{};
            element.style={
                fontFamily:String(defined(style.fontFamily,defined(source.fontFamily,"helvetica"))),
                fontSize:finite(defined(style.fontSize,source.fontSize),10),
                minFontSize:finite(defined(style.minFontSize,source.minFontSize),3),
                fontStyle:String(defined(style.fontStyle,source.bold===true?"bold":"normal")),
                color:String(defined(style.color,defined(source.color,"#000000"))),
                lineHeightFactor:finite(defined(style.lineHeightFactor,source.lineHeightFactor),1.15),
                letterSpacing:finite(defined(style.letterSpacing,source.letterSpacing),0),
                align:String(defined(style.align,defined(source.align,"left"))),
                verticalAlign:String(defined(style.verticalAlign,defined(source.verticalAlign,"top"))),
                padding:normalizeInsets(defined(style.padding,source.padding),0),
                margin:normalizeInsets(defined(style.margin,source.margin),0)
            };
            const legacyShrink=source.overflow==="shrink";
            element.fit={
                mode:String(defined(fit.mode,legacyShrink||source.autoFit!==false?"shrink":"none")),
                maxLines:Math.max(1,finite(defined(fit.maxLines,source.maxLines),999)),
                overflow:String(defined(fit.overflow,source.overflow==="shrink"?"error":defined(source.overflow,"error")))
            };
            element.textOptions=clone(source.textOptions||{});
        }else if(type==="barcode"){
            const legacyOptions=source.barcodeOptions||{};
            const legacyFontSize=sourceVersion===1&&source.humanReadableFontSize==null&&
                legacyOptions.fontSize!=null?finite(legacyOptions.fontSize,16)*0.75:
                defined(source.humanReadableFontSize,legacyOptions.fontSize);
            const legacyTextMargin=sourceVersion===1&&source.textMargin==null&&
                legacyOptions.textMargin!=null?finite(legacyOptions.textMargin,2)*
                    0.2645833333:defined(source.textMargin,legacyOptions.textMargin);
            element.format=String(defined(source.format,"CODE128")).toUpperCase();
            element.fallbackFormat=String(defined(source.fallbackFormat,"CODE128")).toUpperCase();
            element.displayValue=defined(source.displayValue,
                source.barcodeOptions&&source.barcodeOptions.displayValue)!==false;
            element.quietZone=finite(source.quietZone,0);
            element.minModuleWidth=finite(source.minModuleWidth,0);
            element.overflow=String(defined(source.overflow,"error"));
            element.humanReadableFontSize=finite(legacyFontSize,16);
            element.humanReadableMinFontSize=finite(source.humanReadableMinFontSize,
                Math.min(element.humanReadableFontSize,6));
            element.humanReadableFontFamily=String(defined(source.humanReadableFontFamily,
                source.barcodeOptions&&source.barcodeOptions.font||"courier"));
            element.humanReadableFontStyle=String(defined(source.humanReadableFontStyle,
                source.barcodeOptions&&source.barcodeOptions.fontOptions||"normal"));
            element.humanReadableColor=String(defined(source.humanReadableColor,
                source.barcodeOptions&&source.barcodeOptions.lineColor||"#000000"));
            element.humanReadablePosition=String(defined(source.humanReadablePosition,
                source.barcodeOptions&&source.barcodeOptions.textPosition||"bottom"));
            element.humanReadableAlign=String(defined(source.humanReadableAlign,
                source.barcodeOptions&&source.barcodeOptions.textAlign||"center"));
            element.textMargin=finite(legacyTextMargin,2);
            element.autoFit=source.autoFit!==false;
            element.textOverflow=String(defined(source.textOverflow,"error"));
            element.barcodeOptions=clone(source.barcodeOptions||{});
        }else if(type==="container"){
            const layout=source.layout||{};
            element.layout={
                direction:String(defined(layout.direction,defined(source.direction,"vertical"))),
                padding:normalizeInsets(defined(layout.padding,source.padding),0),
                gap:finite(defined(layout.gap,source.gap),0),
                crossAlign:String(defined(layout.crossAlign,defined(source.crossAlign,"stretch"))),
                mainAlign:String(defined(layout.mainAlign,defined(source.mainAlign,"start"))),
                sizing:String(defined(layout.sizing,defined(source.sizing,"none"))),
                overflow:String(defined(layout.overflow,defined(source.overflow,"error"))),
                clipChildren:defined(layout.clipChildren,source.clipChildren)===true,
                children:Array.isArray(layout.children)?layout.children.map(String):[]
            };
        }
        if(source.basisBox||source.basisWidth!=null||source.basisHeight!=null){
            const basis=source.basisBox||{};
            element.basisBox={width:finite(defined(basis.width,source.basisWidth),element.box.width),
                height:finite(defined(basis.height,source.basisHeight),element.box.height)};
        }
        return element;
    }
    function normalizeLayout(input){
        if(typeof input==="string")input=JSON.parse(input);
        if(!input||typeof input!=="object")throw new Error("Contrato de rotulo invalido.");
        const sourceVersion=input.version==null?1:Number(input.version);
        if(!Number.isInteger(sourceVersion)||sourceVersion<1||sourceVersion>CONTRACT_VERSION)
            throw contractError("CONTRACT_VERSION_UNSUPPORTED",
                "Versao de contrato nao suportada: "+String(input.version)+".","/version");
        if(input.schema!=null&&String(input.schema)!==SCHEMA)
            throw contractError("CONTRACT_SCHEMA_INVALID",
                "Schema de contrato nao suportado: "+String(input.schema)+".","/schema");
        const page=input.page||{},background=input.background;
        const normalized={
            schema:SCHEMA,version:CONTRACT_VERSION,name:String(defined(input.name,"rotulo")),unit:"mm",
            page:{
                width:finite(page.width,100),height:finite(page.height,60),
                rotation:finite(page.rotation,0),margins:normalizeInsets(page.margins,0),
                safeArea:finite(page.safeArea,0),bleed:finite(page.bleed,0)
            },
            editor:normalizeEditor(input.editor),
            variables:clone(Array.isArray(input.variables)?input.variables:[]),
            barcodeAutoRules:clone(Array.isArray(input.barcodeAutoRules)?input.barcodeAutoRules:[]),
            barcodeFallbackFormat:String(defined(input.barcodeFallbackFormat,"CODE128")).toUpperCase(),
            elements:(Array.isArray(input.elements)?input.elements:[]).map(function(element,index){
                return normalizeElement(element,index,sourceVersion);
            }),
            background:typeof background==="string"?{
                dataUrl:background,fit:"fill",opacity:1,locked:true
            }:(background&&typeof background==="object"?{
                dataUrl:String(defined(background.dataUrl,"")),
                fit:String(defined(background.fit,"fill")),
                opacity:finite(background.opacity,1),locked:background.locked!==false
            }:null)
        };
        if(sourceVersion===1){
            normalized.elements.filter(function(element){return element.type==="container";})
                .forEach(function(container){
                    if(!container.layout.children.length)container.layout.children=normalized.elements
                        .filter(function(element){return element.containerId===container.id;})
                        .map(function(element){return element.id;});
                });
        }
        return normalized;
    }
    function serializeLayout(input){
        const layout=normalizeLayout(input),serialized=clone(layout);
        serialized.elements.forEach(function(element){
            delete element.hasOverflow;
        });
        return serialized;
    }
    function issue(code,severity,path,message,suggestion,elementId,recordIndex,phase,details){
        return {code:code,severity:severity,path:path||"",elementId:elementId||null,
            recordIndex:recordIndex==null?null:recordIndex,phase:phase||"contract",
            message:message,suggestion:suggestion||"",details:details||{}};
    }
    function templateTokens(template){
        const source=String(template||""),tokens=[],problems=[];
        const complete=/\{\{([\s\S]*?)\}\}/g;
        let cleaned=source.replace(complete,function(match,inner,offset){
            const path=String(inner).trim();
            if(!/^[A-Za-z_][A-Za-z0-9_.]*$/.test(path))
                problems.push({offset:offset,token:match,
                    reason:"Mnemonico vazio ou com caracteres nao suportados."});
            else tokens.push(path);
            return "";
        });
        let offset=cleaned.indexOf("{{");
        if(offset<0)offset=cleaned.indexOf("}}");
        if(offset>=0)problems.push({offset:offset,token:cleaned.slice(offset,offset+20),
            reason:"Delimitadores de template nao balanceados."});
        return {paths:tokens.filter(function(path,index){
            return tokens.indexOf(path)===index;
        }),problems:problems};
    }
    function templatePaths(template){
        return templateTokens(template).paths;
    }
    function emptyValue(value){return value===undefined||value===null||value==="";}
    function barcodeSampleValue(format,fallback){
        format=String(format||"AUTO").toUpperCase();
        if(format==="AUTO")format=String(fallback||"CODE128").toUpperCase();
        const samples={
            EAN13:"789123456789",EAN8:"1234567",EAN5:"12345",EAN2:"12",
            UPC:"12345678901",UPCE:"123456",ITF14:"1234567890123",
            ITF:"1234567890",CODE39:"EXEMPLO",CODABAR:"A1234B",
            PHARMACODE:"1234",MSI:"123456",MSI10:"123456",MSI11:"123456",
            MSI1010:"123456",MSI1110:"123456",CODE128:"1234567890",
            CODE128A:"EXEMPLO",CODE128B:"EXEMPLO",CODE128C:"1234567890"
        };
        return samples[format]||"1234567890";
    }
    function sampleDescriptorValue(descriptor,layout){
        const variable=descriptor.variable||{},hasOwn=Object.prototype.hasOwnProperty;
        if(hasOwn.call(variable,"example")&&!emptyValue(variable.example))
            return {value:clone(variable.example),source:"example"};
        if(hasOwn.call(variable,"default")&&!emptyValue(variable.default))
            return {value:clone(variable.default),source:"default"};
        const type=String(variable.type||"string").toLowerCase();
        if(type==="number"||type==="integer")return {value:0,source:"type"};
        if(type==="boolean")return {value:false,source:"type"};
        if(type==="object")return {value:{},source:"type"};
        if(type==="array")return {value:[],source:"type"};
        if(descriptor.barcodeFormats.length)return {
            value:barcodeSampleValue(descriptor.barcodeFormats[0],
                layout.barcodeFallbackFormat),source:"barcode"
        };
        const leaf=descriptor.path.split(".").pop(),label=String(
            variable.label||leaf||"EXEMPLO").trim();
        return {value:(label||"EXEMPLO").replace(/([a-z0-9])([A-Z])/g,"$1 $2")
            .toUpperCase(),source:"name"};
    }
    function setMissingSamplePath(record,path,value){
        const keys=pathParts(path);
        if(!keys)return {status:"unsafe",at:path};
        let current=record;
        for(let index=0;index<keys.length;index++){
            const key=keys[index],last=index===keys.length-1,
                at=keys.slice(0,index+1).join(".");
            if(last){
                if(Object.prototype.hasOwnProperty.call(current,key))
                    return {status:"preserved",at:at};
                current[key]=clone(value);return {status:"added",at:at};
            }
            if(!Object.prototype.hasOwnProperty.call(current,key))current[key]={};
            else if(!current[key]||typeof current[key]!=="object"||
                Array.isArray(current[key]))return {status:"conflict",at:at};
            current=current[key];
        }
        return {status:"conflict",at:path};
    }
    function createSampleRecords(inputLayout,inputRecords,options){
        options=options||{};
        if(typeof inputLayout==="string")inputLayout=JSON.parse(inputLayout);
        const layout=inputLayout&&typeof inputLayout==="object"&&!Array.isArray(inputLayout)?
            inputLayout:{};
        if(typeof inputRecords==="string")inputRecords=JSON.parse(inputRecords||"[]");
        let records=inputRecords==null?[]:(Array.isArray(inputRecords)?inputRecords:[inputRecords]);
        if(records.some(function(record){
            return !record||typeof record!=="object"||Array.isArray(record);
        }))throw new Error("Os dados de exemplo devem ser um objeto JSON ou uma lista de objetos.");
        records=clone(records);let createdRecord=false;
        if(!records.length){records=[{}];createdRecord=true;}
        const descriptors=[],byPath=new Map(),warnings=[];
        function descriptor(path){
            if(!isSafePath(path)){
                if(!warnings.some(function(item){return item.path===path;}))warnings.push({
                    code:"SAMPLE_PATH_UNSAFE",path:path,
                    message:"Mnemonico ignorado por usar um caminho inseguro."
                });
                return null;
            }
            if(!byPath.has(path)){
                const entry={path:path,variable:null,elementIds:[],barcodeFormats:[]};
                byPath.set(path,entry);descriptors.push(entry);
            }
            return byPath.get(path);
        }
        if(options.includeDeclaredVariables!==false)
            (Array.isArray(layout.variables)?layout.variables:[])
            .forEach(function(variable){
                if(!variable||!variable.name)return;
                const entry=descriptor(String(variable.name));
                if(entry&&!entry.variable)entry.variable=variable;
            });
        (Array.isArray(layout.elements)?layout.elements:[]).forEach(function(element){
            if(!element||typeof element!=="object")return;
            const paths=templatePaths(element.template),exact=
                /^\s*\{\{\s*([A-Za-z_][A-Za-z0-9_.]*)\s*\}\}\s*$/.exec(
                    String(element.template||""));
            paths.forEach(function(path){
                const entry=descriptor(path);if(!entry)return;
                if(entry.elementIds.indexOf(element.id)<0)entry.elementIds.push(element.id);
                if(element.type==="barcode"&&exact&&exact[1]===path){
                    let format=String(element.format||"AUTO").toUpperCase();
                    if(format==="AUTO")format=String(element.fallbackFormat||
                        layout.barcodeFallbackFormat||"CODE128").toUpperCase();
                    if(entry.barcodeFormats.indexOf(format)<0)
                        entry.barcodeFormats.push(format);
                }
            });
        });
        descriptors.forEach(function(entry){
            if(entry.barcodeFormats.length>1)warnings.push({
                code:"SAMPLE_BARCODE_FORMAT_CONFLICT",path:entry.path,
                message:"O mnemonico alimenta codigos de barras com formatos diferentes.",
                formats:entry.barcodeFormats.slice()
            });
        });
        const added=[],preserved=[],conflicts=[];
        records.forEach(function(record,recordIndex){
            descriptors.forEach(function(entry){
                const sample=sampleDescriptorValue(entry,layout),result=
                    setMissingSamplePath(record,entry.path,sample.value),detail={
                        recordIndex:recordIndex,path:entry.path,value:clone(sample.value),
                        source:sample.source,at:result.at
                    };
                if(result.status==="added")added.push(detail);
                else if(result.status==="preserved")preserved.push(detail);
                else if(result.status==="conflict")conflicts.push(detail);
            });
        });
        return {
            records:records,paths:descriptors.map(function(entry){return entry.path;}),
            added:added,preserved:preserved,conflicts:conflicts,warnings:warnings,
            createdRecord:createdRecord,changed:createdRecord||added.length>0
        };
    }
    function insetsHaveValue(value){
        return value.top!==0||value.right!==0||value.bottom!==0||value.left!==0;
    }
    function rotatedBounds(element){
        const box=element.box,angle=((finite(element.rotation,0)%360)+360)%360;
        if(angle===0)return {x:box.x,y:box.y,width:box.width,height:box.height};
        const radians=angle*Math.PI/180,c=Math.cos(radians),s=Math.sin(radians);
        const cx=box.x+box.width/2,cy=box.y+box.height/2;
        const points=[[box.x,box.y],[box.x+box.width,box.y],
            [box.x+box.width,box.y+box.height],[box.x,box.y+box.height]].map(function(point){
            const dx=point[0]-cx,dy=point[1]-cy;
            return {x:cx+dx*c-dy*s,y:cy+dx*s+dy*c};
        });
        const xs=points.map(function(point){return point.x;}),ys=points.map(function(point){return point.y;});
        const left=Math.min.apply(Math,xs),top=Math.min.apply(Math,ys);
        return {x:left,y:top,width:Math.max.apply(Math,xs)-left,height:Math.max.apply(Math,ys)-top};
    }
    function variableTypeMatches(value,type){
        type=String(type||"").toLowerCase();
        if(!type)return true;
        if(type==="array")return Array.isArray(value);
        if(type==="integer")return typeof value==="number"&&Number.isInteger(value);
        if(type==="number")return typeof value==="number"&&Number.isFinite(value);
        if(type==="object")return value!==null&&typeof value==="object"&&!Array.isArray(value);
        return typeof value===type;
    }
    function validateRawNumber(issues,value,path,options){
        options=options||{};
        if(value===undefined){
            if(options.required)issues.push(issue("NUMBER_REQUIRED","error",path,
                "O valor numerico e obrigatorio.","Informe um numero JSON valido."));
            return;
        }
        if(typeof value!=="number"||!Number.isFinite(value)||
            (options.positive&&!(value>0))||(options.nonNegative&&value<0)||
            (options.integer&&!Number.isInteger(value))||
            (options.min!=null&&value<options.min)||(options.max!=null&&value>options.max))
            issues.push(issue("NUMBER_INVALID","error",path,
                "O valor deve ser um numero "+(options.positive?"positivo":
                    options.nonNegative?"nao negativo":options.integer?"inteiro":"finito")+".",
                "Informe um numero JSON valido."));
    }
    function validateRawInsets(issues,value,path){
        if(value===undefined)return;
        if(typeof value==="number"){
            validateRawNumber(issues,value,path,{nonNegative:true});return;
        }
        if(!value||typeof value!=="object"||Array.isArray(value)){
            issues.push(issue("INSETS_INVALID","error",path,
                "O valor deve ser um numero ou objeto de lados.",
                "Use numero, {x,y} ou {top,right,bottom,left}."));return;
        }
        ["x","y","top","right","bottom","left"].forEach(function(side){
            validateRawNumber(issues,value[side],path+"/"+side,{nonNegative:true});
        });
    }
    function validateRawContract(source){
        const issues=[];
        if(!source||typeof source!=="object"||Array.isArray(source)){
            issues.push(issue("CONTRACT_INVALID","error","",
                "Contrato de rotulo deve ser um objeto JSON.","Informe um objeto de layout."));
            return issues;
        }
        const version=source.version==null?1:source.version;
        if(typeof version!=="number"||!Number.isInteger(version))
            issues.push(issue("CONTRACT_VERSION_INVALID","error","/version",
                "Version deve ser um numero inteiro.","Use version 1 ou 2."));
        if(version===2&&source.schema==null)
            issues.push(issue("CONTRACT_SCHEMA_REQUIRED","error","/schema",
                "Contratos version 2 devem informar schema.",
                "Use schema fwwebex.labels."));
        if(source.unit!==undefined&&source.unit!=="mm")
            issues.push(issue("CONTRACT_UNIT_INVALID","error","/unit",
                "A unidade canonica do contrato deve ser mm.","Use unit: mm."));
        if(!source.page||typeof source.page!=="object"||Array.isArray(source.page))
            issues.push(issue("PAGE_REQUIRED","error","/page",
                "O contrato precisa de um objeto page.","Informe tamanho e rotacao da pagina."));
        else{
            validateRawNumber(issues,source.page.width,"/page/width",
                {positive:true,required:version===2});
            validateRawNumber(issues,source.page.height,"/page/height",
                {positive:true,required:version===2});
            validateRawNumber(issues,source.page.rotation,"/page/rotation");
            validateRawNumber(issues,source.page.safeArea,"/page/safeArea",{nonNegative:true});
            validateRawNumber(issues,source.page.bleed,"/page/bleed",{nonNegative:true});
            validateRawInsets(issues,source.page.margins,"/page/margins");
        }
        if(source.background!==undefined&&source.background!==null&&
            typeof source.background!=="string"&&
            (typeof source.background!=="object"||Array.isArray(source.background)))
            issues.push(issue("BACKGROUND_INVALID","error","/background",
                "Background deve ser Data URI no v1 ou objeto no v2.",
                "Reimporte a imagem de fundo."));
        if(version===2&&typeof source.background==="string")
            issues.push(issue("BACKGROUND_LEGACY_SHAPE","warning","/background",
                "Background string foi aceito por compatibilidade.",
                "Ao salvar, use background.dataUrl."));
        if(source.background&&typeof source.background==="object"&&!Array.isArray(source.background)){
            if(source.background.dataUrl!==undefined&&typeof source.background.dataUrl!=="string")
                issues.push(issue("BACKGROUND_DATA_URI_TYPE_INVALID","error","/background/dataUrl",
                    "background.dataUrl deve ser texto.","Informe uma Data URI de imagem."));
            if(source.background.fit!==undefined&&
                ["fill","contain","cover","none"].indexOf(source.background.fit)<0)
                issues.push(issue("BACKGROUND_FIT_INVALID","error","/background/fit",
                    "Modo de ajuste do background invalido.","Use fill, contain, cover ou none."));
            validateRawNumber(issues,source.background.opacity,"/background/opacity",
                {min:0,max:1});
            if(source.background.locked!==undefined&&typeof source.background.locked!=="boolean")
                issues.push(issue("BACKGROUND_LOCK_INVALID","error","/background/locked",
                    "background.locked deve ser booleano.","Use true ou false."));
        }
        if(source.variables!==undefined&&!Array.isArray(source.variables))
            issues.push(issue("VARIABLES_INVALID","error","/variables",
                "Variables deve ser um array.","Informe uma lista de variaveis."));
        if(Array.isArray(source.variables))source.variables.forEach(function(variable,index){
            const path=pointer("variables",index);
            if(!variable||typeof variable!=="object"||Array.isArray(variable)){
                issues.push(issue("VARIABLE_INVALID","error",path,
                    "Cada variavel deve ser um objeto.","Corrija ou remova a declaracao."));return;
            }
            if(typeof variable.name!=="string"||!variable.name.trim())
                issues.push(issue("VARIABLE_NAME_REQUIRED","error",path+"/name",
                    "A variavel precisa de um nome.","Informe o caminho do mnemonico."));
            if(variable.type!==undefined&&
                ["string","number","integer","boolean","object","array"].indexOf(
                    String(variable.type).toLowerCase())<0)
                issues.push(issue("VARIABLE_TYPE_UNSUPPORTED","error",path+"/type",
                    "Tipo de variavel nao suportado: "+variable.type+".",
                    "Use string, number, integer, boolean, object ou array."));
            if(variable.required!==undefined&&typeof variable.required!=="boolean")
                issues.push(issue("VARIABLE_REQUIRED_TYPE_INVALID","error",path+"/required",
                    "required deve ser booleano.","Use true ou false."));
        });
        if(source.barcodeAutoRules!==undefined&&!Array.isArray(source.barcodeAutoRules))
            issues.push(issue("BARCODE_AUTO_RULES_INVALID","error","/barcodeAutoRules",
                "barcodeAutoRules deve ser um array.","Informe uma lista de regras."));
        if(Array.isArray(source.barcodeAutoRules))
            source.barcodeAutoRules.forEach(function(rule,index){
                const path=pointer("barcodeAutoRules",index);
                if(!rule||typeof rule!=="object"||Array.isArray(rule)){
                    issues.push(issue("BARCODE_AUTO_RULE_INVALID","error",path,
                        "Cada regra AUTO deve ser um objeto.","Corrija ou remova a regra."));
                    return;
                }
                validateRawNumber(issues,rule.length,path+"/length",
                    {positive:true,integer:true});
                if(rule.pattern!==undefined&&typeof rule.pattern!=="string")
                    issues.push(issue("BARCODE_AUTO_PATTERN_TYPE_INVALID","error",
                        path+"/pattern","pattern deve ser uma string.",
                        "Informe uma expressao regular em texto."));
                if(typeof rule.pattern==="string"){
                    try{new RegExp(rule.pattern);}
                    catch(error){
                        issues.push(issue("BARCODE_AUTO_PATTERN_INVALID","error",
                            path+"/pattern","Expressao regular invalida: "+error.message,
                            "Corrija o pattern da regra AUTO."));
                    }
                }
                if(typeof rule.format!=="string"||!rule.format.trim())
                    issues.push(issue("BARCODE_AUTO_FORMAT_REQUIRED","error",path+"/format",
                        "A regra AUTO precisa de um formato.",
                        "Informe uma simbologia suportada pelo JsBarcode."));
            });
        if(!Array.isArray(source.elements)){
            issues.push(issue("ELEMENTS_INVALID","error","/elements",
                "Elements deve ser um array.","Informe uma lista, mesmo que vazia."));
            return issues;
        }
        source.elements.forEach(function(element,index){
            const path=pointer("elements",index);
            if(!element||typeof element!=="object"||Array.isArray(element)){
                issues.push(issue("ELEMENT_INVALID","error",path,
                    "Elemento deve ser um objeto.","Corrija ou remova o item."));return;
            }
            if(version===2&&(typeof element.id!=="string"||!element.id.trim()))
                issues.push(issue("ELEMENT_ID_REQUIRED","error",path+"/id",
                    "O elemento precisa de um ID.","Informe um identificador unico."));
            if(version===2&&(typeof element.type!=="string"||!element.type.trim()))
                issues.push(issue("ELEMENT_TYPE_REQUIRED","error",path+"/type",
                    "O elemento precisa de um tipo.","Use text, barcode ou container."));
            if(version===2&&(!element.box||typeof element.box!=="object"||
                Array.isArray(element.box)))
                issues.push(issue("ELEMENT_BOX_REQUIRED","error",path+"/box",
                    "Contratos v2 devem informar box.","Use box com x, y, width e height."));
            const box=element.box&&typeof element.box==="object"?element.box:element;
            ["x","y"].forEach(function(name){
                validateRawNumber(issues,box[name],path+(element.box?"/box/":"/")+name,
                    {required:version===2});
            });
            ["width","height"].forEach(function(name){
                validateRawNumber(issues,box[name],path+(element.box?"/box/":"/")+name,
                    {positive:true,required:version===2});
            });
            validateRawNumber(issues,element.rotation,path+"/rotation");
            validateRawNumber(issues,element.zIndex,path+"/zIndex");
            if(String(element.type||"text").toLowerCase()==="text"){
                const style=element.style||{},fit=element.fit||{};
                validateRawNumber(issues,defined(style.fontSize,element.fontSize),
                    path+(element.style?"/style/fontSize":"/fontSize"),{positive:true});
                validateRawNumber(issues,defined(style.minFontSize,element.minFontSize),
                    path+(element.style?"/style/minFontSize":"/minFontSize"),{positive:true});
                validateRawNumber(issues,defined(style.lineHeightFactor,element.lineHeightFactor),
                    path+(element.style?"/style/lineHeightFactor":"/lineHeightFactor"),{positive:true});
                validateRawNumber(issues,defined(style.letterSpacing,element.letterSpacing),
                    path+(element.style?"/style/letterSpacing":"/letterSpacing"));
                validateRawNumber(issues,defined(fit.maxLines,element.maxLines),
                    path+(element.fit?"/fit/maxLines":"/maxLines"),
                    {positive:true,integer:true});
                validateRawInsets(issues,defined(style.padding,element.padding),
                    path+(element.style?"/style/padding":"/padding"));
                validateRawInsets(issues,defined(style.margin,element.margin),
                    path+(element.style?"/style/margin":"/margin"));
            }else if(String(element.type).toLowerCase()==="barcode"){
                ["quietZone","minModuleWidth","humanReadableFontSize",
                    "humanReadableMinFontSize","textMargin"].forEach(function(name){
                    validateRawNumber(issues,element[name],path+"/"+name,
                        {nonNegative:name==="quietZone"||name==="minModuleWidth"||name==="textMargin",
                            positive:name==="humanReadableFontSize"||
                                name==="humanReadableMinFontSize"});
                });
                if(element.barcodeOptions)
                    validateRawNumber(issues,element.barcodeOptions.width,
                        path+"/barcodeOptions/width",{positive:true});
                if(element.overflow!==undefined&&
                    ["error","allow"].indexOf(element.overflow)<0)
                    issues.push(issue("BARCODE_OVERFLOW_POLICY_INVALID","error",
                        path+"/overflow","Politica de modulo minimo invalida.",
                        "Use error ou allow."));
            }else if(String(element.type).toLowerCase()==="container"){
                const config=element.layout||element;
                validateRawNumber(issues,config.gap,path+(element.layout?"/layout/gap":"/gap"),
                    {nonNegative:true});
                validateRawInsets(issues,config.padding,
                    path+(element.layout?"/layout/padding":"/padding"));
            }
        });
        return issues;
    }
    function validateContract(input,records,options){
        options=options||{};
        let source=input;
        if(typeof source==="string"){
            try{source=JSON.parse(source);}
            catch(error){
                const problem=issue("CONTRACT_JSON_INVALID","error","",
                    "JSON do contrato invalido: "+error.message,
                    "Corrija a sintaxe do JSON.");
                return {valid:false,issues:[problem],errors:[problem],warnings:[],
                    layout:null,records:[],metrics:{}};
            }
        }
        const issues=validateRawContract(source);let layout;
        try{layout=normalizeLayout(source);}
        catch(error){
            const failures=Array.isArray(error.issues)?error.issues:[
                issue(error.code||"CONTRACT_INVALID","error","",error.message||"Contrato de rotulo invalido.")
            ];
            const combined=issues.concat(failures);
            return {valid:false,issues:combined,
                errors:combined.filter(function(item){return item.severity==="error";}),
                warnings:combined.filter(function(item){return item.severity==="warning";}),layout:null,
                records:[],metrics:{}};
        }
        if(typeof records==="string"){
            try{records=JSON.parse(records);}
            catch(error){
                issues.push(issue("DATA_JSON_INVALID","error","",
                    "JSON dos dados invalido: "+error.message,
                    "Corrija a sintaxe do JSON.",null,null,"data"));
                records=[];
            }
        }
        records=records==null?[]:(Array.isArray(records)?records:[records]);
        if(options.requireRecord===true&&!records.length)records=[{}];
        records.forEach(function(record,index){
            if(!record||typeof record!=="object"||Array.isArray(record))
                issues.push(issue("DATA_RECORD_INVALID","error",pointer(index),
                    "Cada registro deve ser um objeto JSON.",
                    "Informe um objeto ou um array de objetos.",null,index,"data"));
        });
        const preparedRecords=records.map(function(record){return clone(record||{});});
        const ids=new Map(),elementIndexes=new Map(),elements=layout.elements,page=layout.page;
        if([0,90,180,270].indexOf(page.rotation)<0)
            issues.push(issue("PAGE_ROTATION_INVALID","error","/page/rotation",
                "Rotacao da pagina deve ser 0, 90, 180 ou 270.","Escolha uma rotacao ortogonal."));
        if(!(page.width>0&&page.height>0))
            issues.push(issue("PAGE_SIZE_INVALID","error","/page",
                "Dimensoes da pagina devem ser positivas.","Informe largura e altura maiores que zero."));
        ["margins"].forEach(function(name){
            const value=page[name];
            if(Object.keys(value).some(function(side){return !Number.isFinite(value[side])||value[side]<0;}))
                issues.push(issue("PAGE_INSETS_INVALID","error",pointer("page",name),
                    "Margens da pagina devem conter numeros nao negativos.",
                    "Corrija os quatro lados da margem."));
        });
        if(page.safeArea<0||page.bleed<0)
            issues.push(issue("PAGE_AREA_INVALID","error","/page",
                "Area segura e sangria nao podem ser negativas.","Use valores maiores ou iguais a zero."));
        if(page.margins.left+page.margins.right>=page.width||
            page.margins.top+page.margins.bottom>=page.height)
            issues.push(issue("PAGE_USABLE_AREA_INVALID","error","/page/margins",
                "As margens eliminaram a area util da pagina.",
                "Reduza as margens ou aumente a pagina.",null,null,"geometry",
                {page:{width:page.width,height:page.height},margins:clone(page.margins)}));
        if(page.margins.left+page.margins.right+page.safeArea*2>=page.width||
            page.margins.top+page.margins.bottom+page.safeArea*2>=page.height)
            issues.push(issue("PAGE_SAFE_AREA_INVALID","error","/page/safeArea",
                "Margens e area segura eliminaram a regiao recomendada para conteudo.",
                "Reduza safeArea/margens ou aumente a pagina.",null,null,"geometry"));
        if(layout.background){
            if(["fill","contain","cover","none"].indexOf(layout.background.fit)<0)
                issues.push(issue("BACKGROUND_FIT_INVALID","error","/background/fit",
                    "Modo de ajuste do background invalido.","Use fill, contain, cover ou none."));
            if(!Number.isFinite(layout.background.opacity)||layout.background.opacity<0||
                layout.background.opacity>1)
                issues.push(issue("BACKGROUND_OPACITY_INVALID","error","/background/opacity",
                    "A opacidade do background deve estar entre 0 e 1.",
                    "Informe um valor decimal entre 0 e 1."));
        }
        elements.forEach(function(element,index){
            const path=pointer("elements",index),box=element.box,
                boxes=elementBoxModel(element);
            elementIndexes.set(element,index);
            if(ids.has(element.id))issues.push(issue("ELEMENT_ID_DUPLICATE","error",path+"/id",
                "ID duplicado: "+element.id+".","Defina um ID unico.",element.id));
            else ids.set(element.id,element);
            if(!element.id)issues.push(issue("ELEMENT_ID_REQUIRED","error",path+"/id",
                "O elemento precisa de um ID.","Informe um identificador unico.",element.id));
            if(!(box.width>0&&box.height>0)||![box.x,box.y,box.width,box.height].every(Number.isFinite))
                issues.push(issue("ELEMENT_BOX_INVALID","error",path+"/box",
                    "Caixa possui coordenadas ou dimensoes invalidas.",
                    "Use numeros finitos e dimensoes positivas.",element.id));
            if(!Number.isFinite(element.rotation))
                issues.push(issue("ELEMENT_ROTATION_INVALID","error",path+"/rotation",
                    "Rotacao do elemento deve ser um numero finito.","Informe o angulo em graus.",element.id));
            const bounds=rotatedBounds(element);
            if(!(options.deferContainerBounds&&element.containerId)&&
                (bounds.x<0||bounds.y<0||bounds.x+bounds.width>page.width||
                    bounds.y+bounds.height>page.height))
                issues.push(issue("ELEMENT_OUTSIDE_PAGE","error",path+"/box",
                    "Elemento ultrapassa os limites da pagina, considerando sua rotacao.",
                    "Reposicione, reduza ou ajuste a rotacao do elemento.",element.id,null,"geometry",
                    {bounds:bounds,page:{width:page.width,height:page.height}}));
            if(!(options.deferContainerBounds&&element.containerId)){
                const safeBounds={
                    x:page.margins.left+page.safeArea,
                    y:page.margins.top+page.safeArea,
                    width:page.width-page.margins.left-page.margins.right-page.safeArea*2,
                    height:page.height-page.margins.top-page.margins.bottom-page.safeArea*2
                };
                if(safeBounds.width>0&&safeBounds.height>0&&
                    (bounds.x<safeBounds.x||bounds.y<safeBounds.y||
                    bounds.x+bounds.width>safeBounds.x+safeBounds.width||
                    bounds.y+bounds.height>safeBounds.y+safeBounds.height))
                    issues.push(issue("ELEMENT_OUTSIDE_SAFE_AREA","warning",path+"/box",
                        "Elemento ultrapassa a area reservada/segura da pagina.",
                        "Confira margens e safeArea; a impressao nao sera recortada por este aviso.",
                        element.id,null,"geometry",
                        {bounds:bounds,safeBounds:safeBounds}));
            }
            if(["text","barcode","container"].indexOf(element.type)<0)
                issues.push(issue("ELEMENT_TYPE_UNSUPPORTED","error",path+"/type",
                    "Tipo de elemento nao suportado: "+element.type+".",
                    "Use text, barcode ou container.",element.id));
            templateTokens(element.template).problems.forEach(function(problem){
                issues.push(issue("TEMPLATE_SYNTAX_INVALID","error",path+"/template",
                    problem.reason+" Trecho: "+problem.token,
                    "Use placeholders no formato {{produto.codigo}}.",element.id,null,
                    "contract",problem));
            });
            if(element.type==="text"){
                const style=element.style,fit=element.fit,padding=style.padding;
                if(!(style.fontSize>0&&style.minFontSize>0&&style.minFontSize<=style.fontSize))
                    issues.push(issue("TEXT_FONT_RANGE_INVALID","error",path+"/style",
                        "Tamanhos de fonte devem ser positivos e minFontSize nao pode superar fontSize.",
                        "Ajuste os limites de fonte.",element.id));
                if(["left","center","right","justify"].indexOf(style.align)<0)
                    issues.push(issue("TEXT_ALIGN_INVALID","error",path+"/style/align",
                        "Alinhamento horizontal invalido.","Use left, center, right ou justify.",element.id));
                if(["top","middle","bottom"].indexOf(style.verticalAlign)<0)
                    issues.push(issue("TEXT_VERTICAL_ALIGN_INVALID","error",path+"/style/verticalAlign",
                        "Alinhamento vertical invalido.","Use top, middle ou bottom.",element.id));
                if(["none","shrink"].indexOf(fit.mode)<0)
                    issues.push(issue("TEXT_FIT_MODE_INVALID","error",path+"/fit/mode",
                        "Modo de autoajuste invalido.","Use none ou shrink.",element.id));
                if(["error","clip","ellipsis"].indexOf(fit.overflow)<0)
                    issues.push(issue("TEXT_OVERFLOW_POLICY_INVALID","error",path+"/fit/overflow",
                        "Politica de excesso invalida.","Use error, clip ou ellipsis.",element.id));
                if(["normal","bold","italic","bolditalic"].indexOf(
                    String(style.fontStyle).toLowerCase().replace(/\s+/g,""))<0)
                    issues.push(issue("TEXT_FONT_STYLE_INVALID","error",path+"/style/fontStyle",
                        "Estilo de fonte invalido.",
                        "Use normal, bold, italic ou bolditalic.",element.id));
                if(Object.keys(padding).some(function(side){return !Number.isFinite(padding[side])||padding[side]<0;}))
                    issues.push(issue("TEXT_PADDING_INVALID","error",path+"/style/padding",
                        "Padding deve conter numeros nao negativos.","Corrija os quatro lados.",element.id));
                const contentBox=boxes.contentBox;
                if(!(contentBox.width>0&&contentBox.height>0))
                    issues.push(issue("TEXT_CONTENT_BOX_INVALID","error",path+"/style/padding",
                        "O padding eliminou a area util do texto.",
                        "Aumente a caixa ou reduza o padding.",element.id,null,"layout",
                        {contentBox:contentBox,padding:padding}));
                if(!element.containerId&&insetsHaveValue(style.margin))
                    issues.push(issue("TEXT_ABSOLUTE_MARGIN_IGNORED","warning",path+"/style/margin",
                        "Margin nao altera o posicionamento absoluto deste texto.",
                        "Associe o elemento a um container ou use x/y.",element.id));
            }
            if(element.type==="barcode"){
                const width=finite(element.barcodeOptions.width,2);
                if(width<=0)issues.push(issue("BARCODE_RENDER_WIDTH_INVALID","error",
                    path+"/barcodeOptions/width","A largura de modulo do JsBarcode deve ser positiva.",
                    "Use barcodeOptions.width maior que zero.",element.id));
                if(element.quietZone<0||element.minModuleWidth<0||element.textMargin<0||
                    element.humanReadableFontSize<=0||element.humanReadableMinFontSize<=0||
                    element.humanReadableMinFontSize>element.humanReadableFontSize)
                    issues.push(issue("BARCODE_DIMENSION_INVALID","error",path,
                        "Medidas do codigo de barras devem ser positivas; quietZone e textMargin aceitam zero.",
                        "Revise quietZone, minModuleWidth, textMargin e os limites de fonte.",element.id));
                if(["error","clip","ellipsis"].indexOf(element.textOverflow)<0)
                    issues.push(issue("BARCODE_TEXT_OVERFLOW_POLICY_INVALID","error",
                        path+"/textOverflow","Politica do texto legivel invalida.",
                        "Use error, clip ou ellipsis.",element.id));
                if(["top","bottom"].indexOf(element.humanReadablePosition)<0)
                    issues.push(issue("BARCODE_TEXT_POSITION_INVALID","error",
                        path+"/humanReadablePosition","Posicao do texto legivel invalida.",
                        "Use top ou bottom.",element.id));
                if(["left","center","right"].indexOf(element.humanReadableAlign)<0)
                    issues.push(issue("BARCODE_TEXT_ALIGN_INVALID","error",
                        path+"/humanReadableAlign","Alinhamento do texto legivel invalido.",
                        "Use left, center ou right.",element.id));
                if(["error","allow"].indexOf(element.overflow)<0)
                    issues.push(issue("BARCODE_OVERFLOW_POLICY_INVALID","error",
                        path+"/overflow","Politica de modulo minimo invalida.",
                        "Use error para bloquear ou allow para aceitar com aviso.",element.id));
                if(!element.format)
                    issues.push(issue("BARCODE_FORMAT_REQUIRED","error",path+"/format",
                        "O barcode precisa de um formato.",
                        "Informe AUTO ou uma simbologia suportada pelo JsBarcode.",element.id));
                if(!(boxes.contentBox.width>0&&boxes.contentBox.height>0))
                    issues.push(issue("BARCODE_CONTENT_BOX_INVALID","error",path+"/quietZone",
                        "A zona silenciosa eliminou a area util do codigo de barras.",
                        "Aumente a caixa ou reduza quietZone.",element.id,null,"layout",
                        {contentBox:boxes.contentBox,quietZone:boxes.quietZone}));
            }
            if(element.type==="container"){
                const config=element.layout;
                if(element.rotation%360!==0)
                    issues.push(issue("CONTAINER_ROTATION_UNSUPPORTED","error",path+"/rotation",
                        "Containers ainda nao aceitam rotacao propria.",
                        "Use rotacao zero no container e rotacione os filhos quando necessario.",element.id));
                if(["vertical","horizontal"].indexOf(config.direction)<0)
                    issues.push(issue("CONTAINER_DIRECTION_INVALID","error",path+"/layout/direction",
                        "Direcao de container invalida.","Use vertical ou horizontal.",element.id));
                if(["none","shrink","equal","distribute"].indexOf(config.sizing)<0)
                    issues.push(issue("CONTAINER_SIZING_INVALID","error",path+"/layout/sizing",
                        "Politica de dimensionamento invalida.",
                        "Use none, shrink, equal ou distribute.",element.id));
                const crossValues=config.direction==="horizontal"?
                    ["stretch","top","middle","bottom","start","center","end"]:
                    ["stretch","left","center","right","start","end"];
                if(crossValues.indexOf(config.crossAlign)<0)
                    issues.push(issue("CONTAINER_CROSS_ALIGN_INVALID","error",
                        path+"/layout/crossAlign","Alinhamento transversal invalido.",
                        "Use um alinhamento compativel com a direcao.",element.id));
                if(["start","center","end","space-between"].indexOf(config.mainAlign)<0)
                    issues.push(issue("CONTAINER_MAIN_ALIGN_INVALID","error",
                        path+"/layout/mainAlign","Alinhamento principal invalido.",
                        "Use start, center, end ou space-between.",element.id));
                if(["error","visible","clip"].indexOf(config.overflow)<0)
                    issues.push(issue("CONTAINER_OVERFLOW_POLICY_INVALID","error",
                        path+"/layout/overflow","Politica de excesso do container invalida.",
                        "Use error, visible ou clip.",element.id));
                if(config.gap<0||Object.keys(config.padding).some(function(side){
                    return !Number.isFinite(config.padding[side])||config.padding[side]<0;
                }))issues.push(issue("CONTAINER_SPACING_INVALID","error",path+"/layout",
                    "Padding e gap do container devem ser nao negativos.",
                    "Corrija padding e gap.",element.id));
                if(!(boxes.contentBox.width>0&&boxes.contentBox.height>0))
                    issues.push(issue("CONTAINER_CONTENT_BOX_INVALID","error",
                        path+"/layout/padding",
                        "O padding eliminou a area util do container.",
                        "Aumente a area ou reduza o padding.",element.id,null,"layout",
                        {contentBox:boxes.contentBox,padding:boxes.padding}));
            }
        });
        const containers=elements.filter(function(element){return element.type==="container";});
        elements.forEach(function(element,index){
            if(element.containerId){
                const parent=ids.get(element.containerId);
                if(!parent)issues.push(issue("CONTAINER_NOT_FOUND","error",
                    pointer("elements",index,"containerId"),
                    "Container "+element.containerId+" nao existe.",
                    "Remova ou corrija containerId.",element.id));
                else if(parent.type!=="container")issues.push(issue("CONTAINER_PARENT_TYPE_INVALID","error",
                    pointer("elements",index,"containerId"),
                    element.containerId+" nao e um container.",
                    "Associe o elemento a um componente do tipo container.",element.id));
            }
            if(element.containerId===element.id)
                issues.push(issue("CONTAINER_SELF_REFERENCE","error",
                    pointer("elements",index,"containerId"),
                    "Elemento nao pode ser filho de si mesmo.","Remova o ciclo.",element.id));
        });
        containers.forEach(function(container){
            const containerIndex=elementIndexes.get(container);
            const actualChildren=elements.filter(function(element){return element.containerId===container.id;});
            const ordered=container.layout.children,seenChildren=new Set();
            ordered.forEach(function(childId,childIndex){
                const child=ids.get(childId),childPath=pointer("elements",containerIndex,"layout","children",childIndex);
                if(seenChildren.has(childId))issues.push(issue("CONTAINER_CHILD_DUPLICATE","error",childPath,
                    "Filho repetido na ordem do container: "+childId+".",
                    "Mantenha cada ID uma unica vez.",container.id));
                seenChildren.add(childId);
                if(!child)issues.push(issue("CONTAINER_CHILD_NOT_FOUND","error",childPath,
                    "Filho "+childId+" nao existe.","Remova ou corrija o ID.",container.id));
                else if(child.containerId!==container.id)
                    issues.push(issue("CONTAINER_CHILD_PARENT_MISMATCH","error",childPath,
                        "O filho "+childId+" nao aponta para o container "+container.id+".",
                        "Sincronize containerId e layout.children.",child.id));
            });
            actualChildren.forEach(function(child){
                if(ordered.indexOf(child.id)<0)issues.push(issue("CONTAINER_CHILD_ORDER_MISSING","warning",
                    pointer("elements",containerIndex,"layout","children"),
                    "O filho "+child.id+" nao esta na ordem explicita do container.",
                    "Inclua o ID em layout.children.",child.id));
            });
            if(!actualChildren.length)issues.push(issue("CONTAINER_EMPTY","warning",
                pointer("elements",containerIndex,"layout","children"),
                "Container "+container.id+" nao possui filhos.",
                "Associe elementos ou remova o container.",container.id));
        });
        const reportedCycles=new Set();
        elements.forEach(function(element,index){
            let current=element,visited=new Set();
            while(current&&current.containerId){
                if(visited.has(current.id)||visited.has(current.containerId)){
                    const key=Array.from(visited).sort().join("|");
                    if(!reportedCycles.has(key)){
                        reportedCycles.add(key);
                        issues.push(issue("CONTAINER_CYCLE","error",
                            pointer("elements",index,"containerId"),
                            "Ciclo detectado na hierarquia de containers.",
                            "Remova um dos vinculos circulares.",element.id));
                    }
                    break;
                }
                visited.add(current.id);current=ids.get(current.containerId);
            }
        });
        elements.filter(function(element){
            return element.type!=="container"&&!element.containerId;
        }).forEach(function(element){
            const center={x:element.box.x+element.box.width/2,y:element.box.y+element.box.height/2};
            const container=containers.find(function(candidate){
                return center.x>=candidate.box.x&&center.x<=candidate.box.x+candidate.box.width&&
                    center.y>=candidate.box.y&&center.y<=candidate.box.y+candidate.box.height;
            });
            if(container)issues.push(issue("ELEMENT_OVER_CONTAINER_UNASSIGNED","warning",
                pointer("elements",elementIndexes.get(element),"containerId"),
                "Elemento esta visualmente dentro de "+container.id+", mas nao pertence a ele.",
                "Defina containerId ou mova o elemento para fora da area.",element.id));
        });
        const declared=new Map(),used=new Map();
        layout.variables.forEach(function(variable,index){
            if(!variable||!variable.name)return;
            const name=String(variable.name),path=pointer("variables",index,"name");
            if(!isSafePath(name))issues.push(issue("VARIABLE_PATH_UNSAFE","error",path,
                "Caminho de variavel inseguro: "+name+".","Renomeie a variavel.",null));
            if(declared.has(name))issues.push(issue("VARIABLE_DUPLICATE","error",path,
                "Variavel duplicada: "+name+".","Mantenha uma unica declaracao.",null));
            else declared.set(name,{variable:variable,index:index});
        });
        elements.forEach(function(element,index){
            templatePaths(element.template).forEach(function(path){
                if(!isSafePath(path)){
                    issues.push(issue("VARIABLE_PATH_UNSAFE","error",
                        pointer("elements",index,"template"),
                        "Caminho de variavel inseguro no template: "+path+".",
                        "Renomeie o mnemonico.",element.id));
                    return;
                }
                if(!used.has(path))used.set(path,[]);
                used.get(path).push(element.id);
                if(!declared.has(path))issues.push(issue("VARIABLE_UNDECLARED","warning",
                    pointer("elements",index,"template"),
                    "Mnemonico "+path+" usado mas nao declarado.",
                    "Adicione-o em variables.",element.id));
            });
        });
        declared.forEach(function(entry,name){
            if(!used.has(name))issues.push(issue("VARIABLE_UNUSED","warning",
                pointer("variables",entry.index),
                "Mnemonico "+name+" foi declarado mas nao e usado.",
                "Remova-o ou utilize-o em um template."));
        });
        preparedRecords.forEach(function(record,recordIndex){
            layout.variables.forEach(function(variable,index){
                if(!variable||!variable.name||!isSafePath(variable.name))return;
                const name=String(variable.name),path=pointer("variables",index),raw=getPath(record,name);
                if(emptyValue(raw)&&variable.default!==undefined)setPath(record,name,clone(variable.default));
                const resolved=getPath(record,name);
                if(variable.required===true&&emptyValue(resolved))
                    issues.push(issue("VARIABLE_REQUIRED_MISSING","error",path,
                        "Valor obrigatorio ausente para "+name+".",
                        "Informe o valor ou configure default.",null,recordIndex));
                else if(!emptyValue(resolved)&&variable.type&&!variableTypeMatches(resolved,variable.type))
                    issues.push(issue("VARIABLE_TYPE_INVALID","error",path+"/type",
                        "Valor de "+name+" nao corresponde ao tipo "+variable.type+".",
                        "Corrija o dado ou a declaracao de tipo.",null,recordIndex,"data",
                        {expectedType:variable.type,actualType:Array.isArray(resolved)?"array":typeof resolved}));
            });
        });
        const errors=issues.filter(function(item){return item.severity==="error";});
        return {valid:!errors.length,issues:issues,errors:errors,
            warnings:issues.filter(function(item){return item.severity==="warning";}),
            layout:layout,records:preparedRecords,metrics:{}};
    }
    function value(template,data){
        return String(template==null?"":template).replace(/\{\{\s*([\w.]+)\s*\}\}/g,function(_,path){
            const current=getPath(data,path);
            return current==null?"":String(current);
        });
    }
    function prepareData(layout,input){
        const data=clone(input||{});
        (layout.variables||[]).forEach(function(variable){
            const name=variable.name;
            if(!name)return;
            const current=getPath(data,name);
            if((current===undefined||current===null||current==="") && variable.default!==undefined){
                setPath(data,name,variable.default);
            }
            const resolved=getPath(data,name);
            if(variable.required===true && (resolved===undefined||resolved===null||resolved==="")){
                throw new Error("Valor obrigatorio ausente para o mnemonico "+name+".");
            }
        });
        return data;
    }
    function engineError(problem){
        const error=new Error(problem.message);error.name="FWWebExLabelEngineError";
        error.code=problem.code;error.issue=problem;error.issues=[problem];return error;
    }
    function barcodeFormat(text,element,layout){
        const requested=String(element.format||"AUTO").toUpperCase();
        if(requested!=="AUTO")return requested;
        const rules=Array.isArray(layout.barcodeAutoRules)?layout.barcodeAutoRules:[];
        for(let index=0;index<rules.length;index++){
            const rule=rules[index];
            if(rule.length!=null && text.length!==Number(rule.length))continue;
            if(rule.pattern && !(new RegExp(rule.pattern)).test(text))continue;
            if(rule.format)return String(rule.format).toUpperCase();
        }
        return String(element.fallbackFormat||layout.barcodeFallbackFormat||"CODE128").toUpperCase();
    }
    function pdfBaseFont(name){
        name=String(name||"").toLowerCase();
        if(name==="monospace"||name==="courier"||name.indexOf("courier")>=0)return "courier";
        if(name==="serif"||name==="times"||name.indexOf("times")>=0)return "times";
        if(name==="sans-serif"||name==="arial"||name==="helvetica"||
            name.indexOf("arial")>=0||name.indexOf("helvetica")>=0)return "helvetica";
        return String(name||"helvetica");
    }
    function pdfFontStyle(value){
        value=String(value||"normal").toLowerCase().replace(/\s+/g,"");
        const bold=value.indexOf("bold")>=0,italic=value.indexOf("italic")>=0;
        return bold&&italic?"bolditalic":bold?"bold":italic?"italic":"normal";
    }
    function resolvePDFFont(pdf,requestedFamily,requestedStyle){
        const requested=String(requestedFamily||"helvetica");
        const mapped=pdfBaseFont(requested),style=pdfFontStyle(requestedStyle);
        if(typeof pdf.getFontList!=="function")
            return {family:mapped,style:style,fallback:false,requestedFamily:requested,
                requestedStyle:String(requestedStyle||"normal")};
        const list=pdf.getFontList()||{},families=Object.keys(list);
        function find(name){
            name=String(name||"").toLowerCase();
            return families.find(function(candidate){return candidate.toLowerCase()===name;});
        }
        let family=find(requested)||find(mapped),fallback=false;
        if(!family){family=find("helvetica")||families[0]||"helvetica";fallback=true;}
        else fallback=family.toLowerCase()!==requested.toLowerCase();
        const styles=Array.isArray(list[family])?list[family].map(function(item){
            return String(item).toLowerCase().replace(/\s+/g,"");
        }):[];
        let resolvedStyle=style;
        if(styles.length&&styles.indexOf(style)<0){
            resolvedStyle=styles.indexOf("normal")>=0?"normal":styles[0];fallback=true;
        }
        return {family:family,style:resolvedStyle,fallback:fallback,
            requestedFamily:requested,requestedStyle:String(requestedStyle||"normal")};
    }
    function barcode(text,element,boxWidth,boxHeight,layout,path,recordIndex){
        if(typeof JsBarcode!=="function")
            throw engineError(issue("BARCODE_DEPENDENCY_MISSING","error",path,
                "A dependencia JsBarcode nao esta disponivel.",
                "Habilite WebExFeatureLabels e aguarde o carregamento do script.",
                element.id,recordIndex,"dependency"));
        const format=barcodeFormat(text,element,layout);
        const barcodeOptions=Object.assign({width:2,height:80},element.barcodeOptions||{},{
            format:format,displayValue:false,margin:0,textMargin:0});
        const renderWidth=finite(barcodeOptions.width,2);
        if(!(renderWidth>0))throw engineError(issue("BARCODE_RENDER_WIDTH_INVALID","error",
            path+"/barcodeOptions/width","A largura de modulo do JsBarcode deve ser positiva.",
            "Use barcodeOptions.width maior que zero.",element.id,recordIndex,"barcode"));
        const metadata={};
        try{
            JsBarcode(metadata,text,barcodeOptions);
        }catch(error){
            throw engineError(issue("BARCODE_VALUE_INVALID","error",path+"/template",
                "Nao foi possivel gerar "+format+" com o valor informado: "+text+".",
                "Revise o valor, o formato e as regras AUTO.",element.id,recordIndex,"barcode",
                {format:format,value:text,cause:error&&error.message?error.message:String(error)}));
        }
        let encodedDisplayText=String(defined(barcodeOptions.text,text));
        if(element.displayValue!==false){
            const textMetadata={};
            try{
                JsBarcode(textMetadata,text,Object.assign({},barcodeOptions,{displayValue:true}));
                const canonical=(textMetadata.encodings||[]).map(function(encoding){
                    return encoding.text==null?"":String(encoding.text);
                }).join("");
                if(canonical)encodedDisplayText=canonical;
            }catch(error){
                throw engineError(issue("BARCODE_DISPLAY_VALUE_INVALID","error",path+"/template",
                    "O texto canonico do barcode nao pode ser determinado.",
                    "Revise valor, formato e opcoes do JsBarcode.",element.id,recordIndex,
                    "barcode",{format:format,value:text,
                        cause:error&&error.message?error.message:String(error)}));
            }
        }
        const encodings=(metadata.encodings||[]).map(function(encoding){
            return {data:String(encoding.data||""),
                height:Math.max(0.1,finite(encoding.options&&encoding.options.height,80)),
                lineColor:String(defined(encoding.options&&encoding.options.lineColor,
                    barcodeOptions.lineColor||"#000000"))};
        });
        const modules=encodings.reduce(function(total,encoding){
            return total+String(encoding.data||"").length;
        },0);
        if(!(modules>0))throw engineError(issue("BARCODE_ENCODING_EMPTY","error",path+"/template",
            "O codigo de barras nao produziu modulos.",
            "Revise o valor e o formato.",element.id,recordIndex,"barcode",{format:format,value:text}));
        const moduleWidth=boxWidth/modules;
        const minimum=Math.max(0,finite(element.minModuleWidth,0));
        const moduleBelowMinimum=minimum>0&&moduleWidth+0.000001<minimum;
        const requiredWidth=modules*minimum+Math.max(0,Number(element.quietZone)||0)*2;
        if(moduleBelowMinimum&&(element.overflow||"error")==="error"){
            throw engineError(issue("BARCODE_MODULE_TOO_NARROW","error",path+"/box/width",
                "Area insuficiente para o codigo "+text+": modulo "+
                    moduleWidth.toFixed(3)+" mm, minimo "+minimum+" mm.",
                "Aumente a largura do elemento para pelo menos "+requiredWidth.toFixed(2)+
                    " mm ou revise minModuleWidth, quietZone, formato e overflow.",
                element.id,recordIndex,"barcode",
                {format:format,value:text,moduleCount:modules,moduleWidth:moduleWidth,
                    minModuleWidth:minimum,requiredWidth:requiredWidth,availableWidth:boxWidth}));
        }
        return {encodings:encodings,format:format,moduleWidth:moduleWidth,
            moduleCount:modules,value:encodedDisplayText,
            inputValue:String(text),moduleBelowMinimum:moduleBelowMinimum,
            requiredWidth:requiredWidth,
            lineColor:String(defined(barcodeOptions.lineColor,"#000000")),
            background:String(defined(barcodeOptions.background,"#ffffff"))};
    }
    function fitBarcodeText(pdf,rendered,element,width,height,path,recordIndex){
        if(element.displayValue===false){
            rendered.displayText="";rendered.textSize=0;rendered.textHeight=0;
            rendered.textMargin=0;rendered.barsHeight=height;return rendered;
        }
        let size=Math.max(0.1,finite(element.humanReadableFontSize,16));
        const minimum=Math.max(0.1,finite(element.humanReadableMinFontSize,size));
        let displayText=rendered.value;
        const font=resolvePDFFont(pdf,element.humanReadableFontFamily,
            element.humanReadableFontStyle);
        pdf.setFont(font.family,font.style);pdf.setFontSize(size);
        let textWidth=pdf.getTextWidth(displayText);
        if(element.autoFit!==false){
            while(textWidth>width+0.0001&&size>minimum){
                size=Math.max(minimum,size-0.25);pdf.setFontSize(size);
                textWidth=pdf.getTextWidth(displayText);
            }
        }
        if(textWidth>width+0.0001){
            if(element.textOverflow==="ellipsis"){
                displayText=ellipsize(pdf,displayText,width);
                textWidth=pdf.getTextWidth(displayText);
            }else if(element.textOverflow!=="clip"){
                throw engineError(issue("BARCODE_TEXT_OVERFLOW","error",path+"/textOverflow",
                    "O texto legivel do codigo de barras nao cabe na largura disponivel.",
                    "Aumente a largura, reduza humanReadableMinFontSize ou use clip/ellipsis.",
                    element.id,recordIndex,"barcode",
                    {availableWidth:width,textWidth:textWidth,fontSize:size,minFontSize:minimum}));
            }
        }
        const textHeight=size*0.352778,textMargin=Math.max(0,finite(element.textMargin,0));
        const barsHeight=height-textHeight-textMargin;
        if(!(barsHeight>0))throw engineError(issue("BARCODE_HEIGHT_INSUFFICIENT","error",
            path+"/box/height","A altura do elemento nao comporta barras e texto legivel.",
            "Aumente a altura ou reduza humanReadableFontSize/textMargin.",
            element.id,recordIndex,"barcode",
            {availableHeight:height,barsHeight:barsHeight,humanReadableFontSize:size,
                humanReadableHeight:textHeight,textMargin:textMargin}));
        rendered.displayText=displayText;rendered.textSize=size;rendered.textHeight=textHeight;
        rendered.textMargin=textMargin;rendered.barsHeight=barsHeight;rendered.textWidth=textWidth;
        rendered.textFontFamily=font.family;rendered.textFontStyle=font.style;
        rendered.fontFallback=font.fallback?font:null;
        rendered.textColor=element.humanReadableColor;rendered.textPosition=element.humanReadablePosition;
        rendered.textAlign=element.humanReadableAlign;
        return rendered;
    }
    function ellipsize(pdf,text,width){
        let marker="...",source=String(text==null?"":text);
        while(marker&&pdf.getTextWidth(marker)>width+0.0001)marker=marker.slice(0,-1);
        if(!marker)return "";
        while(source&&pdf.getTextWidth(source+marker)>width+0.0001)
            source=source.slice(0,-1);
        return source+marker;
    }
    function textBaselineY(box,contentBox,style,size,lineHeight,lineCount){
        if(!(lineCount>0))return null;
        const contentHeight=lineCount*lineHeight;
        let baseline=contentBox.y+size*0.352778;
        if(style.verticalAlign==="middle")
            baseline+=(contentBox.height-contentHeight)/2;
        if(style.verticalAlign==="bottom")
            baseline+=contentBox.height-contentHeight;
        return baseline;
    }
    function fitText(pdf,text,element,path,recordIndex){
        const style=element.style||{},fit=element.fit||{},box=element.box,
            boxes=elementBoxModel(element),padding=boxes.padding,
            contentBox=boxes.contentBox,width=contentBox.width,
            height=contentBox.height;
        const maximum=Math.max(0.1,finite(style.fontSize,10));
        const configuredMinimum=style.minFontSize==null?Math.max(3,maximum/3):
            finite(style.minFontSize,maximum);
        const minimum=Math.max(0.1,configuredMinimum);
        const factor=Math.max(0.5,finite(style.lineHeightFactor,1.15));
        const maxLines=Math.max(1,Math.floor(finite(fit.maxLines,999)));
        if(!(width>0&&height>0))throw engineError(issue("TEXT_CONTENT_BOX_INVALID","error",
            path+"/style/padding","O padding eliminou a area util do texto.",
            "Aumente a caixa ou reduza o padding.",element.id,recordIndex,"text",
            {contentBox:clone(contentBox),
                padding:padding}));
        if(minimum>maximum)throw engineError(issue("TEXT_FONT_RANGE_INVALID","error",
            path+"/style/minFontSize","minFontSize nao pode superar fontSize.",
            "Reduza minFontSize ou aumente fontSize.",element.id,recordIndex,"text",
            {fontSize:maximum,minFontSize:minimum}));
        if(String(text)==="")
            return {lines:[],size:maximum,padding:padding,
                lineHeight:maximum*0.352778*factor,
                contentBox:clone(contentBox),overflowed:false,
                metrics:{contentBox:clone(contentBox),fontSize:maximum,minFontSize:minimum,
                    finalFontSize:maximum,lineCount:0,maxLines:maxLines,
                    overflowed:false,overflowPolicy:fit.overflow||"error",empty:true,
                    lineHeight:maximum*0.352778*factor,contentHeight:0,
                    baselineY:null,baselineOffset:null}};
        let size=maximum,lines=[];
        function measure(candidate){
            pdf.setFontSize(candidate);
            const split=pdf.splitTextToSize(text,width);
            const lineHeight=candidate*0.352778*factor;
            return {lines:split,lineHeight:lineHeight,height:split.length*lineHeight,
                fits:split.length<=maxLines&&split.length*lineHeight<=height};
        }
        let measured=measure(size);
        if(fit.mode==="shrink"){
            while(!measured.fits && size>minimum){
                size=Math.max(minimum,size-0.25); measured=measure(size);
            }
        }
        lines=measured.lines;
        if(!measured.fits){
            const policy=fit.overflow||"error";
            if(policy==="error"){
                const referenceSize=fit.mode==="shrink"?minimum:size;
                const referenceMeasure=measure(referenceSize),referenceLines=referenceMeasure.lines;
                const requiredHeight=referenceMeasure.height+padding.top+padding.bottom;
                const singleLineWidth=pdf.getTextWidth(text)+padding.left+padding.right;
                const fitMessage=fit.mode==="shrink"?
                    " sem reduzir abaixo de "+minimum.toFixed(2)+" pt.":
                    " no tamanho configurado de "+size.toFixed(2)+" pt.";
                const fitSuggestion=fit.mode==="shrink"?
                    "Aumente a caixa (altura minima estimada "+requiredHeight.toFixed(2)+
                        " mm), reduza padding/minFontSize, aumente maxLines ou use clip/ellipsis.":
                    "Aumente a caixa (altura estimada "+requiredHeight.toFixed(2)+
                        " mm), habilite fit.mode shrink ou use clip/ellipsis.";
                throw engineError(issue("TEXT_OVERFLOW","error",path+"/fit/overflow",
                    'Texto "'+text+'" nao cabe no elemento '+(element.id||"sem id")+
                        fitMessage,fitSuggestion,
                    element.id,recordIndex,"text",
                    {box:clone(box),contentBox:clone(contentBox),padding:padding,fontSize:maximum,
                        minFontSize:minimum,finalFontSize:size,lineCount:referenceLines.length,
                        maxLines:maxLines,requiredHeight:requiredHeight,
                        estimatedSingleLineWidth:singleLineWidth,fitMode:fit.mode}));
            }
            const visibleByHeight=Math.max(0,Math.floor(height/measured.lineHeight));
            const visibleLines=Math.min(maxLines,visibleByHeight);
            if(policy==="ellipsis"){
                lines=lines.slice(0,visibleLines);
                if(lines.length){pdf.setFontSize(size);
                    lines[lines.length-1]=ellipsize(pdf,lines[lines.length-1],width);}
            }else if(policy==="clip"){lines=lines.slice(0,visibleLines);}
        }
        const lineHeight=size*0.352778*factor,
            baselineY=textBaselineY(box,contentBox,style,size,lineHeight,lines.length);
        return {lines:lines,size:size,padding:padding,lineHeight:lineHeight,
            contentBox:contentBox,
            overflowed:!measured.fits,metrics:{contentBox:clone(contentBox),
                fontSize:maximum,minFontSize:minimum,finalFontSize:size,
                lineCount:lines.length,maxLines:maxLines,overflowed:!measured.fits,
                overflowPolicy:fit.overflow||"error",lineHeight:lineHeight,
                contentHeight:lines.length*lineHeight,baselineY:baselineY,
                baselineOffset:baselineY===null?null:baselineY-box.y}};
    }
    function validationError(report){
        const first=report.errors[0],error=new Error(first?first.message:"Contrato de rotulo invalido.");
        error.name="FWWebExLabelValidationError";error.code=first?first.code:"CONTRACT_INVALID";
        error.issues=report.issues;error.report=report;return error;
    }
    function applyContainers(layout){
        const elements=layout.elements||[],byId=new Map(elements.map(function(item){return [item.id,item];}));
        const indexes=new Map(elements.map(function(item,index){return [item,index];}));
        const minimumCache=new Map();
        function shrinkWithMinimums(entries,available,vertical){
            const size=vertical?"height":"width",minimum=vertical?"height":"width",
                result=entries.map(function(entry){return entry[size];}),
                active=entries.map(function(entry,index){return index;}),
                minima=entries.map(function(entry){return entry.minimum[minimum];});
            let remaining=Math.max(0,available);
            if(minima.reduce(function(sum,value){return sum+value;},0)>remaining+.000001)
                return minima;
            while(active.length){
                const basisTotal=active.reduce(function(sum,index){return sum+entries[index][size];},0);
                if(!(basisTotal>0)){
                    const share=remaining/active.length;
                    active.forEach(function(index){result[index]=Math.max(minima[index],share);});
                    break;
                }
                const scale=remaining/basisTotal,
                    limited=active.filter(function(index){
                        return entries[index][size]*scale<minima[index]-.000001;
                    });
                if(!limited.length){
                    active.forEach(function(index){result[index]=entries[index][size]*scale;});
                    break;
                }
                limited.forEach(function(index){
                    result[index]=minima[index];remaining-=minima[index];
                    active.splice(active.indexOf(index),1);
                });
                remaining=Math.max(0,remaining);
            }
            return result;
        }
        function equalWithMinimums(entries,available,vertical){
            const minimum=vertical?"height":"width",
                minima=entries.map(function(entry){return entry.minimum[minimum];}),
                result=minima.slice(),active=entries.map(function(entry,index){return index;}),
                minimumTotal=minima.reduce(function(sum,value){return sum+value;},0);
            if(minimumTotal>available+.000001)return result;
            let remaining=available;
            while(active.length){
                const share=remaining/active.length,
                    limited=active.filter(function(index){return minima[index]>share+.000001;});
                if(!limited.length){active.forEach(function(index){result[index]=share;});break;}
                limited.forEach(function(index){
                    result[index]=minima[index];remaining-=minima[index];
                    active.splice(active.indexOf(index),1);
                });
            }
            return result;
        }
        function orderedChildren(container){
            const explicit=(container.layout.children||[]).map(function(id){return byId.get(id);}).filter(Boolean);
            elements.forEach(function(item){
                if(item.containerId===container.id&&explicit.indexOf(item)<0)explicit.push(item);
            });
            return explicit;
        }
        function minimumFor(item,visiting){
            if(minimumCache.has(item.id))return minimumCache.get(item.id);
            const local=minimumStructuralBox(item);
            if(item.type!=="container"||item.layout.overflow!=="error"){
                minimumCache.set(item.id,local);return local;
            }
            visiting=visiting||new Set();
            if(visiting.has(item.id))return local;
            visiting.add(item.id);
            const children=orderedChildren(item),config=item.layout,
                vertical=config.direction!=="horizontal",padding=config.padding,
                shrinkable=config.sizing==="shrink"||config.sizing==="equal",
                stretch=config.crossAlign==="stretch";
            if(!children.length){visiting.delete(item.id);minimumCache.set(item.id,local);return local;}
            let main=0,cross=0;
            children.forEach(function(child){
                const margin=elementBoxModel(child).margin,basis=child.basisBox||child.box,
                    childMinimum=minimumFor(child,visiting),
                    mainSize=vertical?(shrinkable?childMinimum.height:basis.height):
                        (shrinkable?childMinimum.width:basis.width),
                    crossSize=vertical?(stretch?childMinimum.width:basis.width):
                        (stretch?childMinimum.height:basis.height);
                main+=vertical?margin.top+mainSize+margin.bottom:
                    margin.left+mainSize+margin.right;
                cross=Math.max(cross,vertical?
                    margin.left+crossSize+margin.right:
                    margin.top+crossSize+margin.bottom);
            });
            main+=Math.max(0,children.length-1)*config.gap;
            const result=vertical?{
                width:Math.max(local.width,padding.left+cross+padding.right),
                height:Math.max(local.height,padding.top+main+padding.bottom)
            }:{
                width:Math.max(local.width,padding.left+main+padding.right),
                height:Math.max(local.height,padding.top+cross+padding.bottom)
            };
            result.contentWidth=Math.max(.1,result.width-padding.left-padding.right);
            result.contentHeight=Math.max(.1,result.height-padding.top-padding.bottom);
            visiting.delete(item.id);minimumCache.set(item.id,result);return result;
        }
        function apply(container,visited){
            if(visited.has(container.id))return;
            visited.add(container.id);
            const config=container.layout,children=orderedChildren(container),
                vertical=config.direction!=="horizontal",contentBox=elementBoxModel(container).contentBox,
                gap=config.gap;
            const mainStart=vertical?contentBox.y:contentBox.x;
            const mainSize=Math.max(0,vertical?contentBox.height:contentBox.width);
            const crossStart=vertical?contentBox.x:contentBox.y;
            const crossSize=Math.max(0,vertical?contentBox.width:contentBox.height);
            const dimensions=children.map(function(item){
                const margin=elementBoxModel(item).margin;
                const basis=item.basisBox||item.box;
                return {item:item,margin:margin,width:basis.width,height:basis.height,
                    minimum:minimumFor(item),main:null};
            });
            const baseTotal=dimensions.reduce(function(sum,entry){
                return sum+(vertical?entry.margin.top+entry.height+entry.margin.bottom:
                    entry.margin.left+entry.width+entry.margin.right);
            },0);
            let actualGap=gap,total=baseTotal+Math.max(0,children.length-1)*gap;
            const marginTotal=dimensions.reduce(function(sum,entry){
                return sum+(vertical?entry.margin.top+entry.margin.bottom:entry.margin.left+entry.margin.right);
            },0);
            const contentTotal=dimensions.reduce(function(sum,entry){return sum+(vertical?entry.height:entry.width);},0),
                availableContent=Math.max(0,mainSize-marginTotal-
                    Math.max(0,children.length-1)*gap);
            let adjusted=dimensions.map(function(entry){return vertical?entry.height:entry.width;});
            if(config.sizing==="shrink"&&total>mainSize&&contentTotal>0)
                adjusted=shrinkWithMinimums(dimensions,availableContent,vertical);
            if(config.sizing==="equal"&&children.length)
                adjusted=equalWithMinimums(dimensions,availableContent,vertical);
            dimensions.forEach(function(entry,index){entry.main=adjusted[index];});
            const adjustedContentTotal=adjusted.reduce(function(sum,value){return sum+value;},0);
            const adjustedBaseTotal=marginTotal+adjustedContentTotal;
            if((config.sizing==="distribute"||config.mainAlign==="space-between")&&
                children.length>1&&mainSize>adjustedBaseTotal)
                actualGap=(mainSize-adjustedBaseTotal)/(children.length-1);
            total=adjustedBaseTotal+
                Math.max(0,children.length-1)*actualGap;
            let cursor=mainStart,crossOverflow=false;
            if(config.mainAlign==="center"&&total<mainSize)cursor+=(mainSize-total)/2;
            if(config.mainAlign==="end"&&total<mainSize)cursor+=mainSize-total;
            dimensions.forEach(function(entry){
                const item=entry.item,margin=entry.margin;item.box.width=entry.width;item.box.height=entry.height;
                if(vertical){
                    cursor+=margin.top;item.box.y=cursor;
                    if(config.sizing==="equal"||config.sizing==="shrink")item.box.height=entry.main;
                    if(config.crossAlign==="stretch"){item.box.x=crossStart+margin.left;
                        item.box.width=Math.max(entry.minimum.width,
                            crossSize-margin.left-margin.right);}
                    if(config.crossAlign==="left"||config.crossAlign==="start")item.box.x=crossStart+margin.left;
                    if(config.crossAlign==="center")item.box.x=crossStart+
                        (crossSize-margin.left-item.box.width-margin.right)/2+margin.left;
                    if(config.crossAlign==="right"||config.crossAlign==="end")
                        item.box.x=crossStart+crossSize-margin.right-item.box.width;
                    cursor+=item.box.height+margin.bottom;
                }else{
                    cursor+=margin.left;item.box.x=cursor;
                    if(config.sizing==="equal"||config.sizing==="shrink")item.box.width=entry.main;
                    if(config.crossAlign==="stretch"){item.box.y=crossStart+margin.top;
                        item.box.height=Math.max(entry.minimum.height,
                            crossSize-margin.top-margin.bottom);}
                    if(config.crossAlign==="top"||config.crossAlign==="start")item.box.y=crossStart+margin.top;
                    if(config.crossAlign==="middle"||config.crossAlign==="center")
                        item.box.y=crossStart+
                            (crossSize-margin.top-item.box.height-margin.bottom)/2+margin.top;
                    if(config.crossAlign==="bottom"||config.crossAlign==="end")
                        item.box.y=crossStart+crossSize-margin.bottom-item.box.height;
                    cursor+=item.box.width+margin.right;
                }
                const crossBegin=vertical?item.box.x:item.box.y;
                const crossLength=vertical?item.box.width:item.box.height;
                const crossMarginStart=vertical?margin.left:margin.top;
                const crossMarginEnd=vertical?margin.right:margin.bottom;
                if(crossBegin-crossMarginStart<crossStart-0.001||
                    crossBegin+crossLength+crossMarginEnd>crossStart+crossSize+0.001)
                    crossOverflow=true;
                cursor+=actualGap;
            });
            const used=children.length?cursor-actualGap-mainStart:0;
            const hasOverflow=used>mainSize+0.001||crossOverflow;
            container.hasOverflow=hasOverflow;
            if(hasOverflow&&config.overflow==="error")
                throw engineError(issue("CONTAINER_OVERFLOW","error",
                    pointer("elements",indexes.get(container),"layout","overflow"),
                    "Os componentes nao cabem na area "+(container.name||container.id)+".",
                    "Aumente o container, reduza filhos/gap/margens ou use sizing shrink.",
                    container.id,null,"layout",{availableMainSize:mainSize,usedMainSize:used,
                        requiredMainSize:marginTotal+
                            dimensions.reduce(function(sum,entry){return sum+
                                (vertical?entry.minimum.height:entry.minimum.width);},0)+
                            Math.max(0,children.length-1)*gap,
                        minimumLimitedChildren:dimensions.filter(function(entry){
                            return Math.abs(entry.main-(vertical?entry.minimum.height:
                                entry.minimum.width))<.000001;
                        }).map(function(entry){return entry.item.id;}),
                        crossOverflow:crossOverflow,direction:config.direction}));
            children.filter(function(item){return item.type==="container";}).forEach(function(child){apply(child,visited);});
        }
        elements.filter(function(item){return item.type==="container"&&!item.containerId;})
            .forEach(function(container){apply(container,new Set());});
        return layout;
    }
    function resolveLayout(input,records,options){
        options=options||{};
        let report=validateContract(input,records,{
            deferContainerBounds:true,
            requireRecord:options.requireRecord===true
        });
        if(!report.valid)throw validationError(report);
        let layout=report.layout;
        records=report.records;
        const preliminaryIssues=report.issues.slice();
        try{layout=applyContainers(clone(layout));}
        catch(error){
            const failures=error.issues||[issue(error.code||"LAYOUT_FAILED","error","",
                error.message||"Falha no layout.","Revise containers e geometria.",
                null,null,"layout")];
            throw validationError(combinedReport(layout,records,failures,null));
        }
        const flowedLayout=layout;
        report=validateContract(layout,records,{
            requireRecord:options.requireRecord===true
        });
        if(!report.valid)throw validationError(report);
        layout=report.layout;records=report.records;
        const flowedById=new Map(flowedLayout.elements.map(function(element){
            return [element.id,element];
        }));
        layout.elements.forEach(function(element){
            const flowed=flowedById.get(element.id);
            if(element.type==="container"&&flowed&&flowed.hasOverflow===true)
                element.hasOverflow=true;
        });
        report=combinedReport(layout,records,preliminaryIssues,
            {issues:report.issues,metrics:{}});
        return {layout:layout,records:records,report:report};
    }
    function graphIndex(layout){
        const elements=Array.isArray(layout.elements)?layout.elements:[],
            byId=new Map(elements.map(function(item){return [item.id,item];}));
        function childrenOf(item){
            if(!item||item.type!=="container")return [];
            const explicit=item.layout&&Array.isArray(item.layout.children)?
                item.layout.children:[];
            const result=[],seen=new Set();
            explicit.forEach(function(id){
                const child=byId.get(id);
                if(child&&child.id!==item.id&&child.containerId===item.id&&!seen.has(child.id)){
                    seen.add(child.id);result.push(child);
                }
            });
            elements.forEach(function(child){
                if(child.id!==item.id&&child.containerId===item.id&&!seen.has(child.id)){
                    seen.add(child.id);result.push(child);
                }
            });
            return result;
        }
        function descendants(id,result){
            result=result||new Set();
            const parent=byId.get(id);
            childrenOf(parent).forEach(function(child){
                if(result.has(child.id))return;
                result.add(child.id);
                if(child.type==="container")descendants(child.id,result);
            });
            return result;
        }
        return {elements:elements,byId:byId,childrenOf:childrenOf,descendants:descendants};
    }
    function graphAssign(input,ids,containerId,options){
        options=options||{};
        const layout=clone(input),graph=graphIndex(layout);
        ids=Array.isArray(ids)?ids:[ids];
        ids=ids.map(String).filter(function(id,index,list){
            return graph.byId.has(id)&&id!==containerId&&list.indexOf(id)===index;
        });
        const container=graph.byId.get(containerId);
        if(!container||container.type!=="container")
            throw new Error("FWWebEx Labels: container de destino inexistente.");
        ids.forEach(function(id){
            const item=graph.byId.get(id);
            if(item.type==="container"&&graph.descendants(item.id).has(container.id))
                throw new Error("FWWebEx Labels: atribuicao criaria um ciclo de containers.");
        });
        graph.elements.forEach(function(item){
            if(item.type==="container"&&item.layout&&Array.isArray(item.layout.children))
                item.layout.children=item.layout.children.filter(function(id){
                    return ids.indexOf(id)<0;
                });
        });
        const children=container.layout.children||[];
        let index=Number.isFinite(Number(options.index))?
            Math.max(0,Math.min(children.length,Number(options.index))):children.length;
        ids.forEach(function(id,offset){
            const item=graph.byId.get(id);
            item.containerId=container.id;
            if(!item.basisBox)item.basisBox={
                width:item.box.width,height:item.box.height
            };
            children.splice(index+offset,0,id);
        });
        container.layout.children=children;
        return {layout:layout,ids:ids.slice()};
    }
    function graphDuplicate(input,ids,options){
        options=options||{};
        const layout=clone(input),graph=graphIndex(layout),
            selected=(Array.isArray(ids)?ids:[ids]).map(String).filter(function(id,index,list){
                return graph.byId.has(id)&&list.indexOf(id)===index;
            }),copyIds=new Set(selected);
        selected.forEach(function(id){
            const item=graph.byId.get(id);
            if(item&&item.type==="container")
                graph.descendants(id).forEach(function(childId){copyIds.add(childId);});
        });
        const sources=graph.elements.filter(function(item){return copyIds.has(item.id);}),
            idMap=Object.create(null),used=new Set(graph.elements.map(function(item){
                return item.id;
            })),factory=typeof options.idFactory==="function"?options.idFactory:function(id,index){
                return id+"-copy-"+(index+1);
            };
        sources.forEach(function(item,index){
            let next=String(factory(item.id,index,item)||"");
            if(!next)next=item.id+"-copy";
            let suffix=2,base=next;
            while(used.has(next)){next=base+"-"+suffix;suffix++;}
            used.add(next);idMap[item.id]=next;
        });
        const dx=finite(options.offsetX,2),dy=finite(options.offsetY,2),
            copiesBySource=new Map();
        sources.forEach(function(source){
            const copy=clone(source);
            copy.id=idMap[source.id];
            copy.locked=false;
            copy.box.x+=dx;copy.box.y+=dy;
            if(copy.containerId&&idMap[copy.containerId])
                copy.containerId=idMap[copy.containerId];
            if(copy.type==="container"){
                copy.layout.children=(copy.layout.children||[])
                    .filter(function(id){return !!idMap[id];})
                    .map(function(id){return idMap[id];});
            }
            copiesBySource.set(source.id,copy);
        });
        const output=[];
        graph.elements.forEach(function(item){
            output.push(item);
            const copy=copiesBySource.get(item.id);
            if(copy)output.push(copy);
        });
        layout.elements=output;
        const outputById=new Map(output.map(function(item){return [item.id,item];}));
        selected.forEach(function(sourceId){
            const source=graph.byId.get(sourceId),copyId=idMap[sourceId];
            if(!source||!copyId||!source.containerId||idMap[source.containerId])return;
            const parent=outputById.get(source.containerId);
            if(!parent||parent.type!=="container")return;
            const children=parent.layout.children||[],
                sourceIndex=children.indexOf(sourceId);
            if(sourceIndex>=0)children.splice(sourceIndex+1,0,copyId);
            else children.push(copyId);
            parent.layout.children=children;
        });
        return {
            layout:layout,
            ids:selected.map(function(id){return idMap[id];}).filter(Boolean),
            idMap:idMap
        };
    }
    function graphRemove(input,ids,options){
        options=options||{};
        const layout=clone(input),graph=graphIndex(layout),
            removed=new Set((Array.isArray(ids)?ids:[ids]).map(String)
                .filter(function(id){return graph.byId.has(id);}));
        if(options.cascade!==false){
            Array.from(removed).forEach(function(id){
                const item=graph.byId.get(id);
                if(item&&item.type==="container")
                    graph.descendants(id).forEach(function(childId){removed.add(childId);});
            });
        }
        layout.elements=graph.elements.filter(function(item){return !removed.has(item.id);});
        const remaining=new Set(layout.elements.map(function(item){return item.id;}));
        layout.elements.forEach(function(item){
            if(item.containerId&&!remaining.has(item.containerId))item.containerId=null;
            if(item.type==="container")
                item.layout.children=(item.layout.children||[]).filter(function(id){
                    return remaining.has(id)&&!removed.has(id);
                });
        });
        return {layout:layout,removedIds:Array.from(removed)};
    }
    function graphTranslate(input,ids,delta,options){
        options=options||{};delta=delta||{};
        const layout=clone(input),graph=graphIndex(layout),
            roots=(Array.isArray(ids)?ids:[ids]).map(String)
                .filter(function(id,index,list){return graph.byId.has(id)&&list.indexOf(id)===index;}),
            changed=new Set(),dx=finite(delta.dx,0),dy=finite(delta.dy,0);
        roots.forEach(function(id){
            const item=graph.byId.get(id);
            if(options.respectLocked!==false&&item.locked===true)return;
            changed.add(id);
            if(item.type==="container")
                graph.descendants(id).forEach(function(childId){changed.add(childId);});
        });
        layout.elements.forEach(function(item){
            if(!changed.has(item.id))return;
            item.box.x+=dx;item.box.y+=dy;
        });
        return {layout:layout,changedIds:Array.from(changed)};
    }
    const ARRANGE_COMMANDS=new Set([
        "align-left","align-center","align-right","align-top","align-middle",
        "align-bottom","position-above","position-below","position-left",
        "position-right","equal-width","equal-height","equal-size",
        "distribute-horizontal","distribute-vertical"
    ]);
    function arrangeCommand(command,options){
        if(typeof command==="string")return String(command).toLowerCase();
        const spec=command&&typeof command==="object"?command:{};
        Object.keys(spec).forEach(function(key){
            if(options[key]===undefined)options[key]=spec[key];
        });
        const operation=String(spec.operation||"").toLowerCase();
        if(operation==="align")return "align-"+String(spec.mode||"left").toLowerCase();
        if(operation==="position")return "position-"+
            String(spec.direction||"below").toLowerCase();
        if(operation==="distribute")return "distribute-"+
            String(spec.axis||"horizontal").toLowerCase();
        if(operation==="match-size"||operation==="equal"){
            const dimension=String(spec.dimension||"both").toLowerCase();
            return dimension==="both"?"equal-size":"equal-"+dimension;
        }
        return operation;
    }
    function graphArrange(input,ids,command,options){
        options=options&&typeof options==="object"?Object.assign({},options):{};
        command=arrangeCommand(command,options);
        if(!ARRANGE_COMMANDS.has(command))
            throw new Error("FWWebEx Labels: comando arrange invalido: "+command+".");
        const layout=clone(input),graph=graphIndex(layout),seen=new Set();
        let requested=[];
        (Array.isArray(ids)?ids:[ids]).forEach(function(id){
            id=String(id==null?"":id);
            if(id&&graph.byId.has(id)&&!seen.has(id)){seen.add(id);requested.push(id);}
        });
        let referenceId=String(options.referenceId==null?"":options.referenceId);
        if(!graph.byId.has(referenceId))referenceId=requested[requested.length-1]||"";
        const reference=graph.byId.get(referenceId);
        if(!reference)
            throw new Error("FWWebEx Labels: referencia do comando arrange inexistente.");
        const effective=new Set(requested);
        requested.forEach(function(id){
            const item=graph.byId.get(id);
            if(item&&item.type==="container"&&id!==referenceId&&
                graph.descendants(id).has(referenceId))effective.delete(id);
        });
        requested=requested.filter(function(id){
            if(!effective.has(id))return false;
            let parent=graph.byId.get(id),visited=new Set();
            parent=parent&&graph.byId.get(parent.containerId);
            while(parent&&!visited.has(parent.id)){
                if(effective.has(parent.id))return false;
                visited.add(parent.id);parent=graph.byId.get(parent.containerId);
            }
            return true;
        });
        const changed=new Set(),skipped=[],skippedSet=new Set(),epsilon=1e-9;
        function skip(id){if(!skippedSet.has(id)){skippedSet.add(id);skipped.push(id);}}
        function targets(){
            return requested.filter(function(id){return id!==referenceId;})
                .map(function(id){return graph.byId.get(id);}).filter(Boolean);
        }
        function movable(item){
            if(!item||item.id===referenceId)return false;
            if(options.respectLocked!==false&&item.locked===true){skip(item.id);return false;}
            return true;
        }
        function translate(item,x,y){
            const dx=finite(x,item.box.x)-item.box.x,dy=finite(y,item.box.y)-item.box.y;
            if(Math.abs(dx)<=epsilon&&Math.abs(dy)<=epsilon)return;
            const moving=new Set([item.id]);
            if(item.type==="container")
                graph.descendants(item.id).forEach(function(id){moving.add(id);});
            graph.elements.forEach(function(candidate){
                if(!moving.has(candidate.id))return;
                candidate.box.x+=dx;candidate.box.y+=dy;changed.add(candidate.id);
            });
        }
        function resize(item,width,height){
            width=width==null?item.box.width:Math.max(0,finite(width,item.box.width));
            height=height==null?item.box.height:Math.max(0,finite(height,item.box.height));
            if(Math.abs(item.box.width-width)<=epsilon&&
                Math.abs(item.box.height-height)<=epsilon)return;
            item.box.width=width;item.box.height=height;
            item.basisBox=item.basisBox&&typeof item.basisBox==="object"?
                item.basisBox:{};
            item.basisBox.width=width;item.basisBox.height=height;changed.add(item.id);
        }
        function geometric(items,axis,reverse){
            const coordinate=axis==="x"?"x":"y",other=axis==="x"?"y":"x";
            return items.slice().sort(function(a,b){
                const primary=a.box[coordinate]-b.box[coordinate],
                    secondary=a.box[other]-b.box[other];
                return (primary||secondary||String(a.id).localeCompare(String(b.id)))*
                    (reverse?-1:1);
            });
        }
        if(command.indexOf("align-")===0){
            targets().forEach(function(item){
                if(!movable(item))return;
                let x=item.box.x,y=item.box.y;
                if(command==="align-left")x=reference.box.x;
                if(command==="align-center")x=reference.box.x+
                    (reference.box.width-item.box.width)/2;
                if(command==="align-right")x=reference.box.x+reference.box.width-
                    item.box.width;
                if(command==="align-top")y=reference.box.y;
                if(command==="align-middle")y=reference.box.y+
                    (reference.box.height-item.box.height)/2;
                if(command==="align-bottom")y=reference.box.y+reference.box.height-
                    item.box.height;
                translate(item,x,y);
            });
        }else if(command.indexOf("equal-")===0){
            targets().forEach(function(item){
                if(!movable(item))return;
                resize(item,command==="equal-height"?item.box.width:reference.box.width,
                    command==="equal-width"?item.box.height:reference.box.height);
            });
        }else if(command.indexOf("position-")===0){
            const direction=command.slice(9),vertical=direction==="above"||
                    direction==="below",positive=direction==="below"||direction==="right",
                cross=String(options.crossAlign||"start").toLowerCase(),
                gap=Math.max(0,finite(options.gap,0)),axis=vertical?"y":"x",
                ordered=geometric(targets(),axis,!positive);
            if(["start","center","end","stretch"].indexOf(cross)<0)
                throw new Error("FWWebEx Labels: alinhamento transversal invalido: "+cross+".");
            let cursor=vertical?(positive?reference.box.y+reference.box.height:
                reference.box.y):(positive?reference.box.x+reference.box.width:reference.box.x);
            ordered.forEach(function(item){
                const width=vertical&&cross==="stretch"?reference.box.width:item.box.width,
                    height=!vertical&&cross==="stretch"?reference.box.height:item.box.height,
                    mainSize=vertical?height:width;
                if(!movable(item)){
                    cursor+=positive?gap+mainSize:-(gap+mainSize);return;
                }
                resize(item,width,height);
                let x=item.box.x,y=item.box.y;
                if(vertical){
                    y=positive?cursor+gap:cursor-gap-item.box.height;
                    if(cross==="start"||cross==="stretch")x=reference.box.x;
                    if(cross==="center")x=reference.box.x+
                        (reference.box.width-item.box.width)/2;
                    if(cross==="end")x=reference.box.x+reference.box.width-item.box.width;
                    cursor=positive?y+item.box.height:y;
                }else{
                    x=positive?cursor+gap:cursor-gap-item.box.width;
                    if(cross==="start"||cross==="stretch")y=reference.box.y;
                    if(cross==="center")y=reference.box.y+
                        (reference.box.height-item.box.height)/2;
                    if(cross==="end")y=reference.box.y+reference.box.height-item.box.height;
                    cursor=positive?x+item.box.width:x;
                }
                translate(item,x,y);
            });
        }else{
            const horizontal=command==="distribute-horizontal",axis=horizontal?"x":"y",
                size=horizontal?"width":"height",participants=requested.slice();
            if(participants.indexOf(referenceId)<0)participants.push(referenceId);
            const ordered=geometric(participants.map(function(id){return graph.byId.get(id);})
                .filter(Boolean),axis,false);
            if(ordered.length<3)
                throw new Error("FWWebEx Labels: distribuicao requer ao menos tres elementos.");
            const start=ordered[0].box[axis],last=ordered[ordered.length-1],
                end=last.box[axis]+last.box[size],span=end-start,
                used=ordered.reduce(function(total,item){return total+item.box[size];},0),
                gap=(span-used)/(ordered.length-1),positions=new Map();
            let cursor=start;
            ordered.forEach(function(item){
                positions.set(item.id,cursor);cursor+=item.box[size]+gap;
            });
            const offset=reference.box[axis]-positions.get(referenceId);
            ordered.forEach(function(item){
                if(item.id===referenceId||!movable(item))return;
                translate(item,horizontal?positions.get(item.id)+offset:item.box.x,
                    horizontal?item.box.y:positions.get(item.id)+offset);
            });
        }
        const overflowIds=[];
        changed.forEach(function(id){
            const item=graph.byId.get(id);
            if(!item)return;
            const parent=item.containerId&&graph.byId.get(item.containerId),
                nested=parent&&parent.type==="container",
                bounds=nested?elementBoxModel(parent).contentBox:
                    {x:0,y:0,width:finite(layout.page&&layout.page.width,0),
                        height:finite(layout.page&&layout.page.height,0)},
                candidate=nested?elementBoxModel(item).marginBox:item.box;
            if(candidate.x<bounds.x-epsilon||candidate.y<bounds.y-epsilon||
                candidate.x+candidate.width>bounds.x+bounds.width+epsilon||
                candidate.y+candidate.height>bounds.y+bounds.height+epsilon)
                overflowIds.push(id);
        });
        return {layout:layout,changedIds:Array.from(changed),skippedIds:skipped,
            overflowIds:overflowIds,referenceId:referenceId,command:command};
    }
    const SNAP_PRIORITIES={
        reference:1,container:2,"manual-guide":3,element:4,grid:5,page:6
    };
    function snapBaselineOffset(element,metric){
        if(!element||element.type!=="text"||finite(element.rotation,0)!==0)return null;
        if(metric&&metric.baselineOffset!==undefined&&metric.baselineOffset!==null&&
            Number.isFinite(Number(metric.baselineOffset)))
            return Number(metric.baselineOffset);
        if(String(element.template||"")==="")return null;
        const style=element.style||{},padding=normalizeInsets(style.padding,0),
            size=Math.max(.1,finite(metric&&metric.finalFontSize,
                finite(style.fontSize,10))),
            factor=Math.max(.5,finite(style.lineHeightFactor,1.15)),
            lineHeight=Math.max(.0001,finite(metric&&metric.lineHeight,
                size*.352778*factor)),
            lineCount=Math.max(1,Math.floor(finite(metric&&metric.lineCount,1))),
            contentHeight=lineCount*lineHeight,
            contentHeightAvailable=Math.max(0,finite(element.box&&element.box.height,0)-
                padding.top-padding.bottom);
        let offset=padding.top+size*.352778;
        if(style.verticalAlign==="middle")
            offset+=(contentHeightAvailable-contentHeight)/2;
        if(style.verticalAlign==="bottom")
            offset+=contentHeightAvailable-contentHeight;
        return offset;
    }
    function resolveSnap(layout,request){
        layout=layout&&typeof layout==="object"?layout:{};request=request||{};
        const page=layout.page||{},editor=layout.editor||{},snap=editor.snap||{},
            grid=editor.grid||{},elements=Array.isArray(layout.elements)?layout.elements:[],
            byId=new Map(elements.map(function(element){return [element.id,element];})),
            item=byId.get(String(request.elementId||"")),
            raw={x:finite(request.position&&request.position.x,0),
                y:finite(request.position&&request.position.y,0)},
            empty={x:raw.x,y:raw.y,position:{x:raw.x,y:raw.y},
                winners:{x:null,y:null},latch:{x:null,y:null}};
        if(!item||request.disabled===true)return empty;
        const pixelsPerMm=Math.max(.0001,finite(request.pixelsPerMm,1)),
            tolerancePx=Math.max(0,finite(request.tolerancePx,
                finite(snap.tolerancePx,8))),
            hysteresisFactor=Math.max(1,finite(request.hysteresisFactor,1.5)),
            exclude=new Set((Array.isArray(request.excludeIds)?request.excludeIds:[])
                .map(String).concat([String(item.id)])),
            metrics=request.metricsById&&typeof request.metricsById==="object"?
                request.metricsById:{},
            candidates={x:[],y:[]},sequence={value:0};
        function anchors(element,box,metric){
            box=box||element.box||{x:0,y:0,width:0,height:0};
            const width=Math.max(0,finite(box.width,0)),height=Math.max(0,finite(box.height,0)),
                result={
                    x:[{name:"left",offset:0,value:finite(box.x,0)},
                        {name:"center",offset:width/2,value:finite(box.x,0)+width/2},
                        {name:"right",offset:width,value:finite(box.x,0)+width}],
                    y:[{name:"top",offset:0,value:finite(box.y,0)},
                        {name:"middle",offset:height/2,value:finite(box.y,0)+height/2},
                        {name:"bottom",offset:height,value:finite(box.y,0)+height}]
                },baseline=snapBaselineOffset(element,metric);
            if(baseline!==null)result.y.push({name:"baseline",offset:baseline,
                value:finite(box.y,0)+baseline});
            return result;
        }
        const moving=anchors(item,{x:raw.x,y:raw.y,
            width:item.box.width,height:item.box.height},metrics[item.id]);
        function add(axis,origin,sourceId,movingAnchor,targetAnchor,targetMm,
            coordinateMm,label,always){
            const deltaMm=coordinateMm-raw[axis],distancePx=Math.abs(deltaMm)*pixelsPerMm;
            candidates[axis].push({
                key:[origin,sourceId||"",axis,movingAnchor,targetAnchor,
                    Number(targetMm).toFixed(6)].join(":"),
                axis:axis,source:origin,origin:origin,sourceId:sourceId||null,
                priority:SNAP_PRIORITIES[origin],movingAnchor:movingAnchor,
                targetAnchor:targetAnchor,targetMm:targetMm,coordinateMm:coordinateMm,
                deltaMm:deltaMm,distanceMm:Math.abs(deltaMm),distancePx:distancePx,
                label:label||sourceId||origin,always:always===true,sequence:sequence.value++
            });
        }
        function addSameAnchors(source,box,origin,label){
            if(!source)return;
            const target=anchors(source,box,metrics[source.id]);
            ["x","y"].forEach(function(axis){
                target[axis].forEach(function(targetAnchor){
                    const movingAnchor=moving[axis].find(function(anchor){
                        return anchor.name===targetAnchor.name;
                    });
                    if(!movingAnchor)return;
                    add(axis,origin,source.id,movingAnchor.name,targetAnchor.name,
                        targetAnchor.value,targetAnchor.value-movingAnchor.offset,label,false);
                });
            });
        }
        if(snap.enabled===true){
            const reference=byId.get(String(snap.referenceElementId||""));
            if(reference&&!exclude.has(String(reference.id))&&reference.hidden!==true)
                addSameAnchors(reference,reference.box,"reference",
                    reference.name||reference.id);
            const parent=byId.get(String(item.containerId||""));
            if(parent&&parent.type==="container"&&!exclude.has(String(parent.id))){
                const box=elementBoxModel(parent).contentBox;
                addSameAnchors(parent,box,"container",parent.name||parent.id);
            }
            (Array.isArray(editor.guides)?editor.guides:[]).forEach(function(guide,index){
                if(!guide||!Number.isFinite(Number(guide.position)))return;
                const axis=guide.axis==="x"||guide.axis==="vertical"?"x":
                    guide.axis==="y"||guide.axis==="horizontal"?"y":null;
                if(!axis)return;
                const position=Number(guide.position),id=String(guide.id||index),
                    label=guide.name||guide.label||("Guia "+(index+1));
                moving[axis].forEach(function(anchor){
                    add(axis,"manual-guide",id,anchor.name,"guide",position,
                        position-anchor.offset,label,false);
                });
            });
            const referenceId=String(snap.referenceElementId||""),
                parentId=String(item.containerId||"");
            elements.forEach(function(source){
                if(source.hidden===true||exclude.has(String(source.id))||
                    String(source.id)===referenceId||String(source.id)===parentId)return;
                addSameAnchors(source,source.box,"element",source.name||source.id);
            });
        }
        if(grid.enabled===true){
            const step=Math.max(.01,finite(grid.step,1)),gridX=Math.round(raw.x/step)*step,
                gridY=Math.round(raw.y/step)*step;
            add("x","grid","grid","left","grid",gridX,gridX,"Grid",true);
            add("y","grid","grid","top","grid",gridY,gridY,"Grid",true);
        }
        if(snap.enabled===true){
            const width=Math.max(0,finite(page.width,0)),height=Math.max(0,finite(page.height,0)),
                margins=normalizeInsets(page.margins,0),safe=Math.max(0,finite(page.safeArea,0));
            [
                ["x",0,"left","page-left"],["x",width/2,"center","page-center"],
                ["x",width,"right","page-right"],
                ["x",margins.left,"left","margin-left"],
                ["x",width-margins.right,"right","margin-right"],
                ["x",margins.left+safe,"left","safe-left"],
                ["x",width-margins.right-safe,"right","safe-right"],
                ["y",0,"top","page-top"],["y",height/2,"middle","page-middle"],
                ["y",height,"bottom","page-bottom"],
                ["y",margins.top,"top","margin-top"],
                ["y",height-margins.bottom,"bottom","margin-bottom"],
                ["y",margins.top+safe,"top","safe-top"],
                ["y",height-margins.bottom-safe,"bottom","safe-bottom"]
            ].forEach(function(entry){
                const axis=entry[0],target=entry[1],anchorName=entry[2],
                    movingAnchor=moving[axis].find(function(anchor){
                        return anchor.name===anchorName;
                    });
                if(movingAnchor)add(axis,"page","page",anchorName,entry[3],target,
                    target-movingAnchor.offset,"Pagina",false);
            });
        }
        function rank(list){
            return list.slice().sort(function(a,b){
                return a.priority-b.priority||a.distancePx-b.distancePx||
                    a.sequence-b.sequence;
            })[0]||null;
        }
        function select(axis){
            const list=candidates[axis],previous=request.latch&&request.latch[axis],
                previousKey=typeof previous==="string"?previous:previous&&previous.key;
            let latched=previousKey&&list.find(function(candidate){
                return candidate.key===previousKey;
            });
            if(!latched&&previous&&typeof previous==="object"&&
                Number.isFinite(Number(previous.targetMm))){
                const movingAnchor=moving[axis].find(function(anchor){
                    return anchor.name===previous.movingAnchor;
                });
                if(movingAnchor){
                    const coordinate=Number(previous.targetMm)-movingAnchor.offset;
                    latched=Object.assign({},previous,{coordinateMm:coordinate,
                        deltaMm:coordinate-raw[axis],distanceMm:Math.abs(coordinate-raw[axis]),
                        distancePx:Math.abs(coordinate-raw[axis])*pixelsPerMm});
                }
            }
            const eligible=list.filter(function(candidate){
                return candidate.always||candidate.distancePx<=tolerancePx+1e-9;
            });
            if(latched&&(latched.always||
                latched.distancePx<=tolerancePx*hysteresisFactor+1e-9)){
                const higher=rank(eligible.filter(function(candidate){
                    return candidate.priority<latched.priority;
                }));
                return higher||latched;
            }
            return rank(eligible);
        }
        const winnerX=select("x"),winnerY=select("y"),result={
            x:winnerX?winnerX.coordinateMm:raw.x,
            y:winnerY?winnerY.coordinateMm:raw.y,
            winners:{x:winnerX,y:winnerY},latch:{x:winnerX,y:winnerY}
        };
        result.position={x:result.x,y:result.y};
        return result;
    }
    function pageRotationGeometry(rotation,width,height){
        rotation=finite(rotation,0);
        rotation=((rotation%360)+360)%360;
        if([0,90,180,270].indexOf(rotation)<0)rotation=0;
        width=Math.max(0,finite(width,0));height=Math.max(0,finite(height,0));
        let matrix,pageWidth=width,pageHeight=height;
        if(rotation===90){
            matrix=[0,1,-1,0,height,0];pageWidth=height;pageHeight=width;
        }else if(rotation===180){
            matrix=[-1,0,0,-1,width,height];
        }else if(rotation===270){
            matrix=[0,-1,1,0,0,width];pageWidth=height;pageHeight=width;
        }else matrix=[1,0,0,1,0,0];
        return {
            rotation:rotation,sourceWidth:width,sourceHeight:height,
            width:pageWidth,height:pageHeight,pageWidth:pageWidth,pageHeight:pageHeight,
            matrix:matrix
        };
    }
    function pageTransform(page,rotation){
        page=page&&typeof page==="object"?page:{};
        return pageRotationGeometry(defined(rotation,page.rotation),page.width,page.height);
    }
    function transformPoint(matrix,point){
        matrix=matrix||[1,0,0,1,0,0];point=point||{};
        const x=finite(point.x,0),y=finite(point.y,0);
        return {
            x:matrix[0]*x+matrix[2]*y+matrix[4],
            y:matrix[1]*x+matrix[3]*y+matrix[5]
        };
    }
    function invertMatrix(matrix){
        matrix=matrix||[1,0,0,1,0,0];
        const determinant=matrix[0]*matrix[3]-matrix[1]*matrix[2];
        if(Math.abs(determinant)<1e-12)
            throw new Error("A matriz de transformacao da pagina nao e inversivel.");
        return [
            matrix[3]/determinant,-matrix[1]/determinant,
            -matrix[2]/determinant,matrix[0]/determinant,
            (matrix[2]*matrix[5]-matrix[3]*matrix[4])/determinant,
            (matrix[1]*matrix[4]-matrix[0]*matrix[5])/determinant
        ];
    }
    function pageRotationMatrix(pdf,rotation,width,height){
        const matrix=pageRotationGeometry(rotation,width,height).matrix;
        return new pdf.Matrix(matrix[0],matrix[1],matrix[2],matrix[3],matrix[4],matrix[5]);
    }
    function elementRotationMatrix(pdf,angle,box){
        const radians=angle*Math.PI/180,c=Math.cos(radians),s=Math.sin(radians);
        const cx=box.x+box.width/2,cy=box.y+box.height/2;
        return new pdf.Matrix(c,s,-s,c,cx-c*cx+s*cy,cy-s*cx-c*cy);
    }
    function prepareBackground(pdf,layout){
        const background=layout.background;
        if(!background||!background.dataUrl)return null;
        const sourceW=layout.page.width,sourceH=layout.page.height;
        const mime=/^data:image\/(png|jpe?g|webp);/i.exec(background.dataUrl);
        if(!mime)throw engineError(issue("BACKGROUND_DATA_URI_INVALID","error","/background/dataUrl",
            "O background deve ser uma imagem PNG, JPEG ou WEBP em Data URI.",
            "Reimporte a imagem de fundo.","",null,"background"));
        const format=mime[1].toLowerCase()==="png"?"PNG":
            mime[1].toLowerCase()==="webp"?"WEBP":"JPEG";
        let properties;
        try{properties=pdf.getImageProperties(background.dataUrl);}
        catch(error){
            throw engineError(issue("BACKGROUND_IMAGE_INVALID","error","/background/dataUrl",
                "Nao foi possivel ler a imagem de fundo.",
                "Reimporte uma imagem valida.","",null,"background",
                {cause:error&&error.message?error.message:String(error)}));
        }
        const imageW=finite(properties.width,sourceW),imageH=finite(properties.height,sourceH);
        let x=0,y=0,width=sourceW,height=sourceH,clip=false;
        if(background.fit==="contain"||background.fit==="cover"){
            const scale=background.fit==="contain"?Math.min(sourceW/imageW,sourceH/imageH):
                Math.max(sourceW/imageW,sourceH/imageH);
            width=imageW*scale;height=imageH*scale;x=(sourceW-width)/2;y=(sourceH-height)/2;
            clip=background.fit==="cover";
        }
        return {dataUrl:background.dataUrl,format:format,x:x,y:y,width:width,height:height,
            clip:clip,opacity:Math.min(1,Math.max(0,finite(background.opacity,1)))};
    }
    function prepareRenderPlan(pdf,layout,records){
        const issues=[],pages=[],metrics={records:[]},indexes=new Map();
        layout.elements.forEach(function(element,index){indexes.set(element,index);});
        const elementsById=new Map(layout.elements.map(function(element){
            return [element.id,element];
        }));
        function clipBoxes(element){
            const boxes=[],visited=new Set();let parent=elementsById.get(element.containerId);
            while(parent&&parent.type==="container"&&!visited.has(parent.id)){
                visited.add(parent.id);
                if(parent.layout.clipChildren===true||parent.layout.overflow==="clip")
                    boxes.unshift(clone(elementBoxModel(parent).outerBox));
                parent=elementsById.get(parent.containerId);
            }
            return boxes;
        }
        const ordered=layout.elements.slice().sort(function(a,b){
            return a.zIndex===b.zIndex?indexes.get(a)-indexes.get(b):a.zIndex-b.zIndex;
        });
        let background=null;
        try{background=prepareBackground(pdf,layout);}
        catch(error){
            if(error.issue)issues.push(error.issue);
            else issues.push(issue("BACKGROUND_PREPARE_FAILED","error","/background",
                error.message||"Falha ao preparar background.","Revise a imagem de fundo.",
                null,null,"background"));
        }
        records.forEach(function(record,recordIndex){
            let data;
            try{data=prepareData(layout,record);}
            catch(error){
                const failures=error.issues||[issue(error.code||"DATA_PREPARE_FAILED","error","",
                    error.message||"Falha ao preparar dados.","Revise os dados e defaults.",
                    null,recordIndex,"data")];
                Array.prototype.push.apply(issues,failures);return;
            }
            const page={recordIndex:recordIndex,data:data,elements:[],background:background};
            const recordMetrics={elements:{}};
            ordered.forEach(function(element){
                if(element.type==="container"||element.hidden)return;
                const index=indexes.get(element),path=pointer("elements",index);
                const text=value(element.template,data),box=element.box;
                try{
                    if(element.type==="text"){
                        pdf.setTextColor("#000000");pdf.setFont("helvetica","normal");pdf.setFontSize(10);
                        if(typeof pdf.setCharSpace==="function")pdf.setCharSpace(0);
                        const font=resolvePDFFont(pdf,element.style.fontFamily,
                            element.style.fontStyle);
                        pdf.setFont(font.family,font.style);
                        if(typeof pdf.setCharSpace==="function")
                            pdf.setCharSpace(finite(element.style.letterSpacing,0));
                        const fitted=fitText(pdf,text,element,path,recordIndex);
                        page.elements.push({element:element,text:text,fitted:fitted,font:font,
                            clipBoxes:clipBoxes(element)});
                        recordMetrics.elements[element.id]=clone(fitted.metrics);
                        recordMetrics.elements[element.id].font={
                            requestedFamily:font.requestedFamily,requestedStyle:font.requestedStyle,
                            family:font.family,style:font.style,fallback:font.fallback};
                        if(font.fallback)issues.push(issue("FONT_FALLBACK_USED","warning",
                            path+"/style/fontFamily",
                            "A fonte solicitada nao esta disponivel no jsPDF e recebeu fallback.",
                            "Registre a fonte no jsPDF ou escolha uma fonte disponivel.",
                            element.id,recordIndex,"text",clone(recordMetrics.elements[element.id].font)));
                        if(fitted.overflowed)issues.push(issue("TEXT_OVERFLOW_APPLIED","warning",
                            path+"/fit/overflow",
                            "O texto excedeu a area e recebeu a politica "+element.fit.overflow+".",
                            "Confira o preview de impressao.",element.id,recordIndex,"text",
                            clone(fitted.metrics)));
                    }else if(element.type==="barcode"){
                        const boxes=elementBoxModel(element),quiet=boxes.quietZone,
                            contentBox=boxes.contentBox,available=contentBox.width;
                        if(!(available>0))throw engineError(issue("BARCODE_CONTENT_BOX_INVALID","error",
                            path+"/quietZone","A zona silenciosa eliminou a largura util do barcode.",
                            "Aumente a caixa ou reduza quietZone.",element.id,recordIndex,"barcode",
                            {boxWidth:box.width,quietZone:quiet,availableWidth:available}));
                        let rendered=barcode(text,element,available,box.height,layout,path,recordIndex);
                        rendered=fitBarcodeText(pdf,rendered,element,available,box.height,path,recordIndex);
                        page.elements.push({element:element,text:text,barcode:rendered,
                            quietZone:quiet,contentBox:contentBox,availableWidth:available,
                            clipBoxes:clipBoxes(element)});
                        recordMetrics.elements[element.id]={contentBox:clone(contentBox),
                            format:rendered.format,
                            moduleCount:rendered.moduleCount,moduleWidth:rendered.moduleWidth,
                            minModuleWidth:element.minModuleWidth,barsHeight:rendered.barsHeight,
                            humanReadableFontSize:rendered.textSize,textMargin:rendered.textMargin,
                            inputValue:rendered.inputValue,encodedDisplayText:rendered.value};
                        if(rendered.moduleBelowMinimum)
                            issues.push(issue("BARCODE_MODULE_TOO_NARROW_ALLOWED","warning",
                                path+"/overflow",
                                "A largura do modulo ficou abaixo do minimo configurado.",
                                "Aumente a caixa, reduza minModuleWidth ou use overflow error para bloquear.",
                                element.id,recordIndex,"barcode",
                                {format:rendered.format,value:rendered.inputValue,
                                    moduleCount:rendered.moduleCount,
                                    moduleWidth:rendered.moduleWidth,
                                    minModuleWidth:element.minModuleWidth,
                                    requiredWidth:rendered.requiredWidth,
                                    availableWidth:available}));
                        if(rendered.fontFallback)
                            issues.push(issue("FONT_FALLBACK_USED","warning",
                                path+"/humanReadableFontFamily",
                                "A fonte do texto legivel do barcode recebeu fallback.",
                                "Registre a fonte no jsPDF ou escolha uma fonte disponivel.",
                                element.id,recordIndex,"barcode",clone(rendered.fontFallback)));
                        if(rendered.textWidth>available+0.0001)
                            issues.push(issue("BARCODE_TEXT_OVERFLOW_APPLIED","warning",
                                path+"/textOverflow",
                                "O texto legivel excedeu a largura e recebeu a politica "+
                                    element.textOverflow+".","Confira o preview de impressao.",
                                element.id,recordIndex,"barcode",clone(recordMetrics.elements[element.id])));
                    }
                }catch(error){
                    if(error.issue)issues.push(error.issue);
                    else issues.push(issue("ELEMENT_PREPARE_FAILED","error",path,
                        error.message||"Falha ao preparar elemento.",
                        "Revise as propriedades do elemento.",element.id,recordIndex,"renderer",
                        {cause:error&&error.stack?error.stack:String(error)}));
                }
            });
            metrics.records[recordIndex]=recordMetrics;pages.push(page);
        });
        return {pages:pages,issues:issues,metrics:metrics};
    }
    function resetGraphicsState(pdf){
        pdf.setTextColor("#000000");pdf.setDrawColor("#000000");pdf.setFillColor("#ffffff");
        pdf.setFont("helvetica","normal");pdf.setFontSize(10);
        if(typeof pdf.setCharSpace==="function")pdf.setCharSpace(0);
        if(typeof pdf.setLineWidth==="function")pdf.setLineWidth(0.2);
    }
    function applyClip(pdf,box){
        if(typeof pdf.clip!=="function")return;
        pdf.rect(box.x,box.y,box.width,box.height);
        pdf.clip();
        if(typeof pdf.discardPath==="function")pdf.discardPath();
    }
    function setPDFColor(pdf,method,color,fallback){
        try{pdf[method](color||fallback);}
        catch(error){pdf[method](fallback);}
    }
    function renderBarcodeBars(pdf,rendered,x,y,width,height){
        const encodings=rendered.encodings||[];
        const maximumHeight=Math.max.apply(Math,encodings.map(function(encoding){
            return encoding.height;
        }).concat([1]));
        let moduleOffset=0;
        encodings.forEach(function(encoding){
            const data=encoding.data,segmentHeight=height*(encoding.height/maximumHeight);
            setPDFColor(pdf,"setFillColor",encoding.lineColor||rendered.lineColor,"#000000");
            let index=0;
            while(index<data.length){
                const value=Number(data.charAt(index));
                if(!(value>0)){index++;continue;}
                let end=index+1;
                while(end<data.length&&data.charAt(end)===data.charAt(index))end++;
                pdf.rect(x+(moduleOffset+index)*rendered.moduleWidth,y,
                    (end-index)*rendered.moduleWidth,segmentHeight*value,"F");
                index=end;
            }
            moduleOffset+=data.length;
        });
    }
    function renderPreparedPage(pdf,layout,page){
        const background=page.background;
        if(background){
            pdf.saveGraphicsState();
            try{
                if(background.opacity<1&&pdf.GState&&typeof pdf.setGState==="function")
                    pdf.setGState(new pdf.GState({opacity:background.opacity}));
                if(background.clip)applyClip(pdf,{x:0,y:0,width:layout.page.width,height:layout.page.height});
                pdf.addImage(background.dataUrl,background.format,background.x,background.y,
                    background.width,background.height,undefined,"FAST");
            }finally{pdf.restoreGraphicsState();}
        }
        page.elements.forEach(function(entry){
            const element=entry.element,box=element.box,angle=finite(element.rotation,0);
            pdf.saveGraphicsState();
            try{
                resetGraphicsState(pdf);
                (entry.clipBoxes||[]).forEach(function(clipBox){applyClip(pdf,clipBox);});
                if(angle%360!==0)pdf.setCurrentTransformationMatrix(
                    elementRotationMatrix(pdf,angle,box));
                if(entry.barcode){
                    const rendered=entry.barcode;
                    const barcodeBox=entry.contentBox||elementBoxModel(element).contentBox,
                        contentX=barcodeBox.x;
                    if(rendered.background&&rendered.background!=="transparent"&&
                        rendered.background!=="none"){
                        setPDFColor(pdf,"setFillColor",rendered.background,"#ffffff");
                        pdf.rect(box.x,box.y,box.width,box.height,"F");
                    }
                    const textOnTop=rendered.textPosition==="top";
                    const barsY=box.y+(textOnTop?rendered.textHeight+rendered.textMargin:0);
                    renderBarcodeBars(pdf,rendered,contentX,barsY,
                        entry.availableWidth,rendered.barsHeight);
                    if(element.displayValue!==false&&rendered.displayText){
                        pdf.setFont(rendered.textFontFamily,rendered.textFontStyle);
                        pdf.setFontSize(rendered.textSize);
                        setPDFColor(pdf,"setTextColor",rendered.textColor,"#000000");
                        if(element.textOverflow==="clip"&&rendered.textWidth>entry.availableWidth)
                            applyClip(pdf,{x:contentX,y:textOnTop?box.y:
                                box.y+rendered.barsHeight,width:entry.availableWidth,
                                height:rendered.textHeight+rendered.textMargin});
                        let textX=contentX;
                        if(rendered.textAlign==="center")textX+=entry.availableWidth/2;
                        if(rendered.textAlign==="right")textX+=entry.availableWidth;
                        const textY=textOnTop?box.y+rendered.textHeight*0.82:
                            box.y+rendered.barsHeight+rendered.textMargin+
                                rendered.textHeight*0.82;
                        pdf.text(rendered.displayText,textX,textY,{align:rendered.textAlign});
                    }
                    return;
                }
                const style=element.style,fitted=entry.fitted,content=fitted.contentBox;
                pdf.setFont(entry.font.family,entry.font.style);
                pdf.setTextColor(style.color||"#000000");pdf.setFontSize(fitted.size);
                if(typeof pdf.setCharSpace==="function")
                    pdf.setCharSpace(finite(style.letterSpacing,0));
                if(!fitted.lines.length)return;
                if(fitted.overflowed&&element.fit.overflow==="clip")applyClip(pdf,content);
                let y=fitted.metrics&&Number.isFinite(fitted.metrics.baselineY)?
                    fitted.metrics.baselineY:content.y+fitted.size*0.352778;
                let x=content.x;
                if(style.align==="center")x=content.x+content.width/2;
                if(style.align==="right")x=content.x+content.width;
                const textOptions=Object.assign({},element.textOptions||{},{
                    align:style.align,lineHeightFactor:style.lineHeightFactor});
                delete textOptions.angle;
                if(style.align==="justify")textOptions.maxWidth=content.width;
                pdf.text(fitted.lines,x,y,textOptions);
            }finally{pdf.restoreGraphicsState();}
        });
    }
    function stableJSONValue(value){
        if(Array.isArray(value))return value.map(stableJSONValue);
        if(value&&typeof value==="object"){
            const result={};Object.keys(value).sort().forEach(function(key){
                result[key]=stableJSONValue(value[key]);
            });return result;
        }
        return value;
    }
    function issueIdentity(item){
        return JSON.stringify(stableJSONValue([
            item.code,item.severity,item.path,item.elementId,item.recordIndex,
            item.phase,item.message,item.suggestion,item.details
        ]));
    }
    function diagnosticGroupPath(problem){
        let path=String(problem.path||"");
        if(problem.recordIndex===undefined||problem.recordIndex===null)return path;
        const index=String(problem.recordIndex),root="/"+index,records="/records/"+index;
        if(path===root||path.indexOf(root+"/")===0)
            path="/*"+path.slice(root.length);
        else if(path===records||path.indexOf(records+"/")===0)
            path="/records/*"+path.slice(records.length);
        return path;
    }
    function summarizeIssues(source){
        const groups=[],byKey=new Map();
        (source||[]).forEach(function(problem){
            const key=JSON.stringify([problem.severity||"warning",
                problem.code||problem.message||"",problem.elementId||"",
                problem.elementId?"":diagnosticGroupPath(problem)]);
            let group=byKey.get(key);
            if(!group){
                group={key:key,problem:problem,items:[],records:[],
                    code:problem.code||null,severity:problem.severity||"warning",
                    elementId:problem.elementId||null,paths:[],phases:[],
                    messages:[],suggestions:[]};
                byKey.set(key,group);groups.push(group);
            }
            group.items.push(problem);
            if(problem.recordIndex!==undefined&&problem.recordIndex!==null&&
                group.records.indexOf(problem.recordIndex)<0)
                group.records.push(problem.recordIndex);
            if(problem.path&&group.paths.indexOf(problem.path)<0)group.paths.push(problem.path);
            if(problem.phase&&group.phases.indexOf(problem.phase)<0)group.phases.push(problem.phase);
            if(problem.message&&group.messages.indexOf(problem.message)<0)
                group.messages.push(problem.message);
            if(problem.suggestion&&group.suggestions.indexOf(problem.suggestion)<0)
                group.suggestions.push(problem.suggestion);
        });
        groups.forEach(function(group){
            group.records.sort(function(a,b){return a-b;});
            group.occurrenceCount=group.items.length;
            group.affectedRecordIndexes=group.records.slice();
            group.affectedRecordCount=group.records.length;
            group.occurrences=group.items;
        });
        return groups;
    }
    function combinedReport(layout,records,baseIssues,plan){
        const issues=[],seen=new Set();
        [baseIssues,plan?plan.issues:[]].forEach(function(group){
            (group||[]).forEach(function(item){
                const key=issueIdentity(item);
                if(!seen.has(key)){seen.add(key);issues.push(item);}
            });
        });
        const errors=issues.filter(function(item){return item.severity==="error";});
        return {valid:!errors.length,issues:issues,errors:errors,
            warnings:issues.filter(function(item){return item.severity==="warning";}),
            layout:layout,records:records,metrics:plan?plan.metrics:{}};
    }
    async function generate(layout,records,options){
        options=options||{};
        const resolved=resolveLayout(layout,records,{requireRecord:true});
        layout=resolved.layout;records=resolved.records;
        let report=resolved.report;
        const requestedRotation=options.rotation!=null?Number(options.rotation):layout.page.rotation;
        const rotation=((requestedRotation%360)+360)%360;
        if(!Number.isFinite(requestedRotation)||[0,90,180,270].indexOf(rotation)<0){
            const problem=issue("PAGE_ROTATION_INVALID","error","/page/rotation",
                "Rotacao deve ser 0, 90, 180 ou 270.","Escolha uma rotacao ortogonal.");
            throw validationError(combinedReport(layout,records,[problem],null));
        }
        const swap=rotation===90||rotation===270,sourceW=layout.page.width,sourceH=layout.page.height;
        const pageW=swap?sourceH:sourceW,pageH=swap?sourceW:sourceH;
        const PDFService=window.FWWebEx&&window.FWWebEx.PDF;
        if(!PDFService){
            const dependencyError=new Error("WebExFeatureJsPDF nao foi carregada.");
            dependencyError.name="FWWebExPDFDependencyError";
            dependencyError.code="FWPDF_DEPENDENCY_MISSING";
            throw dependencyError;
        }
        if(typeof PDFService.whenReady==="function")
            await PDFService.whenReady(options.dependencyTimeout);
        else if(typeof PDFService.isReady!=="function"||!PDFService.isReady()){
            const dependencyError=new Error("jsPDF ainda nao esta disponivel.");
            dependencyError.name="FWWebExPDFDependencyError";
            dependencyError.code="FWPDF_DEPENDENCY_MISSING";
            throw dependencyError;
        }
        const pdf=PDFService.create({unit:"mm",format:[pageW,pageH],
            orientation:pageW>pageH?"landscape":"portrait",
            compress:true,putOnlyUsedFonts:true});
        const plan=prepareRenderPlan(pdf,layout,records);
        report=combinedReport(layout,records,report.issues,plan);
        if(!report.valid)throw validationError(report);
        if(options.validateOnly!==true){
            for(let pageIndex=0;pageIndex<plan.pages.length;pageIndex++){
                if(pageIndex)pdf.addPage([pageW,pageH],pageW>pageH?"landscape":"portrait");
                let renderFailure=null;
                pdf.advancedAPI(function(document){
                    document.saveGraphicsState();
                    try{
                        if(rotation!==0)document.setCurrentTransformationMatrix(
                            pageRotationMatrix(document,rotation,sourceW,sourceH));
                        renderPreparedPage(document,layout,plan.pages[pageIndex]);
                    }catch(error){renderFailure=error;}
                    finally{document.restoreGraphicsState();}
                });
                if(renderFailure){
                    const failures=renderFailure.issues||[issue(renderFailure.code||"RENDER_FAILED",
                        "error","",renderFailure.message||"Falha ao renderizar PDF.",
                        "Revise o contrato e os dados.",null,pageIndex,"renderer")];
                    throw validationError(combinedReport(layout,records,report.issues.concat(failures),null));
                }
            }
        }
        pdf.__fwwebexLabelReport=report;
        if(options.autoPrint===true)pdf.autoPrint();
        let output=pdf;
        if(options.output==="blob")output=pdf.output("blob");
        else if(options.output==="datauristring")output=pdf.output("datauristring");
        else if(options.output==="arraybuffer")output=pdf.output("arraybuffer");
        else if(options.output==="none")output=null;
        else if(options.output!=="pdf")pdf.save(options.fileName||((layout.name||"rotulos")+".pdf"));
        if(options.returnResult===true||options.output==="none")
            return {pdf:pdf,output:output,report:report,layout:layout};
        return output;
    }
    window.FWWebExLabels=window.FWWebExLabels||{};
    window.FWWebExLabels.contract=window.FWWebExLabels.contract||{};
    window.FWWebExLabels.renderer=window.FWWebExLabels.renderer||{};
    window.FWWebExLabels.layout=window.FWWebExLabels.layout||{};
    window.FWWebExLabels.geometry=window.FWWebExLabels.geometry||{};
    window.FWWebExLabels.snap=window.FWWebExLabels.snap||{};
    window.FWWebExLabels.diagnostics=window.FWWebExLabels.diagnostics||{};
    window.FWWebExLabels.contract.normalize=normalizeLayout;
    window.FWWebExLabels.contract.serialize=serializeLayout;
    window.FWWebExLabels.contract.validate=validateContract;
    window.FWWebExLabels.contract.createSampleRecords=createSampleRecords;
    window.FWWebExLabels.renderer.generate=generate;
    window.FWWebExLabels.layout.resolve=resolveLayout;
    window.FWWebExLabels.layout.reflow=resolveLayout;
    window.FWWebExLabels.layout.assign=graphAssign;
    window.FWWebExLabels.layout.duplicate=graphDuplicate;
    window.FWWebExLabels.layout.remove=graphRemove;
    window.FWWebExLabels.layout.translate=graphTranslate;
    window.FWWebExLabels.layout.arrange=graphArrange;
    window.FWWebExLabels.layout.align=function(layout,ids,options){
        return graphArrange(layout,ids,Object.assign({operation:"align"},options||{}));
    };
    window.FWWebExLabels.layout.position=function(layout,ids,options){
        return graphArrange(layout,ids,Object.assign({operation:"position"},options||{}));
    };
    window.FWWebExLabels.layout.distribute=function(layout,ids,options){
        return graphArrange(layout,ids,Object.assign({operation:"distribute"},options||{}));
    };
    window.FWWebExLabels.layout.matchSize=function(layout,ids,options){
        return graphArrange(layout,ids,Object.assign({operation:"match-size"},options||{}));
    };
    window.FWWebExLabels.geometry.pageRotationGeometry=pageRotationGeometry;
    window.FWWebExLabels.geometry.pageTransform=pageTransform;
    window.FWWebExLabels.geometry.transformPoint=transformPoint;
    window.FWWebExLabels.geometry.invertMatrix=invertMatrix;
    window.FWWebExLabels.geometry.rotatedBounds=function(element){
        return clone(rotatedBounds(element));
    };
    window.FWWebExLabels.geometry.boxModel=function(element,boxOverride){
        return clone(elementBoxModel(element,boxOverride));
    };
    window.FWWebExLabels.geometry.insetBox=function(box,insets){
        return clone(insetBox(elementBoxModel({box:box||{}}).elementBox,
            normalizeInsets(insets,0)));
    };
    window.FWWebExLabels.geometry.outsetBox=function(box,insets){
        return clone(outsetBox(elementBoxModel({box:box||{}}).elementBox,
            normalizeInsets(insets,0)));
    };
    window.FWWebExLabels.geometry.minimumStructuralBox=function(element){
        return clone(minimumStructuralBox(element));
    };
    window.FWWebExLabels.snap.resolve=resolveSnap;
    window.FWWebExLabels.snap.priorities=clone(SNAP_PRIORITIES);
    window.FWWebExLabels.snap.textBaselineOffset=snapBaselineOffset;
    window.FWWebExLabels.diagnostics.deduplicate=function(issues){
        const result=[],seen=new Set();
        (issues||[]).forEach(function(item){
            const key=issueIdentity(item);
            if(!seen.has(key)){seen.add(key);result.push(item);}
        });
        return result;
    };
    window.FWWebExLabels.diagnostics.summarize=summarizeIssues;
    window.FWWebExLabels.layoutEngine=window.FWWebExLabels.layout;
    window.FWWebExLabels.generate=generate;
})();
