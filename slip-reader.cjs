const path=require("node:path"),fs=require("node:fs")
const req=require("node:module").createRequire(path.resolve(process.env.XMART_OCR_ROOT||(fs.existsSync("private/slip-reader/node_modules")?"private/slip-reader":"../../slip-reader"),"package.json"))
async function read(file){
 let image
 if(file.endsWith(".pdf")){
 const canvas=req("@napi-rs/canvas")
 for(const key of ["DOMMatrix","Path2D","ImageData"])globalThis[key]=canvas[key]
 const pdf=await import(require("node:url").pathToFileURL(req.resolve("pdfjs-dist/legacy/build/pdf.mjs")).href)
 const doc=await pdf.getDocument({data:new Uint8Array(fs.readFileSync(file)),isEvalSupported:false,maxImageSize:20000000}).promise
 const page=await doc.getPage(1)
 const text=(await page.getTextContent()).items.map(i=>i.str+(i.hasEOL?"\n":" ")).join("")
 if(text.trim().length>40&&/bank|transfer|deposit|account/i.test(text))return text
 const v=page.getViewport({scale:1}),viewport=page.getViewport({scale:2200/Math.max(v.width,v.height)})
 const c=canvas.createCanvas(Math.ceil(viewport.width),Math.ceil(viewport.height))
 await page.render({canvasContext:c.getContext("2d"),viewport}).promise
 image=c.toBuffer("image/png")
 }else image=await require("sharp")(file).flatten({background:"white"}).resize(1800,2400,{fit:"inside"}).grayscale().png().toBuffer()
 const worker=await req("tesseract.js").createWorker("eng",1,{langPath:req("@tesseract.js-data/eng").langPath,gzip:true,cacheMethod:"none"})
 try{return (await worker.recognize(image)).data.text}finally{await worker.terminate()}
}
read(process.argv[2]).then(text=>{process.stdout.write("\nSCAN:"+JSON.stringify(text.slice(0,16000)))}).catch(()=>process.exitCode=1)
