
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
 if(!o.address)reason='Confirm your delivery address above.';
 else if(![`${A}`,`${B}`].includes(o.payer))reason='Select the payer above. No single card was identified.';
 else if(!o.date)reason='Check the order date in receipt details.';
 else if(!o.label.trim()||orders.some(x=>x!==o&&x.label.trim().toLowerCase()===o.label.trim().toLowerCase()))reason='Use a unique order label.';
 else if(!(g>=d&&d>=0&&p>=0&&g-d+t+e===p))reason='Check the receipt amounts. Items minus savings plus tax and other charges must match the final total.';
 else if(!valid)reason='Check each product, quantity and line total.';
 else if(gap!==0||!sum)reason='Check missing or duplicate rows and the savings setting.';
 else if(o.count&&q!==Number(o.count))reason='Quantity differs from the invoice. Check all delivery sections.';
 else if(!assigned)reason='Assign each row to a person or Shared.';
 else if(!o.verified)reason='Review and confirm the rows below.';
 let mt=Math.round(t/2),st=t-mt;
 let m=sum?Math.round((p-t)*weight/(2*sum))+mt:0;
 return {t,mt,st,ready:!reason||reason.startsWith("Review and confirm"),p,m,f:p-m,net:o.payer===`${A}`?p-m:-m,sum,gap,q,reason}
}
function ledger(a){
 const body=$('historyRows');body.replaceChildren();
 const amount=n=>Number.isFinite(n)?money(n):'—';
 const valid=a.filter(x=>Number.isFinite(x.p)),sum=valid.reduce((n,x)=>n+x.p,0);
 $('all').textContent='All orders · '+amount(sum)+(valid.length<a.length?' (missing totals excluded)':'');
 function row(values){let tr=body.insertRow();for(let v of values)tr.insertCell().textContent=v;return tr}
 orders.map((o,i)=>({o,i})).sort((a,b)=>b.o.date.localeCompare(a.o.date)).forEach(({o,i})=>{
 let x=a[i],tr=row(['',o.payer||'—',amount(x.p),x.ready?amount(x.m):'—',x.ready?amount(x.f):'—',!x.reason?'Reviewed':x.ready?'Draft':'Pending']);
 if(idx===i)tr.className='active';
 let b=document.createElement('button');b.textContent=(o.label.startsWith(o.date)?'':o.date+' · ')+(o.label||'New order');b.onclick=()=>{idx=i;render();$('orderinfo').scrollIntoView({block:'center'})};tr.cells[0].append(b)
 });
 const ready=a.filter(x=>x.ready),total=k=>ready.length?amount(ready.reduce((n,x)=>n+x[k],0)):'—';
 row(['Allocated orders','',total('p'),total('m'),total('f'),ready.length+' of '+a.length])
}
function summary(){estimate();
 let a=orders.map(calc),c=a[idx],done=a.filter(x=>!x.reason),count=done.length;
 for(let [id,key] of [['total','p'],['mine','m'],['friend','f']])$(id).textContent=count?money(done.reduce((s,x)=>s+x[key],0)):'—';
 let mp=done.reduce((a,c)=>a+c.m+c.net,0),sp=done.reduce((a,c)=>a+c.f-c.net,0);
 $('net').textContent=count?settle(done.reduce((a,c)=>a+c.net,0)):'Review an order to see who owes whom';
 $('paidby').textContent=count?`${A} paid `+money(mp)+`   •   ${B} paid `+money(sp):'';
 $('progress').textContent=cur().items.filter(r=>r.owner).length+' of '+cur().items.length+' rows assigned';
 $('orderinfo').textContent=(cur().date||'No date yet')+'   ·   '+(isFinite(c.p)?money(c.p):'—');
 $('method').textContent=cur().auto?'Payer detected from card ending. Change if needed.':cur().payer?'Payer selected manually.':'Check the payment method. Select one payer only for a single-payer order.';
 $('pending').textContent=a.length-count;$('caption').textContent=count+' of '+a.length+' orders included. Pending orders are excluded from the settlement.';
 $('status').className='note'+(c.reason?'':' ok');
 $('status').textContent=cur().items.length+' rows · Qty '+Number(c.q.toFixed(3))+' · Receipt count '+(cur().count||'—')+(cur().count&&+cur().count!==c.q?' (quantity differs, verify before confirming)':'')+' · Lines '+(isFinite(c.sum)?money(c.sum):'—')+' · Remaining '+(isFinite(c.gap)?money(c.gap):'—')+'. '+(c.reason||'Balanced and reviewed.');
 $('result').textContent=c.ready?(c.reason?'Preview':'Reviewed')+' · Total '+money(c.p)+` · ${A} `+money(c.m)+` · ${B} `+money(c.f)+' · '+settle(c.net):'';
 $('taxAmount').textContent=Number.isFinite(c.t)?money(c.t):'—';
 $('taxLine').textContent=Number.isFinite(c.t)?`Shared · ${A} `+money(c.mt)+` · ${B} `+money(c.st):'Check tax';
 for(let id of ['bulkM','bulkS','share'])$(id).disabled=!cur().items.some(r=>!r.owner);
 ledger(a);persist();
 $('export').disabled=!orders.some(o=>o.items.length);
}
function change(reset=true){dirty=true;if(reset)cur().verified=$('verified').checked=false;summary()}
function inp(v,fn,title){let el=document.createElement('input');el.value=v;el.setAttribute('aria-label',title);el.oninput=()=>{fn(el.value);change()};return el}
for(let [k,title] of Object.entries(fields)){let l=document.createElement('label');l.textContent=title;let el=inp('',v=>{cur()[k]=v;if(k==='label')$('nav').options[idx].text=v||'New order'},title);el.id=k;if(k==='date')el.type='date';l.append(el);$('fields').append(l)}
function table(){
 $('rows').replaceChildren();cur().items.forEach((r,i)=>{let tr=$('rows').insertRow();if(!r.price)tr.style.background='#fff3d9';
 for(let k of ['name','qty','price'])tr.insertCell().append(inp(r[k],v=>{r[k]=v;if(k==="price"){r.inferred=false;tr.style.background=v?"":"#fff3d9"}},k+' '+(i+1)));
 let box=document.createElement('div');box.className='pick';tr.insertCell().append(box);
 for(let person of owners.slice(1)){let btn=document.createElement('button');btn.textContent=person;btn.setAttribute('aria-pressed',String(r.owner===person));
 btn.onclick=()=>{r.owner=person;for(let x of box.children)x.setAttribute('aria-pressed',String(x===btn));change()};box.append(btn)}
 let b=document.createElement('button');b.textContent='×';b.title='Remove row '+(i+1);b.onclick=()=>{cur().items.splice(i,1);table();change()};tr.insertCell().append(b)
 });summary()
}
for(let [id,name] of [['bulkM',1],['bulkS',2],['share',3]])$(id).onclick=()=>{
 for(let r of cur().items)if(!r.owner)r.owner=owners[name];
 cur().verified=$('verified').checked=false;dirty=true;table()
};
$('payer').onchange=()=>{cur().payer=$('payer').value;cur().auto=false;change()};
function render(){
 $('payer').value=cur().payer||'';$('receipt').open=!cur().date;
 $('nav').replaceChildren();orders.forEach((o,i)=>$('nav').add(new Option(o.label||'New order',i)));$('nav').value=idx;
 for(let k of [...Object.keys(fields),'basis'])$(k).value=cur()[k];
 for(let k of ['address','verified'])$(k).checked=cur()[k];
 $('source').textContent='Import a full order in step 2, or restore your private backup.';
 $('paste').value=$('msg').textContent='';table()
}
$('address').onchange=()=>{cur().address=$('address').checked;change()};
$('verified').onchange=()=>{cur().verified=$('verified').checked;change(false)};
$('basis').onchange=()=>{cur().basis=$('basis').value;change()};
$('nav').onchange=()=>{idx=+$('nav').value;render()};
$('add').onclick=()=>{orders.push(blank());idx=orders.length-1;dirty=true;render()};
$('remove').onclick=()=>{if(confirm('Delete this order for both people?')){orders.splice(idx,1);if(!orders.length)orders.push(blank());idx=0;dirty=true;render()}};
function allowed(){if(cur().address)return true;alert('First confirm that the order is yours.');return false}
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
 const text=raw.replace(/[\uFEFF\u200b]/g,'').split(/\r?\n/).map(l=>l.trim()).filter(Boolean).join('\n');
 let ids=[...new Set([...text.matchAll(/^Order\s*#\s*([\d-]+)/gim)].map(m=>m[1]))];
 // Parse repeated copies independently so inconsistent versions cannot be combined.
 const pages=text.split(/(?=^[a-z]+ \d+, \d{4} order$)/im).filter(page=>/^[a-z]+ \d+, \d{4} order$/im.test(page));
 if(pages.length>1){
  if(ids.length!==1)throw Error('Paste one order at a time.');
  const copies=pages.map(readPage);
  if(!copies.every(order=>same(order,copies[0])))throw Error('Two different copies were detected. Paste only the latest receipt.');
  return copies[0]
 }
 let date=text.match(/^([a-z]+ \d+, \d{4}) order$/im), bill=text.match(/^(?:Items|Subtotal)\s*\((\d+)(?:\s+items?)?\)\s*\$([\d,.]+)/im);
 if(ids.length!==1||!date||!bill)throw Error('Paste one complete Walmart order with date, order number, delivered items and totals.');
 let o=blank(),dt=new Date(date[1]+' UTC');
 o.date=dt.toISOString().slice(0,10);o.label=o.date+' • '+ids[0].slice(-4);o.count=bill[1];o.gross=bill[2].replaceAll(',','');
 let footer=text.slice(bill.index).split(/^Charge history$/im)[0];
 let value=re=>footer.match(re)?.[1].replaceAll(',','');
 o.discount=value(/^Savings\n-?\$([\d,.]+)/im)||'0.00';o.tax=value(/^Tax(?:es)?\s*\$([\d,.]+)/im)||'0.00';o.paid=value(/^Total\n\$([\d,.]+)/im)||'';
 // A subtotal-only receipt may show savings already included in this price.
 if(/^Subtotal/i.test(bill[0]) && cents(o.gross)+cents(o.tax)===cents(o.paid) && cents(o.discount)>0)
  o.gross=((cents(o.gross)+cents(o.discount))/100).toFixed(2);
 let pay=text.slice(0,bill.index).split(/^Payment methods?\s*$/im);
 if(pay.length===2){
 const cards=[...pay[1].matchAll(/\bending\s+in\s*[:•*\s]*(\d{4})\b/gi)];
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
  for(let chunk of products.split(/^(?:Add to cart|Review item|Item reviewed|Buy again)$/im)){
   let lines=chunk.split('\n').map(x=>x.trim()).filter(x=>x&&!/^(?:Want to see what was substituted|View$|\d+ (?:substituted|shopped|weight adjusted)|Substitution$|Multipack Quantity|Requested weight|[\d.]+¢\/|\$[\d.]+\s*\/)/i.test(x));
   if(!lines.length)continue;
   let qty=lines.find(x=>/^Qty\s*:?\s*\d/i.test(x)),weight=lines.find(x=>/^Final weight/i.test(x));
   if(!qty&&!weight&&!(m[1]==='1'&&lines.length===1))continue;
   let name=lines[0];if(!/[a-z]/i.test(name)||/^(Qty |Final weight|Was |\$)/i.test(name))continue;
   let vals=lines.slice(0,lines.findIndex(x=>/^Was\s/i.test(x))<0?lines.length:lines.findIndex(x=>/^Was\s/i.test(x))).filter(x=>/^\$[\d,]+\.\d\d$/.test(x));
   o.items.push({name:name+(weight?' • '+weight:''),qty:qty?.match(/[\d.]+/)[0]||'1',price:vals.length===1?vals[0].replace(/[$,]/g,''):'',owner:''})
  }
  if(o.items.length===start)throw Error('Expand all delivery sections and copy the page again. No products were recognized in one section.');
 }
 if(unavailable && delivered+unavailable===Number(o.count))o.count=String(delivered);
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
$('parse').onclick=()=>{
 let raw=$('paste').value;
 if(/Order\s*#|Payment method|items? delivered|Purchase history|Skip to Main Content/im.test(raw)){
 $('paste').value='';
 try{
 let o=readPage(raw);
 if(orders.some(x=>x.label===o.label))throw Error('This date and order ending are already loaded. Select that order above.');
 if(!confirm('Share with both members? Import '+o.label+' with '+o.items.length+' product rows ('+o.count+' expected units), total $'+o.paid+'? Payer: '+(o.payer||'check manually')+'. Confirm that you checked the delivery address on Walmart and it is yours.'))return;
 o.address=true;
 if(!cur().items.length&&!cur().label&&!cur().paid)orders[idx]=o;else{orders.push(o);idx=orders.length-1}
 dirty=true;render();$('msg').textContent='Imported '+o.label+'. Check quantities, prices, fees and taxes before confirming.';
 }catch(e){$('msg').textContent=e.message}return
 }
 if(!allowed())return;let {found,left}=extract(raw);cur().items.push(...found);$('paste').value=left.join('\n');$('msg').textContent=found.length+' rows added. '+left.length+' unmatched blocks remain. Review all prices.';table();change()
};
$('clear').onclick=()=>{$('paste').value=$('msg').textContent=''};
function download(name,data,type){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
$('save').onclick=()=>{download('ReceiptSplit.json',JSON.stringify(orders),'application/json');dirty=false};
$('load').onclick=()=>$('file').click();
$('file').onchange=async ev=>{let f=ev.target.files[0];if(!f)return;try{let list=JSON.parse(await f.text());for(let o of list){for(let r of o.items){if(r.owner==='Friend')r.owner=`${B}`;if(r.owner==='Unassigned')r.owner=''}
 if(![`${A}`,`${B}`].includes(o.payer)){o.payer='';o.verified=false}o.auto=!!o.auto}if(!Array.isArray(list)||!list.length||!list.every(o=>Object.keys(fields).every(k=>typeof o[k]==='string')&&['gross','net'].includes(o.basis)&&typeof o.address==='boolean'&&typeof o.verified==='boolean'&&Array.isArray(o.items)&&o.items.every(r=>owners.includes(r.owner)&&['name','price','qty'].every(k=>typeof r[k]==='string'))))throw Error();
if(confirm('Replace ALL shared orders for both people with this backup?')){orders=list;idx=0;dirty=false;render()}}catch{alert('Choose a valid Receipt Split Pro JSON backup.')}ev.target.value=''};
$('export').onclick=()=>{
 let data=[['Order','Date','Row type','Item','Qty','Line USD','Owner','Final USD',`${A} USD`,`${B} USD`,'Status','Savings USD','Tax USD','Other USD','Prices','Paid by','Settlement',`${B} owes ${A} USD (negative reverses)`,`${A} tax USD`,`${B} tax USD`]];
 const usd=n=>isFinite(n)?(n/100).toFixed(2):'';
 for(let o of orders){let c=calc(o);for(let r of o.items)data.push([o.label,o.date,r.inferred?'Item (confirmed estimate)':'Item',r.name,r.qty,usd(cents(r.price)),r.owner,'','','',c.reason?'Pending':'Reviewed']);
 data.push([o.label,o.date,'Tax','Sales tax','',usd(c.t),'Shared','','','',c.reason?'Pending':'Reviewed','','','','','','','',''+usd(c.mt),usd(c.st)]);
 data.push([o.label,o.date,'Order total','','','','',usd(c.p),c.reason?'':usd(c.m),c.reason?'':usd(c.f),c.reason||'Reviewed',usd(cents(o.discount)),usd(cents(o.tax)),usd(cents(o.extra)),o.basis,o.payer,c.reason?'':settle(c.net),c.reason?'':usd(c.net)])}
 let reviewed=orders.map(calc).filter(c=>!c.reason);
 let combined=orders.map(calc).filter(c=>Number.isFinite(c.p));data.push(['All orders','','Receipt totals','','','','',usd(combined.reduce((n,c)=>n+c.p,0))]);
 if(reviewed.length){let net=reviewed.reduce((a,c)=>a+c.net,0);data.push(['Reviewed orders','','Net balance','','','','',...['p','m','f'].map(k=>usd(reviewed.reduce((n,c)=>n+c[k],0))),'','','','','','',settle(net),usd(net)])}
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
const content=()=>orders.length===1&&same(cur(),blank())?[]:orders;
function persist(){
 if(!active)return;
 dirty=copy(content())!==baseline;
 $('saved').textContent=conflict?'Sync paused.':dirty?'Saving edits…':'Saved to shared workspace.';
 if(dirty&&!conflict){clearTimeout(timer);timer=setTimeout(sync,450)}
}
function show(remote){
 let label=cur().label;
 orders=remote.length?remote:[blank()];idx=Math.max(0,orders.findIndex(x=>x.label===label));
 let paste=$('paste').value;render();$('paste').value=paste;
}
function pause(){
 conflict=true;dirty=true;$('saved').textContent='Sync paused.';$('banner').hidden=false;
 $('warning').textContent='Another edit arrived. Save your draft before reloading. Reapply your changes to the latest version.';
}
// Only merge disjoint item assignments on unchanged receipts.
function combine(before,local,remote){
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
async function sync(){
 if(syncing||!active||conflict)return;
 syncing=true;
 try{
 let outgoing=copy(content()),writing=outgoing!==baseline;
 if(!writing&&(document.hidden||document.activeElement?.matches('input:not([type=checkbox]),textarea')))return;
 let q=writing?space().update({receipts:JSON.parse(outgoing),revision:revision+1}).eq('id',1).eq('revision',revision).select('revision'):space().select('revision').eq('id',1);
 const res=await q.maybeSingle();if(res.error)throw res.error;
 if(writing&&res.data){revision=res.data.revision;baseline=outgoing;persist();return}
 if(!writing&&res.data?.revision===revision){persist();return}
 const {data,error}=await space().select('revision,receipts').eq('id',1).single();
 if(error||!data)throw error;
 let next=copy(content())===baseline?data.receipts:combine(JSON.parse(baseline),content(),data.receipts);
 if(!next){pause();return}
 revision=data.revision;baseline=copy(data.receipts);show(next)
 }catch{$('saved').textContent='Sync unavailable. Retrying. Save a backup before closing.'}
 finally{syncing=false}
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
