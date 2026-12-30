const {chromium}=require("playwright"),assert=require("node:assert/strict");
(async()=>{
const b=await chromium.launch({executablePath:"C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe"})
try{
 const p=await b.newPage({viewport:{width:320,height:760}})
 const base="http://127.0.0.1:3017"
 await p.goto(base+"/");await p.waitForTimeout(600);await p.locator("header .themeSwitch").click()
 for(const path of ["/","/product/iphone","/login","/register","/wholesale/register","/shop","/cart","/support","/warranty","/admin/login","/pos"]){
 await p.goto(base+path)
 await p.waitForTimeout(320)
 assert.equal(await p.locator("html").getAttribute("data-theme"),"dark")
 assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),path)
 }
 assert.equal((await p.request.get(base+"/ledger?export=1")).status(),403)
 const fetchProducts=async q=>(await p.request.get(base+"/catalog?q="+q)).json()
 const correct=await fetchProducts("iphone"),misspell=await fetchProducts("iphxne")
 assert.ok(correct.total>0&&misspell.total>0)
 const screen=await fetchProducts("oled"),display=await fetchProducts("display")
 assert.ok(screen.total>0&&display.total===screen.total)
 console.log("Dark theme persisted at 320px across 11 public routes. Guest stock ledger denied. Typo and synonym searches passed.")
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
