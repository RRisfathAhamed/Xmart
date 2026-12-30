const {chromium}=require("playwright"),fs=require("fs"),ts=require("typescript"),React=require("react"),{renderToStaticMarkup}=require("react-dom/server")
require.extensions[".tsx"]=(m,file)=>m._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText,file)
const {Parcel}=require("./app/motion.tsx")
;(async()=>{
 const b=await chromium.launch({executablePath:"C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe"})
 try{
 const p=await b.newPage({viewport:{width:390,height:824}})
 await p.goto("http://127.0.0.1:3017/")
 for(const [status,name] of [["Packed","packing"],["Handed to courier","handover"]]){
 const html=renderToStaticMarkup(React.createElement(Parcel,{order:{status,info:{delivery:"Courier",courier:"Courier",tracking:"QA-1234"},lines:["iphone","case","cable"].map(id=>({id,image:"/"+id+".webp"}))}}))
 await p.setContent('<base href="http://127.0.0.1:3017/"><style>*{box-sizing:border-box}body{font:14px Arial;--paper:#f7f8fc}.between{display:flex;justify-content:space-between}</style>'+html)
 await p.addStyleTag({path:"app/motion.css"})
 await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
 await p.evaluate(()=>document.getAnimations().forEach(a=>{a.pause();a.currentTime=350}))
 await p.locator(".fulfilment").screenshot({path:"output/playwright/"+(name==="packing"?"items":name)+".png"})
 if(name==="packing"){await p.evaluate(()=>document.getAnimations().forEach(a=>a.currentTime=3400));await p.locator(".fulfilment").screenshot({path:"output/playwright/packing.png"})}
 }
 }finally{await b.close()}
})()
