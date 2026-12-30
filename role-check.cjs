const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'],executablePath:'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'})
try{
const ctx=await b.newContext(),url=process.argv[2]||require('url').pathToFileURL(require('path').resolve('role-preview/.sites-checkout/dist/index.html')).href,errors=[]
async function role(r,width=1280){
const p=await ctx.newPage();await p.emulateMedia({reducedMotion:"reduce"});p.setDefaultTimeout(3500);p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
await p.setViewportSize({width,height:825});await p.goto(url+'#'+r,{timeout:20000});await p.keyboard.press('Shift');await p.click('#view .cta');await p.waitForTimeout(220)
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+r)
console.log(r,'ok');return p}
const click=async(p,t)=>{await p.bringToFront();await p.getByRole('button',{name:t,exact:true}).first().click();await p.waitForTimeout(120)}
let r=await role('retail',390),w=await role('wholesale'),s=await role('salesman',360),a=await role('admin')
assert.notEqual(await r.innerText('.card span'),await w.innerText('.card span'))
await click(r,'Add to cart');await click(r,'Cart');await click(r,'Checkout →');await r.selectOption('[aria-label=Delivery]','Domex');await r.selectOption('[aria-label=Payment]','Bank transfer');await click(r,'Review order →');await click(r,'Place demo order');await click(r,'Attach sample bank slip')
await s.bringToFront();await s.click('.order');for(const t of ['Verify transfer & confirm','Start picking','Pack order','Dispatch parcel','Confirm','Mark delivered'])await click(s,t)
await r.bringToFront();await r.click('.order');await click(r,'Request return');await r.fill('#entry','Sample defect');await click(r,'Confirm')
await s.click('.order');await click(s,'Receive & inspect');await a.click('.order');await click(a,'Approve refund & restock');await click(a,'Confirm')
console.log('refund ok')
await click(r,'Wholesale');await click(r,'Submit application');await click(a,'Customers');await click(a,'Approve wholesale')
await r.waitForSelector('text=Approved · 15% trade discount')
await click(s,'New bill');await s.selectOption('[aria-label=Customer]','wholesale');await click(s,'Add');await click(s,'Complete sale')
await click(w,'Orders');await w.waitForSelector('text=INV0000002 · POS')
console.log('POS and approval ok')
await w.click('a[href="#shop"]');await click(w,'Add to cart');await click(w,'Cart');await click(w,'Checkout →');await w.selectOption('[aria-label=Delivery]','Domex');await click(w,'Review order →');await click(w,'Place demo order');await click(w,'Cancel order');await click(w,'Confirm');await w.waitForSelector('#view .notice:has-text("Cancelled")')
console.log('wholesale COD and cancellation ok')
await click(a,'Inventory');await click(a,'Edit');await a.fill('[name=qty]','0');await click(a,'Save product')
await w.bringToFront();await w.click('a[href="#shop"]');await w.waitForSelector('text=Out of stock')
assert.deepEqual(errors,[]);console.log('PASS')
}finally{await b.close()}
})()
