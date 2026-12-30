const {chromium}=require("playwright"),fs=require("fs"),ts=require("typescript"),React=require("react"),{renderToStaticMarkup}=require("react-dom/server")
require.extensions[".tsx"]=(m,file)=>m._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText,file)
const {Parcel}=require("./app/motion.tsx")
;(async()=>{
 const b=await chromium.launch({executablePath:"C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe"})
 try{
 const dimensions={width:680,height:540}
 const p=await b.newPage({viewport:dimensions,recordVideo:{dir:"private",size:dimensions}})
 const video=p.video()
 const css=fs.readFileSync("app/motion.css","utf8")
 const render=(status)=>renderToStaticMarkup(React.createElement(Parcel,{order:{status,info:{delivery:"Courier",courier:"Demo shipment",tracking:"QA-1234"},lines:["iphone","case","cable"].map(id=>({id,image:"/"+id+".webp"}))}}))
 const scene=status=>'<base href="http://127.0.0.1:3017/"><style>'+css+'*{box-sizing:border-box}body{font:15px Segoe UI,Arial;--paper:#f6f7fa;margin:32px 36px;color:#171717}.between,header{display:flex;justify-content:space-between;align-items:center}header{font-weight:600;color:#904118}header img{width:114px}h1{font-size:32px;letter-spacing:-1.3px;margin:28px 0 20px}.fulfilment{padding:28px}.deliveryLine{display:flex;margin-top:26px}.deliveryLine li{display:block;text-align:center}.deliveryLine li:before{top:13px;left:-50%;right:50%;height:2px;width:auto}.deliveryLine span{margin:0 auto 8px}.parcelStage{margin-bottom:16px}</style><header><img src="/logo.webp">Order tracking preview</header><h1>'+status+'</h1>'+render(status)
 for(const [s,t] of [["Packed",3900],["Handed to courier",3300],["Delivered",1400]]){
 await p.setContent(scene(s))
 await p.waitForTimeout(t)
 }
 await p.close()
 await video.saveAs("output/playwright/fulfilment.webm")
 }finally{await b.close()}
})()
