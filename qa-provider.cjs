// Isolated transport contract test. No provider connection or outgoing mail.
if(!/schema=qa_erp_\d+$/.test(process.env.DATABASE_URL))throw Error("QA only")
const dns=require("node:dns/promises"),https=require("node:https"),{PassThrough}=require("node:stream"),fs=require("node:fs")
const lookup=dns.lookup,request=https.request
dns.lookup=(host,...args)=>host==="provider.invalid"?Promise.resolve({address:"203.0.113.1",family:4}):lookup(host,...args)
https.request=function(url,opts,callback){
 if(url.hostname!=="provider.invalid")return request.call(this,url,opts,callback)
 const req=new PassThrough(),res=new PassThrough()
 req.end=payload=>{
 const ok=opts.headers.Authorization==="Bearer contract-test-token"
 res.statusCode=ok?200:401
 callback(res)
 if(url.pathname==="/mail"){
 const msg=JSON.parse(payload)
 if(!msg.to.endsWith("@example.test")||!msg.subject||!msg.text||!opts.headers["Idempotency-Key"])throw Error("Bad test payload")
 res.end("{}")
 }else res.end(fs.existsSync("private/test-rows.json")?fs.readFileSync("private/test-rows.json"):"[]")
 }
 return req
}
