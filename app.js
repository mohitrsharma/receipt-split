
const $=id=>document.getElementById(id), money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
const fields={label:'Unique order label',date:'Order date',count:'Receipt items',gross:'Items $',discount:'Savings $',tax:'Tax $',extra:'Other ± $',paid:'Final total $'};
const blank=()=>({payer:"",auto:false,label:'',date:'',count:'',gross:'',discount:'0.00',tax:'0.00',extra:'0.00',paid:'',basis:'net',address:false,verified:false,items:[]});
let orders=[blank()],idx=0,dirty=false;
const cur=()=>orders[idx],owners=['','','','Shared'];
function cents(v){return /^-?\d{1,7}(\.\d{1,2})?$/.test(v.trim())?Math.round(Number(v)*100):NaN}
function settle(n){return n===0?'Settled up':(n>0?`${B} owes ${A} `:`${A} owes ${B} `)+money(Math.abs(n))}
function calc(o){
 const [g,d,t,e,p]=['gross','discount','tax','extra','paid'].map(k=>cents(o[k]));
 let sum=0,weight=0,q=0,valid=true,assigned=true;
 for(let r of o.items){let a=cents(r.price);sum+=a||0;q+=Number(r.qty);valid&&=!!r.name.trim()&&a>=0&&Number(r.qty)>0&&Number.isFinite(+r.qty);assigned&&=owners.indexOf(r.owner)>0;weight+=a*({[A]:2,Shared:1}[r.owner]||0)}
 let gap=g-(o.basis==='net'?d:0)-sum,reason='';
 if(o.kind!=='expense'&&!o.address)reason='Confirm your delivery address above.';
 else if(![`${A}`,`${B}`].includes(o.payer))reason='Select the payer above. No single card was identified.';
 else if(!o.date)reason='Check the order date in receipt details.';
 else if(!o.label.trim()||orders.some(x=>x!==o&&x.label.trim().toLowerCase()===o.label.trim().toLowerCase()))reason='Use a unique order label.';
 else if(!(g>=d&&d>=0&&p>=0&&g-d+t+e===p))reason='Check the receipt amounts. Items minus savings plus tax and other charges must match the final total.';
 else if(!valid)reason='Check each product, quantity and line total.';
 else if(gap!==0||!sum)reason='Check missing or duplicate rows and the savings setting.';
 else if(o.count&&q!==Number(o.count))reason='Quantity differs from the invoice. Check all delivery sections.';
 else if(!assigned)reason='Assign each row to a person or Shared.';
 else if(!o.verified)reason='Review and confirm with Save split.';
 let mt=Math.round(t/2),st=t-mt;
 let m=sum?Math.round((p-t)*weight/(2*sum))+mt:0;
 return {t,mt,st,ready:!reason||reason.startsWith("Review and confirm"),p,m,f:p-m,net:o.payer===`${A}`?p-m:-m,sum,gap,q,reason}
}
// A preview uses assigned line prices and tax. Never force a receipt discrepancy into either share.
function previewSplit(o,c){
 let a=0,b=0,shared=0,open=0,missing=0,unassigned=0;
 for(const r of o.items){
  const n=cents(r.price);
  if(!r.owner)unassigned++;
  if(!(n>=0)){missing++;continue}
  if(r.owner===A)a+=n;
  else if(r.owner===B)b+=n;
  else if(r.owner==='Shared')shared+=n;
  else open+=n
 }
 const tax=Number.isFinite(c.t)?c.t:0;
 const ma=Math.ceil(shared/2),mb=shared-ma;
 const m=c.ready?c.m:a+ma+Math.round(tax/2);
 const f=c.ready?c.f:b+mb+tax-Math.round(tax/2);
 return {a,b,shared,open,missing,unassigned,m,f,ma,mb}
}
const hasOrder=o=>!!(o.items.length||o.label.trim()||o.date||o.paid||o.gross||o.count);
function drawLive(c){
 const o=cur(),v=previewSplit(o,c);
 $('livePanel').hidden=!o.items.length;
 $('liveTotals').textContent=(c.ready?'Split':'Preview')+' · '+A+' '+money(v.m)+'  /  '+B+' '+money(v.f);
 $('liveDetails').textContent='Personal items: '+A+' '+money(v.a)+' · '+B+' '+money(v.b)+'  |  Shared items '+money(v.shared)+'  |  Tax '+(isFinite(c.t)?money(c.t):'missing')+(v.unassigned?'  |  Unassigned '+money(v.open):'')+(v.missing?'  |  Missing prices: '+v.missing:'');
 const notes=[];
 if(!c.ready)notes.push('Assigned prices + shared tax only. Excludes order adjustments.');
 if(isFinite(c.gap)&&c.gap)notes.push('Items are '+money(Math.abs(c.gap))+(c.gap>0?' below ':' above ')+'the expected item total. Check prices and savings.');
 const entered=c.sum+c.t+cents(o.extra)-(o.basis==='gross'?cents(o.discount):0);
 const diff=entered-c.p;
 if(isFinite(diff)&&diff)notes.push('Lines with tax and adjustments total '+money(entered)+', '+money(Math.abs(diff))+(diff>0?' above ':' below ')+money(c.p)+' charged. Check the Walmart receipt.');
 $('detailIssue').textContent=notes.join(' ');
 $('detailIssue').hidden=!notes.length;
 $('fixReceipt').hidden=!(o.items.length&&!c.ready);
}
function ledger(a){
 const body=$('historyRows');body.replaceChildren();
 const amount=n=>Number.isFinite(n)?money(n):'—';
 const included=a.filter((_,i)=>hasOrder(orders[i]));
 const valid=included.filter(x=>Number.isFinite(x.p)),sum=valid.reduce((n,x)=>n+x.p,0);
 $('all').textContent='All orders · '+amount(sum)+(valid.length<included.length?' (missing totals excluded)':'');
 function row(values){let tr=body.insertRow();for(let v of values)tr.insertCell().textContent=v;return tr}
 orders.map((o,i)=>({o,i})).sort((a,b)=>b.o.date.localeCompare(a.o.date)).forEach(({o,i})=>{
 if(!hasOrder(o))return;
 let x=a[i],v=previewSplit(o,x),tr=row(['',o.payer||'—',amount(x.p),o.items.length?amount(v.m):'—',o.items.length?amount(v.f):'—',!x.reason?'Reviewed':x.ready?'Draft':'Preview']);
 if(idx===i)tr.className='active';
 let b=document.createElement('button');b.textContent=(o.label.startsWith(o.date)?'':o.date+' · ')+(o.label||'New order');b.onclick=()=>{idx=i;render();$('orderinfo').scrollIntoView({block:'center'})};tr.cells[0].append(b)
 });
 const ready=a.filter(x=>x.ready),total=k=>ready.length?amount(ready.reduce((n,x)=>n+x[k],0)):'—';
 const live=a.map((x,i)=>hasOrder(orders[i])?previewSplit(orders[i],x):null).filter(Boolean);
 const liveSum=k=>amount(live.reduce((n,v)=>n+v[k],0));
 row(['Live shares','','',liveSum('m'),liveSum('f'),'Includes previews']);
 row(['Balanced orders','',total('p'),total('m'),total('f'),ready.length+' of '+included.length])
}
function summary(){estimate();
 editExpense.hidden=cur().kind!=='expense'||cur().items.length!==1||cur().items[0].qty!=='1'||cents(cur().discount)!==0||cents(cur().extra)!==0;
 let a=orders.map(calc),c=a[idx],done=a.filter(x=>!x.reason),count=done.length;
 for(let [id,key] of [['total','p'],['mine','m'],['friend','f']])$(id).textContent=count?money(done.reduce((s,x)=>s+x[key],0)):'—';
 let mp=done.reduce((a,c)=>a+c.m+c.net,0),sp=done.reduce((a,c)=>a+c.f-c.net,0);
 $('net').textContent=count||payments.length?settle(outstanding(done)):'Review an order to see who owes whom';
 $('paidby').textContent=count?`${A} paid `+money(mp)+`   •   ${B} paid `+money(sp):'';
 $('progress').textContent=cur().items.filter(r=>r.owner).length+' of '+cur().items.length+' rows assigned';
 $('orderinfo').textContent=(cur().date||'No date yet')+'   ·   '+(isFinite(c.p)?money(c.p):'—');
 $('method').textContent=cur().auto?'Payer detected from card ending. Change if needed.':cur().payer?'Payer selected manually.':'Check the payment method. Select one payer only for a single-payer order.';
 const n=orders.filter(hasOrder).length;drawLive(c);
 $('pending').textContent=n-count;$('caption').textContent=count+' of '+n+' orders included. Pending orders are excluded from the settlement.';
 $('status').className='note'+(c.reason?'':' ok');
 $('status').textContent=cur().items.length+' rows · Qty '+Number(c.q.toFixed(3))+' · Receipt count '+(cur().count||'—')+(cur().count&&+cur().count!==c.q?' (quantity differs, verify before confirming)':'')+' · Lines '+(isFinite(c.sum)?money(c.sum):'—')+' · Remaining '+(isFinite(c.gap)?money(c.gap):'—')+'. '+(c.reason||'Balanced and reviewed.');
 $('result').textContent=c.ready?(c.reason?'Preview':'Reviewed')+' · Total '+money(c.p)+` · ${A} `+money(c.m)+` · ${B} `+money(c.f)+' · '+settle(c.net):'';
 $('taxAmount').textContent=Number.isFinite(c.t)?money(c.t):'—';
 $('taxLine').textContent=Number.isFinite(c.t)?`Shared · ${A} `+money(c.mt)+` · ${B} `+money(c.st):'Check tax';
 for(let id of ['bulkM','bulkS','share'])$(id).disabled=!cur().items.some(r=>!r.owner);
 ledger(a);drawPayments();persist();
 $('export').disabled=!payments.length&&!orders.some(o=>o.items.length);
}
function change(reset=true){dirty=true;if(reset)cur().verified=$('verified').checked=false;summary()}
function inp(v,fn,title){let el=document.createElement('input');el.value=v;el.setAttribute('aria-label',title);el.oninput=()=>{fn(el.value);change()};return el}
for(let [k,title] of Object.entries(fields)){let l=document.createElement('label');l.textContent=title;let el=inp('',v=>{cur()[k]=v;if(k==='label')$('nav').selectedOptions[0].text=v||'New order'},title);el.id=k;if(k==='date')el.type='date';l.append(el);$('fields').append(l)}
function table(){
 $('rows').replaceChildren();cur().items.forEach((r,i)=>{let tr=$('rows').insertRow();if(!r.price)tr.style.background='#fff3d9';
 for(let k of ['name','qty','price'])tr.insertCell().append(inp(r[k],v=>{r[k]=v;if(k==="price"){r.inferred=false;tr.style.background=v?"":"#fff3d9"}},k+' '+(i+1)));
 let box=document.createElement('div');box.className='pick';tr.insertCell().append(box);
 for(let person of owners.slice(1)){let btn=document.createElement('button');btn.textContent=person;btn.setAttribute('aria-pressed',String(r.owner===person));
 btn.onclick=()=>{if(r.owner===person)return;r.owner=person;for(let x of box.children)x.setAttribute('aria-pressed',String(x===btn));change()};box.append(btn)}
 let b=document.createElement('button');b.textContent='×';b.title='Remove row '+(i+1);b.onclick=()=>{cur().items.splice(i,1);table();change()};tr.insertCell().append(b)
 });summary()
}
for(let [id,name] of [['bulkM',1],['bulkS',2],['share',3]])$(id).onclick=()=>{
 for(let r of cur().items)if(!r.owner)r.owner=owners[name];
 cur().verified=$('verified').checked=false;dirty=true;table()
};
$('payer').onchange=()=>{cur().payer=$('payer').value;cur().auto=false;change()};
function refreshNav(){
 $('nav').replaceChildren();orders.forEach((o,i)=>{if(i===idx||hasOrder(o))$('nav').add(new Option(o.label||'New order',i))});$('nav').value=String(idx)
}
function render(){
 $('payer').value=cur().payer||'';$('receipt').open=!cur().date;
 refreshNav();
 for(let k of [...Object.keys(fields),'basis'])$(k).value=cur()[k];
 for(let k of ['address','verified'])$(k).checked=cur()[k];
 const expense=cur().kind==='expense';
 $('address').closest('label').hidden=expense;
 $('source').textContent=expense?'Manual expense · '+cur().label:cur().pdfNote||'Import PDFs or paste an order in step 2.';
 $('paste').value=$('msg').textContent='';table()
}
$('address').onchange=()=>{cur().address=$('address').checked;change()};
$('verified').onchange=()=>{cur().verified=$('verified').checked;change(false)};
$('basis').onchange=()=>{cur().basis=$('basis').value;change()};
$('nav').onchange=()=>{idx=+$('nav').value;render()};
$('add').onclick=()=>{idx=orders.findIndex(o=>!hasOrder(o));if(idx===-1){orders.push(blank());idx=orders.length-1}render()};
$('remove').onclick=()=>{if(confirm('Delete this order for both people?')){orders.splice(idx,1);if(!orders.length)orders.push(blank());idx=0;dirty=true;render()}};
function allowed(){if(cur().kind==='expense'||cur().address)return true;alert('First confirm that the order is yours.');return false}
$('manual').onclick=()=>{if(allowed()){cur().items.push({name:'',qty:'1',price:'',owner:owners[0]});table();change();$('rows').lastChild.querySelector('input').focus()}};
function extract(text){
 let found=[],left=[],block=[];
 const qty=/\b(?:qty|quantity)\s*[:x]?\s*(\d+(?:\.\d+)?)/i;
 function flush(){if(!block.length)return;let s=block.join(' ');block=[];
 let prices=s.match(/\$\s*[\d,]+\.\d\d/g)||[],q=s.match(qty);
 let name=s.replace(qty,'').replace(/\$\s*[\d,]+\.\d\d/g,'').replace(/\s+/g,' ').trim();
 if(prices.length!==1||!/[a-z]/i.test(name)||/\b(subtotal|total|tax|tip|savings|fees?|refund|payment|cancelled|canceled|unavailable|shipping|address|delivery|visa|mastercard|each)\b|@|\/lb|\/oz|-\s*\$/i.test(s))left.push(s);
 else found.push({name,qty:q?q[1]:'1',price:prices[0].replace(/[$,\s]/g,''),owner:owners[0]})}
 for(let s of text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)){
 if(/^(add to cart|buy again|write a review|view details|start a return)$/i.test(s))continue;
 if(block.some(x=>x.includes('$'))&&!/^(qty|quantity)\b/i.test(s))flush();
 block.push(s)
 }flush();return {found,left}
}
function readPage(raw){
 // Preserve line boundaries while normalizing browser clipboard whitespace.
 const text=raw.replace(/[\uFEFF\u200b\u200e\u200f]/g,'').split(/[\r\n\u2028\u2029]+/)
  .map(line=>line.trim().replace(/\s+/g,' ').replace(/\$ +(?=\d)/g,'$')
   .replace(/^(?:qty\.?|quantity)\s*:?\s*(\d+(?:\.\d+)?)\s*(?=\$|$)/i,(_,q)=>'Qty '+q+'\n')
   .replace(/^(\$[\d,]+\.\d\d)\s+\$[\d,]+\.\d\d\s*(?:ea\.?|each)$/i,'$1')
   .replace(/^((?:sales )?tax(?:es)?|savings|(?:order |grand )?total|payment methods?)\s*:\s*/i,'$1 ')
   .replace(/^(\d+) items? unavailable\b/i,'$1 unavailable items')
   .replace(/^Order (?:number|no\.?)\s*:?\s*#?\s*/i,'Order# ')
   .trim()).filter(Boolean).join('\n');
 let ids=[...new Set([...text.matchAll(/^Order\s*#\s*([\d-]+)/gim)].map(m=>m[1]))];
 // Parse repeated copies independently so inconsistent versions cannot be combined.
 const pages=text.split(/(?=^[a-z]+ \d+, \d{4} order$)/im).filter(page=>/^[a-z]+ \d+, \d{4} order$/im.test(page));
 if(pages.length>1){
  if(ids.length!==1)throw Error('Paste one order at a time.');
  const copies=pages.map(readPage);
  if(!copies.every(order=>same(order,copies[0])))throw Error('Two different copies were detected. Paste only the latest receipt.');
  return copies[0]
 }
 let date=text.match(/^([a-z]+ \d+, \d{4}) order$/im), bill=text.match(/^(?:Items|Subtotal)\s*\((\d+)(?:\s+items?)?\)\s*:?\s*\$([\d,.]+)$/im);
 if(ids.length!==1||!date||!bill)throw Error('Paste one complete Walmart order with date, order number, delivered items and totals.');
 let o=blank(),dt=new Date(date[1]+' UTC');
 o.date=dt.toISOString().slice(0,10);o.label=o.date+' • '+ids[0].slice(-4);o.count=bill[1];o.gross=bill[2].replaceAll(',','');
 let footer=text.slice(bill.index).split(/^Charge history$/im)[0];
 function amount(pattern,label){
  const matches=[...footer.matchAll(pattern)].map(m=>m[1].replaceAll(',',''));
  if(matches.some(v=>!Number.isFinite(cents(v)))||new Set(matches.map(cents)).size>1)
   throw Error('Unclear '+label+'. Check the receipt and paste one final amount for this field.');
  return matches[0]||''
 }
 o.discount=amount(/^Savings\s*-?\s*\$([\d,.]+)$/gim,'savings')||'0.00';
 o.tax=amount(/^(?:sales )?tax(?:es)?\s*\$([\d,.]+)$/gim,'tax')||'0.00';
 o.paid=amount(/^(?:grand |order )?total\s*\$([\d,.]+)$/gim,'total');
 // A subtotal-only receipt may show savings already included in this price.
 if(/^Subtotal/i.test(bill[0]) && cents(o.gross)+cents(o.tax)===cents(o.paid) && cents(o.discount)>0)
  o.gross=((cents(o.gross)+cents(o.discount))/100).toFixed(2);
 let pay=text.slice(0,bill.index).split(/^Payment methods?\s*$/im);
 if(pay.length===2){
 const cards=[...pay[1].matchAll(/(?:\bending(?: in)?[ :•*x-]*|[•*x]{2,}[ -]*)(\d{4})\b/gi)];
 if(cards.length===1&&!/gift card|split payment|walmart cash|paypal|ebt/i.test(pay[1])){
 o.payer=cards[0][1]===suffix?`${A}`:`${B}`;o.auto=true
 }}
 if(!o.paid)throw Error('The final total is missing. Copy the whole order again.');
 let delivered=0, unavailable=0;
 for(let m of text.slice(0,bill.index).matchAll(/^(\d+) items? delivered\n([\s\S]*?)(?=^How can we help\?|^More from this order|^Tell others what you thought|^Delivery from store|^Payment method|^Address|^\d+ items? delivered|(?![\s\S]))/gim)){
  let start=o.items.length;
  delivered+=Number(m[1]);
  const excluded=m[2].match(/^(\d+)\s+unavailable items?\b/im);
  if(excluded)unavailable+=Number(excluded[1]);
  const products=excluded?m[2].slice(0,excluded.index):m[2];
  // Product names and charged amounts survive even when action buttons disappear.
  let names=[],qty='',weight='',prices=[],oldPrice=false;
  function flush(){
   if(qty||weight||prices.length||(names.length&&m[1]==='1')){
    if(names.length!==1||!/[a-z]/i.test(names[0])||/^(review|rate |add to |view |your |buy |already |item reviewed|\$)/i.test(names[0]))
     throw Error('Check the product name near delivered row '+(o.items.length+1)+'. Remove unrelated labels or expand the item before pasting again.');
    o.items.push({name:names[0]+(weight?' • '+weight:''),qty:qty||'1',price:prices.length===1?prices[0]:'',owner:''});
   }
   names=[];qty='';weight='';prices=[];oldPrice=false
  }
  for(const line of products.split('\n')){
   if(!line)continue;
   if(/^(?:add to cart|review item|item reviewed|already reviewed|write a review|buy again|rate this item|review this item)$/i.test(line)){flush();continue}
   if(/^(?:Want to see what was substituted|View$|\d+ (?:substituted|shopped|weight adjusted)|Substitution$|Your preference$|Multipack Quantity|Requested weight|(?:Actual Color|Color|Flavor|Size|Style|Count|Pattern):|[\d.]+¢\s*\/|\$[\d.]+\s*\/|\$[\d,.]+ (?:ea\.?$|each$|from savings)|\d+$)/i.test(line))continue;
   const q=line.match(/^Qty (\d+(?:\.\d+)?)$/i);
   if(q){if(qty)throw Error('Two quantities found for one product. Check the item list.');qty=q[1];continue}
   if(/^Final weight/i.test(line)){weight=line;continue}
   if(/^Was\s*\$/i.test(line)){oldPrice=true;continue}
   const price=line.match(/^\$([\d,]+\.\d\d)$/);
   if(price){if(!oldPrice)prices.push(price[1].replaceAll(',',''));continue}
   if(prices.length||qty||weight)flush();
   names.push(line)
  }
  flush();
  if(o.items.length===start)throw Error('Expand all delivery sections and copy the page again. No products were recognized in one section.');
 }
 if(unavailable && delivered+unavailable===Number(o.count))o.count=String(delivered);
 if(delivered!==Number(o.count))throw Error('Delivery sections show '+delivered+' units but the receipt expects '+o.count+'. Expand every shipment and check unavailable items.');
 if(!o.items.length)throw Error('No delivered items found. Expand the item lists before copying.');
 return o
}
function estimate(){
 let o=cur(),missing=o.items.filter(r=>!r.price),gap=cents(o.gross)-(o.basis==='net'?cents(o.discount):0)-o.items.reduce((s,r)=>s+cents(r.price||'0'),0);
 let ok=missing.length===1&&gap>0&&o.items.reduce((s,r)=>s+Number(r.qty),0)===Number(o.count);
 $('hint').hidden=!missing.length;
 $('guess').hidden=!ok;
 $('missing').textContent=ok?'Missing price for '+missing[0].name+'. The remaining '+money(gap)+' is inferred from the subtotal. Verify before using it.':missing.length+' missing prices. Check the highlighted rows.';
 if(ok)$('guess').textContent='Confirm '+money(gap)+' for this item';
 return ok?{row:missing[0],price:(gap/100).toFixed(2)}:null
}
$('guess').onclick=()=>{let g=estimate();if(g){g.row.price=g.price;g.row.inferred=true;table();change()}};
function previewOrder(o){
 const dialog=document.createElement('dialog');
 dialog.id='importPreview';
 dialog.style.cssText='width:min(640px,94vw);max-height:90vh;overflow:auto;border:0;border-radius:16px;color:#183a35;padding:22px';
 const el=(tag,txt,parent=dialog)=>{let node=document.createElement(tag);node.textContent=txt;parent.append(node);return node};
 const c=calc(o),warnings=[];
 el('h2','Review before sharing');
 el('b',o.label+' · '+(o.payer?'Paid by '+o.payer:'Check payer'));
 el('p',o.items.length+' products · '+c.q+' units · '+money(c.p)+' charged');
 if(!o.payer)warnings.push('Select the payer after import.');
 if(c.q!==Number(o.count))warnings.push('Expected '+o.count+' delivered units. Check the quantities.');
 if(c.gap)warnings.push('Product amounts differ from the subtotal by '+money(Math.abs(c.gap))+'. Check for missing or repeated items.');
 if(cents(o.gross)-cents(o.discount)+c.t!==c.p)warnings.push('The subtotal and tax do not match the charge. Check discounts, fees, tips or refunds.');
 const missing=o.items.filter(r=>!r.price);
 if(missing.length)warnings.push('Verify line prices for '+missing.map(r=>r.name).join(', ')+'.');
 const note=el('div',warnings.length?warnings.join(' '):'Product quantities and totals match. Check names and prices before sharing.');
 note.className='note'+(warnings.length?'':' ok');
 const items=el('div','');items.style.cssText='max-height:36vh;overflow:auto;border-block:1px solid #c8d5cf';
 for(const r of o.items){
  const row=el('div','',items);row.style.cssText='display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid #edf1ef';
  el('span',r.qty+' × '+r.name,row);el('b',r.price?money(cents(r.price)):'Check price',row).style.whiteSpace='nowrap';
  if(!r.price)row.style.background='#fff3d9'
 }
 el('p','Subtotal '+money(cents(o.gross)-cents(o.discount))+' · Shared tax '+money(c.t)+' · Total '+money(c.p)).style.marginTop='12px';
 const label=el('label',' I checked the delivery address and want to share this order.');
 const check=document.createElement('input');check.type='checkbox';check.id='previewCheck';label.prepend(check);
 const bar=el('div','');bar.className='bar';bar.style.marginTop='16px';
 const cancel=el('button','Cancel',bar),save=el('button',warnings.length?'Import draft for review':'Import order',bar);
 save.id='previewSave';save.className='primary';save.disabled=true;check.onchange=()=>save.disabled=!check.checked;
 cancel.onclick=()=>dialog.close();
 save.onclick=()=>{
  if(!check.checked||!active)return;
  if(conflict){dialog.close();$('msg').textContent='Resolve the sync conflict before importing.';return}
  if(orders.some(x=>x.label===o.label)){dialog.close();$('msg').textContent='This order was already imported.';return}
  o.address=true;
  const empty=orders.findIndex(x=>same(x,blank()));
  if(empty!==-1){idx=empty;orders[idx]=o}else{orders.push(o);idx=orders.length-1}
  dialog.close();dirty=true;render();$('msg').textContent='Imported '+o.label+'. '+warnings.join(' ');
 };
 dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
}
$('parse').textContent='Preview import';
$('parse').onclick=()=>{
 let raw=$('paste').value;
 if(/Order\s*(?:#|number|no\.)|Payment method|items? delivered|Purchase history|Skip to Main Content/im.test(raw)){
 $('paste').value='';
 try{
 let o=readPage(raw);
 if(orders.some(x=>x.label===o.label))throw Error('This date and order ending are already loaded. Select that order above.');
 previewOrder(o);
 }catch(e){$('msg').textContent=e.message}return
 }
 if(!allowed())return;let {found,left}=extract(raw);
 if(found.length&&!confirm('Add these lines to the current shared order?\n'+found.map(r=>r.qty+' × '+r.name+' $'+r.price).join('\n')))return;cur().items.push(...found);$('paste').value=left.join('\n');$('msg').textContent=found.length+' rows added. '+left.length+' unmatched blocks remain. Review all prices.';table();change()
};
$('clear').onclick=()=>{$('paste').value=$('msg').textContent=''};
function download(name,data,type){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
$('save').onclick=()=>{download('ReceiptSplit.json',JSON.stringify([...orders,...payments]),'application/json')};
$('load').onclick=()=>$('file').click();
$('file').onchange=async ev=>{let f=ev.target.files[0];if(!f)return;try{let list=JSON.parse(await f.text());for(let o of list){for(let r of o.items){if(r.owner==='Friend')r.owner=`${B}`;if(r.owner==='Unassigned')r.owner=''}
 if(![`${A}`,`${B}`].includes(o.payer)){o.payer='';o.verified=false}o.auto=!!o.auto}if(!Array.isArray(list)||!list.length||!list.every(o=>Object.keys(fields).every(k=>typeof o[k]==='string')&&['gross','net'].includes(o.basis)&&typeof o.address==='boolean'&&typeof o.verified==='boolean'&&Array.isArray(o.items)&&o.items.every(r=>owners.includes(r.owner)&&['name','price','qty'].every(k=>typeof r[k]==='string'))))throw Error();
const log=list.filter(paymentRow);
if(!validLog(log))throw Error();
if(!same(log.slice(0,payments.length),payments)){
 alert('This backup omits or changes existing settlement history. Restore cancelled to keep the payment record intact.');ev.target.value='';return
}
if(confirm('Replace ALL shared orders for both people with this backup? Existing settlement history will be retained.')){payments=log;orders=list.filter(o=>!paymentRow(o));if(!orders.length)orders=[blank()];idx=0;dirty=false;render()}}catch{alert('Choose a valid Receipt Split Pro JSON backup.')}ev.target.value=''};
$('export').onclick=()=>{
 let data=[['Order','Date','Row type','Item','Qty','Line USD','Owner','Final USD',`${A} USD`,`${B} USD`,'Status','Savings USD','Tax USD','Other USD','Prices','Paid by','Settlement',`${B} owes ${A} USD (negative reverses)`,`${A} tax USD`,`${B} tax USD`]];
 const usd=n=>isFinite(n)?(n/100).toFixed(2):'';
 for(let o of orders){if(!hasOrder(o))continue;let c=calc(o);for(let r of o.items)data.push([o.label,o.date,r.inferred?'Item (confirmed estimate)':'Item',r.name,r.qty,usd(cents(r.price)),r.owner,'','','',c.reason?'Pending':'Reviewed']);
 data.push([o.label,o.date,'Tax','Sales tax','',usd(c.t),'Shared','','','',c.reason?'Pending':'Reviewed','','','','','','','',''+usd(c.mt),usd(c.st)]);
 data.push([o.label,o.date,'Order total','','','','',usd(c.p),c.reason?'':usd(c.m),c.reason?'':usd(c.f),c.reason||'Reviewed',usd(cents(o.discount)),usd(cents(o.tax)),usd(cents(o.extra)),o.basis,o.payer,c.reason?'':settle(c.net),c.reason?'':usd(c.net)])}
 let reviewed=orders.map(calc).filter(c=>!c.reason);
 let combined=orders.map(calc).filter(c=>Number.isFinite(c.p));data.push(['All orders','','Receipt totals','','','','',usd(combined.reduce((n,c)=>n+c.p,0))]);
 for(const r of payments)data.push([r.id,r.at,r.undo?'Reversal':'Payment',r.undo||'','','','','','','','Recorded','','','','',r.from,captionFor(r),usd(-r.amount)]);
 if(reviewed.length||payments.length){let net=outstanding(reviewed);data.push(['Reviewed orders','','Net balance','','','','',...['p','m','f'].map(k=>usd(reviewed.reduce((n,c)=>n+c[k],0))),'','','','','','',settle(net),usd(net)])}
 let quote=x=>'"'+String(x).replace(/^(?!-\d+(?:\.\d+)?$)([\s]*[=+@-])/,"'$1").replace(/"/g,'""')+'"';
 download('ReceiptSplit.csv','\ufeff'+data.map(r=>r.map(quote).join(',')).join('\r\n'),'text/csv;charset=utf-8')
};
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=''}};

let db,A,B,suffix,revision,baseline,active=false,syncing=false,conflict=false,timer;
const fieldsToRead='revision,receipts,first_name,second_name,card_suffix';
const space=()=>db.from('receipt_space');
const copy=x=>JSON.stringify(x);
function stable(o){return Array.isArray(o)?o.map(stable):o&&typeof o==='object'?Object.fromEntries(Object.keys(o).sort().map(k=>[k,stable(o[k])])):o}
const same=(a,b)=>copy(stable(a))===copy(stable(b));
const content=()=>[...(orders.length===1&&same(cur(),blank())?[]:orders),...payments];
// Keep the save state visible alongside the assignment controls.
const saveBar=document.createElement('div');
saveBar.style.cssText='position:sticky;bottom:0;z-index:2;background:#fff;border-top:1px solid #ceddd7;padding:12px 0;display:flex;align-items:center;gap:12px;flex-wrap:wrap';
const splitButton=document.createElement('button'),splitNote=document.createElement('span');
splitButton.id='saveSplit';splitButton.className='primary';
splitNote.id='splitNote';splitNote.setAttribute('role','status');splitNote.style.cssText='flex:1;min-width:150px;font-size:14px';
const panel=document.createElement('div');panel.id='livePanel';panel.style.cssText='width:100%;background:#e6f5ef;padding:8px 12px;border-radius:10px;font-variant-numeric:tabular-nums';
 const totals=document.createElement('div');totals.id='liveTotals';totals.style.cssText='font-weight:750;font-size:17px';totals.setAttribute('aria-live','polite');
 const details=document.createElement('div');details.id='liveDetails';details.style.fontSize='13px';
 panel.append(totals,details);
 const issue=document.createElement('div');issue.id='detailIssue';issue.className='note';
 const fix=document.createElement('button');fix.id='fixReceipt';fix.textContent='Check receipt amounts';
 fix.onclick=()=>{$('receipt').open=true;$('receipt').scrollIntoView({block:'center'})};
 $('status').after(issue,fix);
 saveBar.append(panel,splitButton,splitNote);
 const legend=$('ledger').parentElement.nextElementSibling;
 if(legend?.tagName==='SMALL')legend.textContent='Previews use assigned prices and shared tax only. Drafts include adjustments. Only reviewed orders count toward settlement. Click a date to edit.';
 const style=document.createElement('style');style.textContent='@media(max-height:520px){#liveDetails{display:none}}#rows input{scroll-margin-bottom:210px}';document.head.append(style);
$('status').style.position='static';
fix.after(saveBar);
$('verified').closest('label').hidden=true;
let manual=false,failed=false,flight=null,writingNow=false;
function saveState(){
 paymentControls();
 const c=calc(cur());
 splitButton.textContent=manual?'Saving…':c.ready?'Save split':'Save draft';
 splitButton.disabled=manual||conflict||!cur().items.length;
 let danger=conflict||failed;
 let note=conflict?'Sync paused. Download your draft before reloading.':
  failed?'Save not confirmed. Check your connection, retry or download a backup.':
  manual?'Checking your selections in the shared database…':
  dirty?'Saving changes… Keep this page open.':
  !cur().items.length?'Import or add items to begin.':
  !c.reason?'Split saved • Included in both people’s totals.':
  c.ready?'Draft saved. Click Save split to confirm these amounts and update totals.':
  'Draft saved • '+c.reason;
 splitNote.textContent=note;splitNote.style.color=danger?'#a82a18':'#145444';
 $('saved').textContent=note;
}
function persist(){
 if(!active)return;
 dirty=writingNow||copy(content())!==baseline;
 saveState();
 if(dirty&&!conflict&&!manual&&!syncing){clearTimeout(timer);timer=setTimeout(sync,450)}
}
splitButton.onclick=async()=>{
 if(manual||conflict||!active||!cur().items.length)return;
 const chosen=cur(),finalize=calc(chosen).ready;
 manual=true;failed=false;clearTimeout(timer);
 chosen.verified=$('verified').checked=finalize;
 const expected=structuredClone(chosen);
 summary();
 try{
  if(flight)await flight;
  for(let i=0;i<3&&active&&!conflict;i++){
   if(!same(cur(),expected))break;
   if(!await sync(true))break;
   if(!dirty)break;
  }
 }finally{
  manual=false;
  persist()
 }
};
function show(remote){
 let label=cur().label;
 payments=remote.filter(paymentRow);
 if(!validLog(payments))throw Error('Invalid settlement history');
 const purchases=remote.filter(o=>!paymentRow(o));
 orders=purchases.length?purchases:[blank()];idx=Math.max(0,orders.findIndex(x=>x.label===label));
 let paste=$('paste').value;render();$('paste').value=paste;
}
function pause(){
 conflict=true;dirty=true;$('saved').textContent='Sync paused.';$('banner').hidden=false;
 $('warning').textContent='Another edit arrived. Save your draft before reloading. Reapply your changes to the latest version.';
}
// Only merge disjoint item assignments on unchanged receipts.
function combine(before,local,remote){
 if(!same(before.filter(paymentRow),local.filter(paymentRow))||!same(before.filter(paymentRow),remote.filter(paymentRow)))return null;
 if(before.length!==local.length||before.length!==remote.length)return null;
 let next=structuredClone(remote);
 for(let i=0;i<before.length;i++){
 let x=before[i],y=local[i],z=remote[i];
 if(same(x,y)||same(y,z))continue;
 if(same(x,z)){next[i]=y;continue}
 let strip=o=>({...o,verified:false,items:o.items.map(r=>({...r,owner:''}))});
 if(!same(strip(x),strip(y))||!same(strip(x),strip(z)))return null;
 for(let k=0;k<x.items.length;k++){
 let a=x.items[k].owner,b=y.items[k].owner,c=z.items[k].owner;
 if(a!==b&&a!==c&&b!==c)return null;
 if(b!==a)next[i].items[k].owner=b
 }
 next[i].verified=false
 }
 return next
}
function sync(force=false){
 if(!active||conflict||(manual&&force!==true))return;
 if(flight)return flight;
 syncing=true;
 flight=syncOnce(force===true).finally(()=>{
  syncing=false;writingNow=false;flight=null;
  if(active&&!failed)persist();
 });
 return flight
}
async function syncOnce(force){
 try{
 const outgoing=copy(content()),writing=outgoing!==baseline;
 if(!force&&!writing&&(document.hidden||document.activeElement?.matches('input:not([type=checkbox]),textarea')))return;
 let data;
 if(writing){
  writingNow=true;dirty=true;
  const res=await space().update({receipts:JSON.parse(outgoing),revision:revision+1})
    .eq('id',1).eq('revision',revision).select('revision,receipts').maybeSingle();
  if(res.error)throw res.error;
  data=res.data;
  if(data){
   if(data.revision!==revision+1||!same(data.receipts,JSON.parse(outgoing)))throw Error('Save did not match');
   revision=data.revision;baseline=outgoing;failed=false;
   return true
  }
 }else if(!force){
  const res=await space().select('revision').eq('id',1).maybeSingle();
  if(res.error||!res.data)throw Error('Cannot verify revision');
  if(res.data.revision===revision){failed=false;return true}
 }
 const check=await space().select('revision,receipts').eq('id',1).single();
 if(check.error||!check.data)throw Error('Read failed');
 data=check.data;
 failed=false;
 if(same(content(),data.receipts)){revision=data.revision;baseline=copy(content());return true}
 const existing=JSON.parse(baseline).filter(paymentRow),incoming=data.receipts.filter(paymentRow);
 if(!validLog(incoming)||!same(existing,incoming.slice(0,existing.length))){pause();return false}
 const next=copy(content())===baseline?data.receipts:combine(JSON.parse(baseline),content(),data.receipts);
 if(!next){pause();return false}
 revision=data.revision;baseline=copy(data.receipts);show(next);
 return true
 }catch(e){
  failed=true;dirty=writingNow||copy(content())!==baseline;saveState();return false
 }
}
$('recover').onclick=()=>$('save').click();
$('fresh').onclick=()=>{if(confirm('Discard your local draft and load the shared version?')){dirty=false;location.reload()}};
$('logout').onclick=async()=>{if(dirty&&!confirm('Leave with unsaved changes?'))return;active=false;dirty=false;$('app').hidden=true;try{await db.auth.signOut({scope:'local'})}finally{location.reload()}};
if(/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(projectUrl)&&publishableKey.startsWith('sb_publishable_')){
 db=supabase.createClient(projectUrl,publishableKey,{auth:{persistSession:false,detectSessionInUrl:false}});
 $('auth').hidden=false;$('login').disabled=false;$('notice').textContent='Sign in to see your orders.'
}
$('auth').onsubmit=async e=>{
 e.preventDefault();$('login').disabled=true;$('notice').textContent='Signing in…';
 try{
 let login=await db.auth.signInWithPassword({email:$('email').value.trim(),password:$('pass').value});if(login.error)throw login.error;
 let {data,error}=await space().select(fieldsToRead).eq('id',1).single();if(error||!data)throw error;
 A=data.first_name;B=data.second_name;suffix=data.card_suffix;owners.splice(1,2,A,B);
 let walker=document.createTreeWalker($('app'),NodeFilter.SHOW_TEXT);while(walker.nextNode())walker.currentNode.data=walker.currentNode.data.replace(/PERSON_A|PERSON_B/g,k=>k==='PERSON_A'?A:B);
 revision=data.revision;baseline=copy(data.receipts);active=true;show(data.receipts);
 $('gate').hidden=true;$('app').hidden=false;setInterval(sync,5000)
 }catch{$('notice').textContent='Sign-in or workspace access failed. Check your account and setup.';$('login').disabled=false}
 finally{$('pass').value=''}
};
// Local, text-based Walmart invoice reader. Return only order fields, never PDF bytes.
function parseInvoice(points){
 const moneyField=n=>(n/100).toFixed(2);
 const all=points.map(p=>p[2]).join('\n');
 const ids=[...new Set([...all.matchAll(/Order\s*#\s*([0-9-]+)/gi)].map(x=>x[1]))];
 const date=all.match(/^([a-z]+ \d+, \d{4}) order$/im);
 const sub=points.find(([x,y,s])=>/^subtotal\b/i.test(s));
 if(!date||ids.length!==1||!sub)throw Error('Expected one Walmart invoice with selectable text.');
 const o=blank();
 o.date=new Date(date[1]+' UTC').toISOString().slice(0,10);
 o.label=o.date+' • '+ids[0].slice(-4);o.basis='gross';
 const prices=points.filter(([x,y,s])=>x>=810&&/^-?\$[\d,]+\.\d\d$/.test(s)).sort((p,q)=>p[1]-q[1]);
 function cash(p){return cents(p[2].replace(/[$,]/g,''))}
 function field(re,optional=false){
  const labels=points.filter(([x,y,t])=>y>=sub[1]&&x<500&&re.test(t));
  if(!labels.length&&optional)return 0;
  const matches=prices.filter(p=>labels.some(l=>Math.abs(p[1]-l[1])<4));
  if(matches.length!==1)throw Error('Missing or unclear invoice totals. Try pasting the order page.');
  return cash(matches[0])
 }
 let gross=field(/^subtotal\b/i),discount=Math.abs(field(/^savings$/i,true)),tax=field(/^(?:sales )?tax(?:es)?$/i,true),paid=field(/^total$/i),refund=Math.abs(field(/^refund$/i,true)),tip=field(/^driver tip$/i,true);
 const anchors=prices.filter(p=>p[1]<sub[1]);
 if(!anchors.length)throw Error('Summary only. Paste the expanded product list instead.');
 const groups=anchors.map(()=>[]);
 for(const pt of points){
  const [x,y]=pt;if(y>=sub[1]||x>=810)continue;
  let i=0;for(let k=1;k<anchors.length;k++)if(Math.abs(y-anchors[k][1])<Math.abs(y-anchors[i][1]))i=k;
  if(Math.abs(y-anchors[i][1])<=10)groups[i].push(pt)
 }
 let excluded=0,returns=[],lines=0,notes=[];
 for(const [i,g] of groups.entries()){
  const text=g.map(p=>p[2]).join(' '),qty=text.match(/\bQty\s*([0-9]+)\b/i)?.[1]||'1';
  if(/\b(unavailable|cancelled|canceled)\b/i.test(text)){excluded+=Number(qty);continue}
  const name=g.filter(([x])=>x<550).sort((a,b)=>a[1]-b[1]).map(p=>p[2]).join(' ').trim();
  if(!name||!(/\bQty\s*\d+/i.test(text)||/weight adjusted/i.test(text)))throw Error('An item is unclear. Use the expanded order page.');
  const amount=cash(anchors[i]);lines+=amount;
  const item={name,qty,price:moneyField(amount),owner:''};
  if(/\breturn(?:ed)?\b/i.test(g.filter(p=>p[0]>=550).map(p=>p[2]).join(' ')))returns.push(item);
  else o.items.push(item)
 }
 if(excluded)notes.push(excluded+' unavailable or canceled units excluded.');
 if(lines!==gross&&lines!==gross-discount)throw Error('Item prices do not match the invoice subtotal. Check the original.');
 if(lines!==gross)o.basis='net';
 if(refund||returns.length){
  const returned=returns.reduce((a,r)=>a+cents(r.price),0);
  if(!returned||!refund||refund!==returned+tax||discount)throw Error('Refund needs manual allocation. Use the order page.');
  notes.push('Refund '+money(refund)+' removed including '+money(tax)+' tax: '+returns.map(r=>r.name).join(', ')+'.');
  gross-=returned;tax=0
 }
 if(tip)notes.push('Check separately billed tip '+money(tip)+'.');
 if(paid!==gross-discount+tax||!o.items.length)throw Error('Unrecognized charges. Check this order manually.');
 Object.assign(o,{count:String(o.items.reduce((n,r)=>n+Number(r.qty),0)),gross:moneyField(gross),discount:moneyField(discount),tax:moneyField(tax),paid:moneyField(paid),pdfNote:notes.join(' ')});
 const cards=[...all.matchAll(/ending in\s*(\d{4})\b/gi)];
 if(cards.length===1){o.payer=cards[0][1]===suffix?A:B;o.auto=true}
 return o
}
async function loadInvoice(file){
 if(file.size>15000000)throw Error('File exceeds 15 MB.');
 const lib=await import('./pdf.mjs');
 lib.GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.mjs',document.baseURI).href;
 const task=lib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,disableFontFace:true,stopAtErrors:true});
 try{
  const doc=await task.promise;
  if(doc.numPages>10)throw Error('Select one invoice per PDF.');
  const points=[];let offset=0;
  for(let i=1;i<=doc.numPages;i++){
   const page=await doc.getPage(i),v=page.getViewport({scale:1});
   const {items}=await page.getTextContent();
   for(const t of items)if(t.str?.trim())points.push([Math.round(1000*t.transform[4]/v.width),offset+Math.round(v.height-t.transform[5]),t.str.trim()]);
   offset+=Math.ceil(v.height)
  }
  return parseInvoice(points)
 }finally{await task.destroy()}
}
function preparedOrder(r){
 const o=blank();
 for(const key of Object.keys(fields)){
  if(typeof r[key]!=='string'||r[key].length>60)throw Error('Invalid receipt field.');
  o[key]=r[key]
 }
 if(!/^\d{4}-\d{2}-\d{2}$/.test(o.date)||!o.label.startsWith(o.date+' • ')||!/^\d{4}$/.test(o.label.split(' • ')[1]))throw Error('Invalid order date or ID.');
 o.basis=r.basis==='gross'?'gross':'net';
 o.payer=[A,B].includes(r.payer)?r.payer:'';
 o.pdfNote=String(r.pdfNote||'').slice(0,500);
 o.items=r.items.map(({name,qty,price})=>({name:String(name).slice(0,500),qty:String(qty),price:String(price),owner:''}));
 return o
}
function batchReview(list,errors){
 const dialog=document.createElement('dialog');dialog.id='batchReview';
 dialog.style.cssText='width:min(740px,95vw);max-height:90vh;overflow:auto;border:0;border-radius:16px;color:#183a35;padding:20px';
 const el=(tag,txt,where=dialog)=>{const n=document.createElement(tag);n.textContent=txt;where.append(n);return n};
 el('h2','Review receipt batch');
 el('p','Only checked orders will be shared. Choose payers here or later. Savings are split proportionally and net tax equally.');
 const summary=el('b',''),checks=[];
 const scroller=el('div','');scroller.style.cssText='max-height:48vh;overflow:auto;margin:12px 0';
 if(errors.length){const box=el('details','',scroller);box.open=true;el('summary',errors.length+' skipped or needing attention',box);for(const text of errors)el('p',text,box)}
 for(const o of list){
  const wrap=el('div','',scroller);wrap.style.cssText='border-top:1px solid #d4e2dd;padding:10px 2px';
  const bar=el('div','',wrap);bar.className='bar';
  const label=el('label',' '+o.label+' · '+money(cents(o.paid)),bar),check=document.createElement('input');
  check.type='checkbox';check.checked=true;label.prepend(check);checks.push({o,check});
  const pay=el('select','',bar);pay.setAttribute('aria-label','Paid by for '+o.label);
  pay.add(new Option('Choose payer',''));for(const who of [A,B])pay.add(new Option(who,who));pay.value=o.payer;
  pay.onchange=()=>{o.payer=pay.value;o.auto=false;refresh()};
  if(o.pdfNote)el('small',o.pdfNote,wrap);
  const d=el('details','',wrap);el('summary',o.items.length+' products · '+o.count+' units · Savings '+money(cents(o.discount))+' · Tax '+money(cents(o.tax)),d);
  for(const r of o.items)el('div',r.qty+' × '+r.name+' — '+money(cents(r.price)),d);
  check.onchange=refresh
 }
 const ack=el('label',' I checked the delivery address of every selected invoice and want to share these orders.');
 const agree=document.createElement('input');agree.type='checkbox';agree.id='batchConfirm';ack.prepend(agree);
 const bar=el('div','');bar.className='bar';bar.style.marginTop='12px';
 const cancel=el('button','Cancel',bar),add=el('button','Add selected orders',bar);add.id='batchAdd';add.className='primary';
 function selected(){return checks.filter(c=>c.check.checked).map(c=>c.o)}
 function refresh(){
  let group=selected();summary.textContent=group.length+' selected · '+money(group.reduce((a,o)=>a+cents(o.paid),0))+' · '+group.filter(o=>!o.payer).length+' need a payer';
  add.disabled=!agree.checked||!group.length
 }
 agree.onchange=refresh;refresh();
 cancel.onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();
 add.onclick=()=>{
  if(!active||conflict||!agree.checked){dialog.close();return}
  const fresh=selected().filter(o=>!orders.some(x=>x.label===o.label));
  dialog.close();
  if(!fresh.length){$('batchMessage').textContent='All selected orders are already saved.';return}
  for(const o of fresh){o.address=true;const slot=orders.findIndex(x=>same(x,blank()));if(slot<0)orders.push(o);else orders[slot]=o}
  idx=orders.indexOf(fresh[0]);dirty=true;render();
  $('batchMessage').textContent='Added '+fresh.length+' new drafts. Check the save status above. Select an order in history to assign items.';
 };
 document.body.append(dialog);dialog.showModal()
}
const batchBox=document.createElement('div');batchBox.className='note ok';
batchBox.innerHTML='<b>Import Walmart invoices</b><p>Choose multiple itemized PDFs or a prepared order batch (.json). Files are read on this device. Existing orders are skipped. Check the address on each PDF before sharing.</p><button id="choosePDF" class="primary">Upload PDFs or batch</button><input type="file" id="pdfFiles" multiple accept=".pdf,.json" hidden><p id="batchMessage" role="status"></p>';
$('paste').closest('section').querySelector('h2').after(batchBox);
$('choosePDF').onclick=()=>$('pdfFiles').click();
$('pdfFiles').onchange=async e=>{
 const files=Array.from(e.target.files);e.target.value='';if(!files.length)return;
 const ready=new Map(),errors=[],ambiguous=new Set(),msg=$('batchMessage');
 $('choosePDF').disabled=true;
 function accept(o){
  if(orders.some(x=>x.label===o.label)){errors.push(o.label+' already saved. Left unchanged.');return}
  const c=calc({...o,address:true,payer:A,verified:true,items:o.items.map(r=>({...r,owner:'Shared'}))});
  if(c.reason)throw Error(c.reason);
  if(ambiguous.has(o.label))return;
  if(ready.has(o.label)){
   const prev=ready.get(o.label);
   const key=r=>({...r,payer:'',pdfNote:'',auto:false});
   if(!same(key(prev),key(o))||(o.payer&&prev.payer&&o.payer!==prev.payer)){
    ambiguous.add(o.label);ready.delete(o.label);errors.push(o.label+' conflicting versions skipped. Choose one invoice.');return
   }
   if(!prev.payer&&o.payer)ready.set(o.label,o);
   errors.push(o.label+' duplicate skipped.');return
  }
  ready.set(o.label,o)
 }
 try{
  for(const [i,f] of files.entries()){
   msg.textContent='Reading file '+(i+1)+' of '+files.length+'…';
   try{
    if(/\.json$/i.test(f.name)){
     const data=JSON.parse(await f.text());
     if(data.format!=='receipt-batch-v1'||!Array.isArray(data.receipts))throw Error('Choose a prepared batch. Open backup replaces all orders.');
     for(const r of data.receipts)accept(preparedOrder(r))
    }else accept(await loadInvoice(f))
   }catch(err){errors.push(f.name+' — '+err.message)}
  }
  msg.textContent=ready.size+' new orders found. '+errors.length+' skipped or needing review.';
  if(active)batchReview([...ready.values()].sort((a,b)=>a.date.localeCompare(b.date)),errors)
 }finally{$('choosePDF').disabled=false}
};

// One statement charge uses the same ledger, review and backup format as an order.
const addExpense=document.createElement('button'),editExpense=document.createElement('button');
addExpense.id='addExpense';addExpense.textContent='+ Add expense';addExpense.className='primary';
editExpense.id='editExpense';editExpense.textContent='Edit expense';editExpense.hidden=true;
$('add').before(addExpense);$('source').after(editExpense);
addExpense.onclick=()=>expenseDialog();
editExpense.onclick=()=>expenseDialog(structuredClone(cur()));
function expenseDialog(old){
 const d=document.createElement('dialog');
 d.style.cssText='width:min(460px,94vw);max-height:90dvh;overflow:auto;padding:22px;border:0;border-radius:18px;color:#183a35';
 d.setAttribute('aria-labelledby','expenseHeading');
 d.innerHTML=`<h2 id="expenseHeading">Add expense</h2>
 <p>Enter one purchase from your statement. Leave out card numbers and account details.</p>
 <label>Merchant or description<input id="exName" maxlength="100" placeholder="Coffee, rent, train tickets…" required></label>
 <label>Date<input id="exDate" type="date" required></label>
 <div class="bar"><label>Final amount ($)<input id="exTotal" inputmode="decimal" placeholder="0.00" required></label>
 <label>Included tax ($, optional)<input id="exTax" inputmode="decimal" placeholder="0.00"></label></div>
 <div class="bar"><label>Paid by<select id="exPayer" required></select></label>
 <label>Goes to<select id="exOwner"></select></label></div>
 <p>Shared splits the purchase equally. Any tax you enter is already in the amount and always split equally.</p>
 <p id="exPreview" role="status" style="font-weight:bold"></p>
 <p>Saving includes this expense in your shared balance immediately.</p>
 <div class="bar"><button id="exCancel">Cancel</button><button class="primary" id="exSave">Save expense</button></div>`;
 document.body.append(d);
 d.onclose=()=>d.remove();
 d.querySelectorAll('input,select').forEach(n=>n.style.cssText='display:block;width:100%;margin:4px 0 12px');
 d.querySelectorAll('.bar label').forEach(n=>n.style.cssText='flex:1 1 140px;min-width:0');
 const now=new Date();
 $('exDate').value=old?.date||new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
 $('exPayer').add(new Option('Choose payer',''));
 for(const name of [A,B])$('exPayer').add(new Option(name,name));
 for(const name of ['Shared',A,B])$('exOwner').add(new Option(name,name));
 if(old){
  $('expenseHeading').textContent='Edit expense';
  $('exName').value=old.items[0].name;$('exTotal').value=old.paid;$('exTax').value=old.tax;
  $('exPayer').value=old.payer;$('exOwner').value=old.items[0].owner||'Shared';
 }
 function draft(){
  const name=$('exName').value.trim(),date=$('exDate').value,payer=$('exPayer').value,owner=$('exOwner').value;
  const parse=v=>cents(v.trim().replace(/^\$\s*/,'').replace(/^(\d{1,3}(?:,\d{3})+)(\.\d{1,2})?$/,s=>s.replaceAll(',','')).replace(/^\./,'0.'));
  const p=parse($('exTotal').value),t=parse($('exTax').value.trim()||'0');
  const note=$('exPreview'),save=$('exSave');
  save.disabled=true;
  if(!(p>0)){note.textContent='Enter a positive charge with up to two decimal places.';return}
  if(!(t>=0&&t<p)){note.textContent='Included tax must be zero or more and below the final amount.';return}
  if(!date||!name||!payer){note.textContent='Enter the description, date and payer.';return}
  const base=date+' • '+name,gross=((p-t)/100).toFixed(2);
  let label=base,i=2;
  while(orders.some(x=>x!== (old?cur():null)&&x.label.trim().toLowerCase()===label.toLowerCase()))label=base+' ('+(i++)+')';
  const o={...blank(),kind:'expense',label,date,payer,verified:true,count:'1',gross,tax:(t/100).toFixed(2),paid:(p/100).toFixed(2),items:[{name,qty:'1',price:gross,owner}]};
  const c=calc(o);
  note.textContent=A+' '+money(c.m)+' · '+B+' '+money(c.f)+' — '+settle(c.net);
  save.disabled=false;return o
 }
 $('exCancel').onclick=()=>d.close();
 $('exSave').onclick=()=>{
  const o=draft();if(!o)return;
  if(!active||manual||conflict||old&&!same(old,cur())){alert('Check the latest order and sync status before trying again.');return}
  if(orders.some(x=>(!old||x!==cur())&&x.date===o.date&&cents(x.paid)===cents(o.paid)&&x.payer===o.payer)&&!confirm('Same date, payer and amount already saved. Is this a separate expense?'))return;
  if(!old){idx=orders.findIndex(x=>same(x,blank()));if(idx<0)idx=orders.length}
  const paste=$('paste').value;
  orders[idx]=o;dirty=true;d.close();render();$('paste').value=paste;splitButton.onclick();
 };
 d.oninput=draft;draft();d.showModal()
}

// Payments are signed integer cents, separate from purchases. Positive means B paid A.
let payments=[];
const paymentRow=o=>o.kind==='settlement-v1';
const paidNet=()=>payments.reduce((n,r)=>n+r.amount,0);
function outstanding(reviewed){return reviewed.reduce((n,c)=>n+c.net,0)-paidNet()}
function captionFor(r){
 return r.undo?'Reversal of '+r.from+' → '+r.to+' · '+money(Math.abs(r.amount)):
  r.from+' paid '+r.to+' '+money(Math.abs(r.amount))
}
function validLog(log){
 const seen=new Map(),reversed=new Set();
 for(const r of log){
  if(!r.id||seen.has(r.id)||!Number.isFinite(Date.parse(r.at))||!Number.isSafeInteger(r.amount)||!r.amount||
    typeof r.from!=='string'||typeof r.to!=='string'||!Array.isArray(r.snapshot)||
    !r.snapshot.every(x=>typeof x.label==='string'&&['p','m','f'].every(k=>Number.isSafeInteger(x[k]))))return false;
  if(r.undo){
   const orig=seen.get(r.undo);
   if(!orig||orig.undo||orig.amount!==-r.amount||reversed.has(r.undo))return false;
   reversed.add(r.undo)
  }
  seen.set(r.id,r)
 }
 return true
}
const historyBox=document.createElement('section');
historyBox.innerHTML=`<div class="bar"><h2>Settlement history</h2><button id="settleNow" class="primary">Mark as settled</button></div>
<p id="paymentInfo" role="status"></p><div id="paymentList"></div>`;
$('net').closest('section').after(historyBox);
function paymentControls(){
 const net=outstanding(orders.map(calc).filter(c=>!c.reason));
 const blocked=!active||manual||dirty||conflict||failed;
 $('settleNow').disabled=blocked||!net;
 $('settleNow').textContent=net?'Mark as settled · '+money(Math.abs(net)):'Mark as settled';
 for(const b of $('paymentList').querySelectorAll('button'))b.disabled=blocked;
 $('paymentInfo').textContent=(blocked?'Waiting for shared save confirmation. ':
 payments.length?payments.length+' entries saved. ':'No payments recorded. ')+
 'Record a payment only after money changes hands. The balance above accounts for payments. Spending totals stay cumulative.';
}
function drawPayments(){
 const list=$('paymentList');list.replaceChildren();
 const reversed=new Set(payments.map(r=>r.undo));
 function put(parent,tag,text){const n=document.createElement(tag);n.textContent=text;parent.append(n);return n}
 for(const r of [...payments].reverse()){
  const d=put(list,'details','');d.style.cssText='padding:12px 0;border-top:1px solid #dbe3df;overflow-wrap:anywhere';
  const h=put(d,'summary',captionFor(r)+(reversed.has(r.id)?' (reversed)':'')+' · '+new Date(r.at).toLocaleString());
  h.style.cursor='pointer';
  if(r.undo){put(d,'p','Corrects the entry recorded '+new Date(payments.find(x=>x.id===r.undo).at).toLocaleString());continue}
  put(d,'p',r.snapshot.length+' reviewed orders at payment time · '+money(r.snapshot.reduce((n,x)=>n+x.p,0))+' cumulative spending. Earlier payments are deducted from the balance.');
  for(const x of r.snapshot)put(d,'div',x.label+' · '+x.payer+' paid '+money(x.p)+' · '+A+' '+money(x.m)+' · '+B+' '+money(x.f));
  if(!reversed.has(r.id))put(d,'button','Reverse mistaken entry').onclick=()=>recordPayment(r)
 }
 paymentControls()
}
$('settleNow').onclick=()=>recordPayment();
async function recordPayment(original){
 if(manual||dirty||conflict||failed||!active)return;
 if(flight){await flight;if(manual||dirty||conflict||failed||!active)return}
 if(original&&(!payments.includes(original)||payments.some(r=>r.undo===original.id)))return;
 const reviewed=orders.map(o=>({o,c:calc(o)})).filter(x=>!x.c.reason);
 const amount=original?-original.amount:outstanding(reviewed.map(x=>x.c));
 if(!amount)return;
 const from=original?.from||(amount>0?B:A),to=original?.to||(amount>0?A:B);
 const question=original?'Reverse “'+captionFor(original)+'” recorded '+new Date(original.at).toLocaleString()+'? The original and correction will both remain in history.':
 'Confirm that '+from+' already paid '+to+' '+money(Math.abs(amount))+'? This records the full balance after prior payments. Pending orders stay open. No money is transferred.';
 if(!confirm(question))return;
 const snapshot=original?[]:reviewed.map(({o,c})=>({label:o.label,date:o.date,payer:o.payer,p:c.p,m:c.m,f:c.f}));
 const entry={...blank(),kind:'settlement-v1',id:crypto.randomUUID(),at:new Date().toISOString(),amount,from,to,snapshot,undo:original?.id||null};
 manual=true;clearTimeout(timer);
 // Commit before changing the displayed balance. A second session may have paid already.
 const busy=document.createElement('dialog');
 busy.textContent='Confirming payment history…';busy.oncancel=e=>e.preventDefault();
 document.body.append(busy);busy.showModal();saveState();
 let warning='';
 try{
  const outgoing=[...content(),entry];
  const res=await space().update({receipts:outgoing,revision:revision+1})
   .eq('id',1).eq('revision',revision).select('revision,receipts').maybeSingle();
  if(res.error||!res.data||res.data.revision!==revision+1||!same(res.data.receipts,outgoing))throw Error();
  payments.push(entry);revision=res.data.revision;baseline=copy(outgoing);failed=false;
 }catch{
  failed=true;
  warning='The shared balance changed or the save could not be confirmed. Check settlement history before trying again.';
 }finally{
  busy.remove();manual=false;summary()
 }
 if(warning){await sync();alert(warning)}
}
