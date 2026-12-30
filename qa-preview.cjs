const {chromium}=require('playwright'),assert=require('node:assert/strict')
const server=require('http').createServer((req,res)=>{
const f=require('path').basename(req.url)||'index.html'
if(!/^[\w.-]+$/.test(f)||!f.includes('.'))return res.writeHead(404).end()
require('fs').readFile('xmart-preview/dist/'+f,(err,b)=>err?res.writeHead(404).end():res.writeHead(200,{'Content-Type':({html:'text/html',css:'text/css',js:'text/javascript',webp:'image/webp'})[f.split('.').pop()]||'application/octet-stream'}).end(b))
}).listen(0,'127.0.0.1',async()=>{
const b=await chromium.launch({executablePath:'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'})
try{
const p=await b.newPage();p.setDefaultTimeout(4500);const errors=[];p.on('pageerror',e=>errors.push(e.message))
await p.goto('http://127.0.0.1:'+server.address().port+'/')
await p.waitForTimeout(4600)
for(const width of [1440,1024,768,390,320]){
await p.setViewportSize({width,height:810})
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width)
if(width===1440)await p.screenshot({path:'output/playwright/customer.png'})
}
await p.locator('#all').click();await p.waitForSelector('#search',{state:'visible'});await p.fill('#search','iphone');const add=p.locator('.card .cta').first();await add.click();await add.click()
assert.equal(await p.innerText('#count'),'1')
await p.click('[aria-label=Cart]');await p.click('text=Checkout →')
await p.selectOption('[aria-label=Delivery]','Domex');await p.selectOption('[aria-label=Payment]','Bank transfer')
assert.equal(await p.locator('.notice').count(),2)
await p.click('text=Review order');await p.click('text=Place demo order');await p.waitForSelector('text=DEMO-1')
assert.equal(await p.innerText('#count'),'0')
for(const port of [3017,3038]){
const r=await p.goto('http://127.0.0.1:'+port+'/')
assert.equal(r.status(),200)
console.log(port,r.headers()['x-content-type-options'],await p.locator('.loader').evaluate(el=>getComputedStyle(el).animationDuration))
await p.goto('http://127.0.0.1:'+port+'/shop')
console.log((await p.innerText('body')).slice(0,140))
}
assert.deepEqual(errors,[]);console.log('PASS')
}finally{await b.close();server.close()}
})
