const {chromium}=require('playwright')
;(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'})
try{const p=await b.newPage()
for(const width of [1024,941,1150,768,900,1366]){
await p.setViewportSize({width,height:860});await p.goto('http://127.0.0.1:3017/');await p.waitForTimeout(1000)
console.log(width,await p.locator('.copy').evaluate(x=>{let s=getComputedStyle(x);return [s.display,s.opacity,s.visibility,s.left,s.width,s.animationName,x.getBoundingClientRect().top,document.elementFromPoint(125,160)?.outerHTML.slice(0,80)]}))
await p.screenshot({path:'output/playwright/inspect'+width+'.png'})
}}finally{await b.close()}})()
