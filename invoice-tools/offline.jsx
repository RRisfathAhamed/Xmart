import {createRoot} from 'react-dom/client'
import {A5Invoice} from './a5'
import bwip from 'bwip-js/browser'
import qr from 'qrcode'
const root=createRoot(document.getElementById("bill"))
const button=document.querySelector("button")
button.onclick=()=>window.print()
async function draw(order){
 button.disabled=true
 const warranty="https://www.xmart.lk/warranty?id="+encodeURIComponent(order.id)
 const bar=bwip.toCanvas(document.createElement("canvas"),{bcid:"code128",text:order.id,scale:5,height:11}).toDataURL()
 const print={bar,qr:await qr.toDataURL(warranty,{width:512,margin:4}),warranty}
 const logo=<img alt="XMART" src={document.getElementById("logo").src} className="xLight"/>
 document.title=order.id+" • XMART"
 root.render(<A5Invoice order={order} date={order.date} logo={logo} print={print} onReady={ready=>{button.disabled=!ready}}/>)
}
window.renderInvoice=draw
draw(window.invoiceData).catch(e=>{document.getElementById("bill").textContent=e.message})
