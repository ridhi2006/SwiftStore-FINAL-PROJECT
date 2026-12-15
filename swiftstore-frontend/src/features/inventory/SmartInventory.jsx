import React, { useCallback, useEffect, useRef, useState } from 'react';
import { invoices } from '../../services/invoice-service.js';
import './inventory.css';

const value = v => v ?? '';
const numberOrNull = v => v === '' ? null : Number(v);
const fmt = n => new Intl.NumberFormat('en-IN').format(n || 0);
function reviewRow(item) {
  return { ...item, quantity:value(item.quantity), unitsPerPack:value(item.unitsPerPack), purchasePrice:value(item.purchasePrice), productId:item.suggestedProductId || '', action:item.suggestedProductId?'match':'draft', remember:false };
}
export function SmartInventory({shopId,products:initialProducts}) {
  const [liveProducts,setLiveProducts]=useState(null);
  const products=liveProducts ?? initialProducts ?? [];
  const [syncError,setSyncError]=useState(''), [lastSync,setLastSync]=useState(null);
  const requestVersion=useRef(0);
  const [invoice,setInvoice]=useState(null), [meta,setMeta]=useState({}), [rows,setRows]=useState([]), [received,setReceived]=useState(false);
  const [history,setHistory]=useState([]),[drafts,setDrafts]=useState([]),[movements,setMovements]=useState([]),[storage,setStorage]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
  const [tab,setTab]=useState('scan'), [preview,setPreview]=useState('');
  const fileRef=useRef(null), cameraRef=useRef(null), busyRef=useRef(false);
  const refresh=useCallback(async()=>{
    const version=++requestVersion.current;
    try {
      const [h,i]=await Promise.all([invoices.history(shopId),invoices.inventory(shopId)]);
      if(version!==requestVersion.current)return;
      if(!Array.isArray(h)||!Array.isArray(i.products)||!Array.isArray(i.drafts)||!Array.isArray(i.movements))throw new Error('Unexpected inventory API response. Check the backend URL.');
      setLiveProducts(i.products);setHistory(h.filter(i=>!i.sample));setDrafts(i.drafts);setMovements(i.movements);setStorage(i.storage);
      setLastSync(new Date());setSyncError('');
    } catch(e) {
      if(version===requestVersion.current)setSyncError(e.message);
    }
  },[shopId]);
  useEffect(()=>{
    refresh();
    const update=()=>refresh();
    const timer=setInterval(()=>{if(document.visibilityState!=='hidden')update();},4500);
    window.addEventListener('focus',update);
    window.addEventListener('swiftstore:inventory-refresh',update);
    return ()=>{++requestVersion.current;clearInterval(timer);window.removeEventListener('focus',update);window.removeEventListener('swiftstore:inventory-refresh',update);};
  },[refresh]);
  useEffect(()=>()=>{if(preview) URL.revokeObjectURL(preview);},[preview]);
  async function run(task){if(busyRef.current)return;busyRef.current=true;setBusy(true);setError('');setMessage('');try{await task();}catch(e){setError(e.message);}finally{setBusy(false);busyRef.current=false;}}
  function open(data){if(data.sample)throw new Error('Sample invoices are no longer supported.');setInvoice(data);setMeta({supplier:data.supplier,invoiceNumber:data.invoiceNumber,invoiceDate:data.invoiceDate,gstin:data.gstin});setRows(data.items.map(reviewRow));setReceived(false);setTab('scan');if(data.status==='CONFIRMED')setMessage('This invoice was already confirmed. No additional stock was added.');}
  function upload(file){if(!file||busyRef.current)return; if(file.size>8*1024*1024){setError('Maximum invoice size is 8 MB.');return;}setPreview(file.type.startsWith('image/')?URL.createObjectURL(file):'');run(async()=>{open(await invoices.upload(shopId,file));await refresh();});}
  function edit(id,field,v){setRows(old=>old.map(r=>r.id===id?{...r,[field]:v}:r));}
  const validRows=rows.some(r=>r.action!=='skip')&&rows.every(r=>r.action==='skip'||(Number.isInteger(Number(r.quantity))&&Number(r.quantity)>0&&Number.isInteger(Number(r.unitsPerPack))&&Number(r.unitsPerPack)>0&&Number(r.quantity)*Number(r.unitsPerPack)<=1000000&&(r.action==='match'?!!r.productId:!!r.name.trim()&&!!r.packSize.trim())&&(r.purchasePrice===''||Number(r.purchasePrice)>=0)));
  const total=rows.filter(r=>r.action==='match').reduce((n,r)=>n+(Number(r.quantity)||0)*(Number(r.unitsPerPack)||0),0);
  function confirm(){run(async()=>{const data=await invoices.confirm(shopId,invoice.id,{...meta,received,items:rows.map(r=>({...r,quantity:numberOrNull(r.quantity),unitsPerPack:numberOrNull(r.unitsPerPack),purchasePrice:numberOrNull(r.purchasePrice)}))});setInvoice(data);setMessage('Inventory replenished successfully. New-product drafts remain unpublished.');await refresh();setTab('stock');window.dispatchEvent(new Event('swiftstore:inventory-committed'));});}
  function publish(draft,fields){run(async()=>{await invoices.publish(shopId,draft.id,fields);setMessage(`${draft.name} published successfully.`);await refresh();setTab('stock');window.dispatchEvent(new Event('swiftstore:inventory-committed'));});}
  return <section className="section smart-inventory" aria-label="Smart inventory">
    <div className="si-heading"><div><span className="overline">AI-POWERED STOCK MANAGEMENT</span><h2>Smart Inventory</h2><p>Scan wholesale invoices and replenish your store without typing every item.</p></div><span className="si-live">● {syncError?'Sync failed':storage==='mongodb'?'MongoDB connected':storage==='local-file'?'Local demo storage':'Connecting'}</span></div>
    <div className="si-actions" style={{justifyContent:'space-between',alignItems:'center'}}><small className="si-muted">Shop ID: {shopId} · {lastSync?`Last synced: ${lastSync.toLocaleTimeString()}`:'Waiting for inventory API'}</small><button type="button" className="btn btn-outline btn-small" onClick={refresh}>Refresh stock</button></div>
    {syncError&&<div className="si-error" role="alert">Inventory sync failed: {syncError} Previously displayed values may be outdated.</div>}
    <div className="si-metrics"><div><small>Products</small><strong>{products.length}</strong></div><div><small>Available units</small><strong>{fmt(products.reduce((n,p)=>n+p.stock,0))}</strong></div><div><small>Low stock (≤ 5)</small><strong>{products.filter(p=>p.stock<=5).length}</strong></div><div><small>Pending drafts</small><strong>{drafts.filter(d=>d.status==='PENDING').length}</strong></div></div>
    <div className="si-tabs" role="tablist">{[['scan','Scan invoice'],['stock','Stock levels'],['history','Invoice history'],['drafts','New products'],['ledger','Stock movements']].map(([id,name])=><button key={id} type="button" role="tab" aria-selected={tab===id} className={tab===id?'active':''} onClick={()=>{setTab(id);refresh();}}>{name}</button>)}</div>
    {error&&<div className="si-error" role="alert">{error}</div>}{message&&<div className="si-success" role="status">{message}</div>}
    {tab==='scan'&&<>
      <div className="si-upload"><div className="si-scan-icon">▧</div><h3>Scan a purchase bill</h3><p>JPEG, PNG or PDF · up to 8 MB. Invoice images are sent to Gemini for extraction.</p>
        <input hidden ref={cameraRef} type="file" accept="image/jpeg,image/png" capture="environment" onChange={e=>{upload(e.target.files?.[0]);e.target.value='';}} />
        <input hidden ref={fileRef} type="file" accept="image/jpeg,image/png,application/pdf" onChange={e=>{upload(e.target.files?.[0]);e.target.value='';}} />
        <div className="si-actions"><button type="button" className="btn btn-primary" disabled={busy} onClick={()=>cameraRef.current.click()}>📷 Scan with camera</button><button type="button" className="btn btn-outline" disabled={busy} onClick={()=>fileRef.current.click()}>Upload bill</button></div>
        {busy&&<p role="status">Processing… please keep this page open.</p>}
      </div>
      {preview&&<img className="si-preview" src={preview} alt="Uploaded purchase invoice preview" />}
      {invoice&&invoice.status==='REVIEW'&&<div className="si-review"><div className="si-heading"><div><h3>Review extracted items</h3><p>Verify every quantity, product and pack size against the goods received. AI matches are suggestions.</p></div><span className="si-pill">NEEDS REVIEW</span></div>
        <div className="si-fields">{[['supplier','Supplier','text'],['invoiceNumber','Invoice number','text'],['invoiceDate','Invoice date','date'],['gstin','Supplier GSTIN (optional)','text']].map(([k,label,type])=><label key={k}>{label}<input disabled={busy} type={type} value={meta[k]||''} onChange={e=>setMeta(m=>({...m,[k]:e.target.value}))}/></label>)}</div>
        {rows.map(r=><article key={r.id} className="si-line"><div className="si-heading"><div><strong>{r.name}</strong><small className="si-muted"> Extracted: {r.purchaseUnit||'unit unclear'} · {r.packSize||'size unclear'}</small></div><span className="si-pill">{r.matchType==='exact'?'Exact / saved match':r.matchType==='suggested'?'Suggested match':'Unmatched'}</span></div>
          <div className="si-fields"><label>Action<select value={r.action} disabled={busy} onChange={e=>edit(r.id,'action',e.target.value)}><option value="match">Add to existing product</option><option value="draft">Create unpublished draft</option><option value="skip">Skip / not received</option></select></label>
          {r.action==='match'&&<label>Catalogue product<select value={r.productId} disabled={busy} onChange={e=>edit(r.id,'productId',e.target.value)}><option value="">Choose product</option>{products.map(p=><option key={p.id} value={p.id}>{p.name} · {p.unit} ({p.stock} in stock)</option>)}</select></label>}
          {r.action==='draft'&&<><label>New product name<input value={r.name} disabled={busy} onChange={e=>edit(r.id,'name',e.target.value)}/></label><label>Retail pack size<input value={r.packSize} disabled={busy} onChange={e=>edit(r.id,'packSize',e.target.value)}/></label></>}
          {r.action!=='skip'&&<><label>Received packs / cartons<input type="number" min="1" step="1" value={r.quantity} disabled={busy} onChange={e=>edit(r.id,'quantity',e.target.value)}/></label><label>Retail units per pack<input type="number" min="1" step="1" value={r.unitsPerPack} disabled={busy} onChange={e=>edit(r.id,'unitsPerPack',e.target.value)}/></label><label>Purchase rate per billed unit (₹)<input type="number" min="0" step="0.01" value={r.purchasePrice} disabled={busy} onChange={e=>edit(r.id,'purchasePrice',e.target.value)}/></label><div className="si-units"><small>Retail units to add</small><strong>+{fmt((Number(r.quantity)||0)*(Number(r.unitsPerPack)||0))}</strong></div></>}
          </div>{r.action==='match'&&<label className="si-check"><input type="checkbox" checked={r.remember} disabled={busy} onChange={e=>edit(r.id,'remember',e.target.checked)}/>Remember this supplier's product mapping</label>}</article>)}
        <div className="si-confirm"><strong>{fmt(total)} units will be added to existing products.</strong><label className="si-check"><input type="checkbox" checked={received} disabled={busy} onChange={e=>setReceived(e.target.checked)}/>I have received the goods and verified all included products, quantities and pack sizes.</label><button className="btn btn-primary" type="button" disabled={busy||!received||!validRows||!meta.supplier||!meta.invoiceNumber||!meta.invoiceDate} onClick={confirm}>Confirm and replenish stock</button></div>
      </div>}
      {invoice?.status==='CONFIRMED'&&<div className="si-success"><strong>Invoice {invoice.invoiceNumber} confirmed.</strong> Stock cannot be added twice from this record. <button type="button" className="btn btn-outline btn-small" onClick={()=>setTab('history')}>View history</button></div>}
    </>}
    {tab==='stock'&&<div className="si-table-wrap">{!products.length&&<p>{lastSync?'No products published yet. Scan an invoice and publish new products.':'Waiting for inventory data…'}</p>}<table><thead><tr><th>Product</th><th>Pack</th><th>Stock</th><th>Selling price</th><th>Status</th></tr></thead><tbody>{products.map(p=><tr key={p.id}><td>{p.name}</td><td>{p.unit}</td><td>{fmt(p.stock)}</td><td>₹{p.price}</td><td><span className="si-pill">{p.stock===0?'Out of stock':p.stock<=5?'Low stock':'Available'}</span></td></tr>)}</tbody></table></div>}
    {tab==='history'&&<div className="si-table-wrap"><table><thead><tr><th>Invoice</th><th>Supplier</th><th>Date</th><th>Status</th><th>Action</th></tr></thead><tbody>{history.map(i=><tr key={i.id}><td>{i.invoiceNumber||'Unreadable'}</td><td>{i.supplier||'Unknown'}</td><td>{i.invoiceDate||'—'}</td><td>{i.status}</td><td><button type="button" className="btn btn-outline btn-small" disabled={busy} onClick={()=>run(async()=>{setPreview('');open(await invoices.get(shopId,i.id));})}>{i.status==='REVIEW'?'Review':'View'}</button></td></tr>)}</tbody></table>{!history.length&&<p>No purchase invoices yet.</p>}</div>}
    {tab==='drafts'&&<div>{!drafts.length&&<p>No new product drafts.</p>}{drafts.map(d=><DraftCard key={d.id} draft={d} busy={busy} publish={publish}/>)}</div>}
    {tab==='ledger'&&<div className="si-table-wrap"><table><thead><tr><th>Product</th><th>Movement</th><th>Units</th><th>Time</th></tr></thead><tbody>{movements.map(m=><tr key={m.id}><td>{products.find(p=>p.id===m.productId)?.name||m.productId}</td><td>{m.type}</td><td>{m.delta>0?'+':''}{m.delta}</td><td>{new Date(m.at).toLocaleString()}</td></tr>)}</tbody></table>{!movements.length&&<p>No stock movements yet.</p>}</div>}
  </section>;
}
function DraftCard({draft,busy,publish}){
  const [fields,setFields]=useState({name:draft.name,unit:draft.unit,category:'Pantry',price:'',mrp:''});
  return <article className="si-line"><div className="si-heading"><strong>{draft.name} · {draft.unit} · {draft.stock} units</strong><span className="si-pill">{draft.status}</span></div>{draft.status==='PENDING'&&<><p>Set the selling price and category before making this product available to customers.</p><div className="si-fields">{[['name','Product name','text'],['unit','Retail pack','text'],['category','Category','text'],['price','Selling price (₹)','number'],['mrp','MRP (₹)','number']].map(([k,label,type])=><label key={k}>{label}<input type={type} min={type==='number'?0:undefined} step={type==='number'?'0.01':undefined} value={fields[k]} disabled={busy} onChange={e=>setFields(f=>({...f,[k]:e.target.value}))}/></label>)}</div><button type="button" className="btn btn-primary" disabled={busy||!fields.name||!fields.unit||!fields.category||Number(fields.price)<=0||Number(fields.mrp)<Number(fields.price)} onClick={()=>publish(draft,{...fields,price:Number(fields.price),mrp:Number(fields.mrp)})}>Approve and publish</button></>}</article>;
}
