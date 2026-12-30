import {calculateTax,districtRate} from "./app/commerce.ts"
import assert from "node:assert/strict"
const rules=[{name:"A",rate:10,active:true},{name:"B",rate:20,active:true,inclusive:true},{name:"C",rate:17,active:false}]
function item(id,unit,qty=1,discount=0){return {id,unit,qty,discount,taxClass:id}}
const lines=[item("A",1200,10,2000),item("B",120),item("C",30),item("D",200)]
assert.deepEqual(calculateTax(lines,rules,10000,0,new Set(["A"])),{tax:99000,includedTax:2000})
assert.deepEqual(lines.map(x=>x.netAmount),[9900,120,30,200])
assert.deepEqual(calculateTax([item("A",1)],[],0,0,new Set()),{tax:0,includedTax:0})
for(let n=1;n<=500;n++){
 const pieces=Array.from({length:n},(_,i)=>item(i%2?"A":"B",1.01))
 const coupon=Math.floor(n/2),points=n+3
 calculateTax(pieces,rules,coupon,points,new Set(["A","B"]))
 assert.equal(pieces.reduce((a,x)=>a+Math.round(x.netAmount*100),0),101*n-coupon-points)
}
const zones=[{service:"Delivery",district:"Kandy",rate:0,active:true},{service:"Delivery",district:"Galle",rate:11,active:false}]
assert.equal(districtRate(zones,"Kandy","Delivery",300),0)
assert.equal(districtRate(zones,"Galle","Delivery",300),300)
assert.equal(districtRate(zones,"Kandy","PickMe",300),300)
console.log("PASS mixed taxes, volume discounts, coupon eligibility, 500 allocation cases, zone fallbacks and free delivery")
