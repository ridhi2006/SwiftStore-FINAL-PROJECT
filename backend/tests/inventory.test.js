const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const storeModel = require('../models/store');

const seedData = require('./fixtures/seed.json');

const initial = () =>
  storeModel.initial(seedData);

const createStore = options =>

  storeModel.createStore({

    ...options,

    seedData

  });
const {sanitize}=require('../services/aiExtractionService');
const {matchProducts}=require('../services/productMatchingService');
const {confirmInvoice,publishDraft}=require('../services/stockUpdateService');
const order=require('../services/orderService');
function fixture(state=initial(),id='inv-1', hash='hash-1') {
  const p=state.products[0],shopId=p.shopId;
  const draft={id,shopId,fileHash:hash,status:'REVIEW',...sanitize({supplier:'Wholesale Test',gstin:'',invoiceNumber:'TEST-1',invoiceDate:'2026-11-24',items:[{name:p.name,packSize:p.unit,quantity:2,purchaseUnit:'carton',unitsPerPack:12,purchasePrice:120}]})};
  draft.items=matchProducts(state,draft);state.invoices.push(draft);
  const body={supplier:draft.supplier,gstin:'',invoiceNumber:draft.invoiceNumber,invoiceDate:draft.invoiceDate,received:true,items:draft.items.map(r=>({...r,action:'match',productId:p.id,remember:true}))};
  return {state,p,shopId,draft,body};
}
function checkout(p, qty = 1) {

  const shop = initial().shops.find(
    s => s.id === p.shopId
  );

  return {

    shopId: p.shopId,

    name: 'Test Customer',

    phone: '9876543210',

    address: 'Demo address',

    dropLocation: {

      lat: shop.lat,

      lng: shop.lng

    },

    items: [

      {
        productId: p.id,
        qty
      }

    ]
  };
}
test('confirmed carton stock is added, not overwritten; selling price is unchanged; duplicate retry is safe',()=>{
  const {state,p,shopId,draft,body}=fixture();const before=p.stock,price=p.price;
  confirmInvoice(state,shopId,draft.id,body);assert.equal(p.stock,before+24);assert.equal(p.price,price);assert.equal(p.lastPurchaseCost,10);assert.equal(state.stockMovements.length,1);assert.equal(state.productAliases.length,1);
  confirmInvoice(state,shopId,draft.id,body);assert.equal(p.stock,before+24);assert.equal(state.stockMovements.length,1);
});
test('different scan of same supplier invoice cannot replenish twice',()=>{
  const {state,shopId,draft,body}=fixture();confirmInvoice(state,shopId,draft.id,body);
  const next=fixture(state,'inv-2','different-file');assert.throws(()=>confirmInvoice(state,shopId,next.draft.id,next.body),/already been confirmed/);
});
test('same file hash is blocked even if invoice identity changes',()=>{
  const {state,shopId,draft,body}=fixture();confirmInvoice(state,shopId,draft.id,body);
  const next=fixture(state,'inv-2','hash-1');next.body.invoiceNumber='DIFFERENT';assert.throws(()=>confirmInvoice(state,shopId,next.draft.id,next.body),/already been confirmed/);
});
test('unreceived stock, ambiguous pack sizes, fractional units and foreign shop product are rejected',()=>{
  const {state,p,shopId,draft,body}=fixture();const before=p.stock;
  assert.throws(()=>confirmInvoice(state,shopId,draft.id,{...body,received:false}),/arrived/);
  for(const unitsPerPack of [null,0,1.5,1000001])assert.throws(()=>confirmInvoice(state,shopId,draft.id,{...body,items:[{...body.items[0],unitsPerPack}]}),/valid whole/);
  const other=state.products.find(x=>x.shopId!==shopId);assert.throws(()=>confirmInvoice(state,shopId,draft.id,{...body,items:[{...body.items[0],productId:other.id}]}),/belonging/);assert.equal(p.stock,before);
});
test('new products remain unpublished until approval and can only publish once',()=>{
  const {state,shopId,draft,body}=fixture();const count=state.products.length;
  body.items[0]={...body.items[0],action:'draft',name:'New Wholesale Item',packSize:'200 g'};
  confirmInvoice(state,shopId,draft.id,body);assert.equal(state.products.length,count);const d=state.productDrafts[0];assert.equal(d.stock,24);
  publishDraft(state,shopId,d.id,{name:d.name,unit:d.unit,category:'Pantry',price:15,mrp:20});assert.equal(state.products.length,count+1);assert.equal(state.products.at(-1).stock,24);
  publishDraft(state,shopId,d.id,{});assert.equal(state.products.length,count+1);
});
test('uncertain extraction leaves unknown quantity and carton count null',()=>{
  const invoice=sanitize({items:[{name:'Unknown',quantity:2.5,unitsPerPack:null,purchasePrice:'20'}]});assert.equal(invoice.items[0].quantity,null);assert.equal(invoice.items[0].unitsPerPack,null);assert.equal(invoice.items[0].purchasePrice,null);
});
test('order reserves stock, rejection restores stock, repeat rejection fails',()=>{
  const s=initial(),p=s.products[0],before=p.stock,o=order.createOrder(s,checkout(p,2));assert.equal(p.stock,before-2);order.transition(s,o.id,'reject',{role:'owner',shopId:o.shopId});assert.equal(p.stock,before);assert.throws(()=>order.transition(s,o.id,'reject',{role:'owner',shopId:o.shopId}),/not allowed/);
});
test('original rider scoring and delivery lifecycle continue to work',()=>{
  const s=initial(),p=s.products[0],o=order.createOrder(s,checkout(p));const owner={role:'owner',shopId:o.shopId};order.transition(s,o.id,'accept',owner);order.transition(s,o.id,'pack',owner);const result=order.assign(s,o.id);assert.equal(result.order.status,'ASSIGNED');for(const action of ['riderAccept','arrive','pickup','outForDelivery','deliver'])order.transition(s,o.id,action,{role:'rider',riderId:o.riderId});assert.equal(o.status,'DELIVERED');
});
test('serialized local commits prevent lost updates between orders and invoice confirmation',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'swiftstore-'));const filename=path.join(dir,'store.json');
  try {const store=await createStore({uri:'',filename});const {p,shopId,draft,body}=await store.mutate(s=>fixture(s));
    await Promise.all([store.mutate(s=>confirmInvoice(s,shopId,draft.id,body)),store.mutate(s=>order.createOrder(s,checkout(p,2))),store.mutate(s=>confirmInvoice(s,shopId,draft.id,body))]);
    const db=await store.read();assert.equal(db.products.find(x=>x.id===p.id).stock,p.stock+22);assert.equal(db.invoices[0].status,'CONFIRMED');assert.equal(db.orders.length,1);assert.equal(db.stockMovements.length,2);
    const reopened=await createStore({uri:'',filename});assert.equal((await reopened.read()).orders.length,1);
  } finally{await fs.rm(dir,{recursive:true,force:true});}
});
test('concurrent orders cannot oversell the last unit',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'swiftstore-'));
  try{const store=await createStore({uri:'',filename:path.join(dir,'store.json')});const p=await store.mutate(s=>{s.products[0].stock=1;return s.products[0];});const results=await Promise.allSettled([store.mutate(s=>order.createOrder(s,checkout(p))),store.mutate(s=>order.createOrder(s,checkout(p)))]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal((await store.read()).products[0].stock,0);}finally{await fs.rm(dir,{recursive:true,force:true});}
});
