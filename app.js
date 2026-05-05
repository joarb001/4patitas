// Utilidades básicas de almacenamiento
const db = {
  load(key, def){
    try{ return JSON.parse(localStorage.getItem(key)) ?? def }catch{ return def }
  },
  save(key, val){ localStorage.setItem(key, JSON.stringify(val)); }
};

// Estado
let products = db.load('products', []);
let customers = db.load('customers', []);
let invoices = db.load('invoices', []);
let settings = db.load('settings', { storeName:'4Patitas Pet Shop', rif:'J-00000000-0', address:'', iva:16, currency:'VES', logoPath:'assets/logo-4patitas.jpg' });
let cart = []; // {productId, qty}

// Helpers
const $ = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));
const fmtMoney = (n) => new Intl.NumberFormat('es-VE',{style:'currency',currency:settings.currency||'VES',currencyDisplay:'code',minimumFractionDigits:2}).format(+n||0);
const uid = ()=>'id-'+Math.random().toString(36).slice(2,9);

function persist(){ db.save('products', products); db.save('customers', customers); db.save('invoices', invoices); db.save('settings', settings); renderAll(); }

// Tabs
$$('.tabs button').forEach(b=>b.addEventListener('click', e=>{
  $$('.tabs button').forEach(x=>x.classList.remove('active'));
  b.classList.add('active');
  $$('.tab-panel').forEach(p=>p.classList.remove('active'));
  $('#'+b.dataset.tab).classList.add('active');
  if(b.dataset.tab==='reportes'){drawCharts(); renderReports();} 
}));

// Inicializar encabezado
function applySettings(){
  $('#store-name').textContent = settings.storeName || '4Patitas Pet Shop';
  $('#store-rif').textContent = settings.rif ? 'RIF: '+settings.rif : '';
  const logo = $('#app-logo');
  if(settings.logoPath){ logo.src = settings.logoPath; logo.style.display=''; }
  $('#cart-iva').value = settings.iva ?? 16;
}

// ----- Inventario -----
function renderInventory(filter=''){
  const tbody = $('#tabla-inventario tbody');
  tbody.innerHTML = '';
  const q = filter.trim().toLowerCase();
  products
    .filter(p=>!q || [p.sku,p.name,p.category].some(x=>String(x||'').toLowerCase().includes(q)))
    .forEach(p=>{
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${p.sku||''}</td>
        <td>${p.name||''}</td>
        <td>${p.category||''}</td>
        <td>${fmtMoney(p.cost||0)}</td>
        <td>${fmtMoney(p.price||0)}</td>
        <td>${p.stock??0}</td>
        <td>${p.image?`<img src="${p.image}" alt="${p.name}" style="width:40px;height:40px;object-fit:cover;border-radius:6px;">`:''}</td>
        <td>
          <button class="secondary" data-edit="${p.id}">Editar</button>
          <button class="danger" data-del="${p.id}">Borrar</button>
        </td>`;
      tbody.appendChild(tr);
    });
}

$('#buscar-producto').addEventListener('input', e=>renderInventory(e.target.value));

$('#btn-nuevo-producto').addEventListener('click', ()=>openProducto());

$('#tabla-inventario').addEventListener('click', e=>{
  const idEdit = e.target.getAttribute('data-edit');
  const idDel = e.target.getAttribute('data-del');
  if(idEdit){ openProducto(products.find(p=>p.id===idEdit)); }
  if(idDel){ if(confirm('¿Eliminar producto?')){ products = products.filter(p=>p.id!==idDel); persist(); } }
});

function openProducto(p){
  const dlg = $('#modal-producto');
  const f = $('#form-producto');
  f.reset();
  f.id.value = p?.id || '';
  f.sku.value = p?.sku || '';
  f.name.value = p?.name || '';
  f.category.value = p?.category || '';
  f.cost.value = p?.cost ?? '';
  f.price.value = p?.price ?? '';
  f.stock.value = p?.stock ?? 0;
  f.minStock.value = p?.minStock ?? 3;
  f.image.value = p?.image || '';
  f.description.value = p?.description || '';
  dlg.showModal();
}

$('#form-producto').addEventListener('close', e=>{
  if($('#form-producto').returnValue !== 'save') return;
  const f = $('#form-producto');
  const data = Object.fromEntries(new FormData(f).entries());
  const obj = {
    id: data.id || uid(), sku:data.sku, name:data.name, category:data.category, description:data.description,
    cost: +data.cost||0, price:+data.price||0, stock:+data.stock||0, minStock:+data.minStock||0, image:data.image
  };
  const idx = products.findIndex(p=>p.id===obj.id);
  if(idx>-1) products[idx]=obj; else products.push(obj);
  persist();
});

// CSV import/export (simple; ; separado por coma)
$('#file-import').addEventListener('change', async e=>{
  const file = e.target.files[0]; if(!file) return;
  const text = await file.text();
  const rows = text.split(/\r?\n/).filter(Boolean).map(r=>r.split(','));
  const [header,...data] = rows; // sku,name,category,cost,price,stock,minStock,image,description
  data.forEach(r=>{
    const [sku,name,category,cost,price,stock,minStock,image,description] = r;
    const obj = {id:uid(), sku, name, category, cost:+cost||0, price:+price||0, stock:+stock||0, minStock:+minStock||0, image, description};
    products.push(obj);
  });
  persist();
  e.target.value = '';
});

$('#btn-export').addEventListener('click', ()=>{
  const header = 'sku,name,category,cost,price,stock,minStock,image,description';
  const lines = products.map(p=>[p.sku,p.name,p.category,p.cost,p.price,p.stock,p.minStock,p.image||'',(p.description||'').replace(/\n/g,' ')].join(','));
  const blob = new Blob([header+'\n'+lines.join('\n')],{type:'text/csv'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'inventario.csv'; a.click();
});

// ----- Tienda -----
function renderStore(){
  const grid = $('#grid-productos'); grid.innerHTML = '';
  const q = ($('#buscar-tienda').value||'').toLowerCase();
  const cat = $('#filtrar-categoria').value||'';
  const cats = new Set();
  products.forEach(p=>cats.add(p.category||''));
  const sel = $('#filtrar-categoria');
  const prev = sel.value; sel.innerHTML = '<option value="">Todas las categorías</option>' + Array.from(cats).filter(Boolean).map(c=>`<option ${c===prev?'selected':''}>${c}</option>`).join('');
  products
    .filter(p=>p.stock>0)
    .filter(p=>!q || (p.name+' '+p.sku+' '+p.category).toLowerCase().includes(q))
    .filter(p=>!cat || p.category===cat)
    .forEach(p=>{
      const card = document.createElement('div'); card.className = 'product-card';
      card.innerHTML = `
        <img src="${p.image||settings.logoPath}" alt="${p.name}" onerror="this.src='${settings.logoPath}'">
        <div class="p-body">
          <div class="p-title">${p.name}</div>
          <div class="muted">${p.category||''}</div>
          <div class="p-price">${fmtMoney(p.price)}</div>
          <button class="primary" data-add="${p.id}">Añadir</button>
        </div>`;
      grid.appendChild(card);
    });
}

$('#grid-productos').addEventListener('click', e=>{
  const id = e.target.getAttribute('data-add'); if(!id) return;
  const item = cart.find(i=>i.productId===id);
  if(item){ item.qty++; } else { cart.push({productId:id, qty:1}); }
  renderCart();
});

$('#buscar-tienda, #filtrar-categoria').forEach?.call?.(null, ()=>{}) // noop for compat
$('#buscar-tienda').addEventListener('input', renderStore);
$('#filtrar-categoria').addEventListener('change', renderStore);

function renderCart(){
  const container = $('#cart-items'); container.innerHTML='';
  let subtotal = 0;
  cart.forEach(ci=>{
    const p = products.find(x=>x.id===ci.productId); if(!p) return;
    const line = p.price * ci.qty; subtotal += line;
    const el = document.createElement('div'); el.className='cart-item';
    el.innerHTML = `
      <img src="${p.image||settings.logoPath}" alt="${p.name}">
      <strong>${p.name}</strong>
      <input type="number" min="1" step="1" value="${ci.qty}" data-qty="${ci.productId}" style="width:64px">
      <span>${fmtMoney(line)}</span>
      <button class="danger" data-remove="${ci.productId}">✕</button>`;
    container.appendChild(el);
  });
  const ivaPct = +$('#cart-iva').value||0; const iva = subtotal*ivaPct/100; const total = subtotal+iva;
  $('#cart-subtotal').textContent = fmtMoney(subtotal);
  $('#cart-iva-amount').textContent = fmtMoney(iva);
  $('#cart-total').textContent = fmtMoney(total);
  $('#btn-checkout').disabled = cart.length===0;
}

$('#cart-items').addEventListener('input', e=>{
  const id = e.target.getAttribute('data-qty'); if(!id) return;
  const ci = cart.find(x=>x.productId===id); if(ci){ ci.qty = Math.max(1, +e.target.value||1); renderCart(); }
});
$('#cart-items').addEventListener('click', e=>{
  const id = e.target.getAttribute('data-remove'); if(!id) return;
  cart = cart.filter(x=>x.productId!==id); renderCart();
});
$('#cart-iva').addEventListener('input', renderCart);

$('#btn-checkout').addEventListener('click', ()=>openCheckout());

function openCheckout(){
  const dlg = $('#modal-checkout');
  const sel = $('#checkout-customer');
  sel.innerHTML = '<option value="">—</option>' + customers.map(c=>`<option value="${c.id}">${c.name} – ${c.document||''}</option>`).join('');
  dlg.showModal();
}

$('#form-checkout').addEventListener('close', ()=>{
  if($('#form-checkout').returnValue !== 'pay') return;
  const f = $('#form-checkout');
  const data = Object.fromEntries(new FormData(f).entries());
  let customerId = data.customerId;
  if(!customerId && data.newCustomerName){
    const c = { id:uid(), name:data.newCustomerName, document:data.newCustomerDocument, email:data.newCustomerEmail, phone:data.newCustomerPhone, address:data.newCustomerAddress };
    customers.push(c); customerId = c.id;
  }
  if(!customerId){ alert('Selecciona o crea un cliente'); return; }

  // Verificar stock
  for(const ci of cart){
    const p = products.find(x=>x.id===ci.productId);
    if(!p || p.stock < ci.qty){ alert('Stock insuficiente para '+(p?.name||ci.productId)); return; }
  }

  // Generar factura
  const n = (invoices.at(-1)?.number || 0) + 1;
  const lines = cart.map(ci=>{
    const p = products.find(x=>x.id===ci.productId);
    return { sku:p.sku, name:p.name, price:p.price, qty:ci.qty, total:p.price*ci.qty };
  });
  const subtotal = lines.reduce((s,l)=>s+l.total,0);
  const ivaPct = +$('#cart-iva').value||settings.iva||0;
  const tax = subtotal*ivaPct/100; const total = subtotal+tax;
  const inv = {
    id: uid(), number: n, date: new Date().toISOString(), customerId, lines, subtotal, taxPct: ivaPct, tax, total, currency: settings.currency||'VES', paymentMethod: data.paymentMethod||''
  };
  invoices.push(inv);

  // Descontar inventario
  cart.forEach(ci=>{ const p = products.find(x=>x.id===ci.productId); if(p) p.stock -= ci.qty; });
  cart = []; persist();

  showInvoice(inv);
});

// ----- Clientes -----
function renderCustomers(filter=''){
  const tbody = $('#tabla-clientes tbody'); tbody.innerHTML='';
  const q = filter.toLowerCase();
  customers.filter(c=>!q || (c.name+' '+c.document).toLowerCase().includes(q)).forEach(c=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${c.name||''}</td><td>${c.document||''}</td><td>${c.email||''}</td><td>${c.phone||''}</td><td>${c.address||''}</td>
    <td><button class="secondary" data-edit="${c.id}">Editar</button> <button class="danger" data-del="${c.id}">Borrar</button></td>`;
    tbody.appendChild(tr);
  });
}
$('#buscar-cliente').addEventListener('input', e=>renderCustomers(e.target.value));
$('#btn-nuevo-cliente').addEventListener('click', ()=>openCliente());
$('#tabla-clientes').addEventListener('click', e=>{
  const ed = e.target.getAttribute('data-edit'); const del = e.target.getAttribute('data-del');
  if(ed){ openCliente(customers.find(c=>c.id===ed)); }
  if(del){ if(confirm('¿Eliminar cliente?')){ customers = customers.filter(c=>c.id!==del); persist(); } }
});
function openCliente(c){
  const dlg = $('#modal-cliente'); const f = $('#form-cliente'); f.reset();
  f.id.value=c?.id||''; f.name.value=c?.name||''; f.document.value=c?.document||''; f.email.value=c?.email||''; f.phone.value=c?.phone||''; f.address.value=c?.address||'';
  dlg.showModal();
}
$('#form-cliente').addEventListener('close', ()=>{
  if($('#form-cliente').returnValue!=='save') return;
  const data = Object.fromEntries(new FormData($('#form-cliente')).entries());
  const obj = { id: data.id||uid(), name:data.name, document:data.document, email:data.email, phone:data.phone, address:data.address };
  const i = customers.findIndex(c=>c.id===obj.id); if(i>-1) customers[i]=obj; else customers.push(obj); persist();
});

// ----- Facturas -----
function renderInvoices(filter=''){
  const tbody = $('#tabla-facturas tbody'); tbody.innerHTML='';
  const q = filter.toLowerCase();
  invoices.filter(inv=>{
    const cust = customers.find(c=>c.id===inv.customerId);
    return !q || String(inv.number).includes(q) || (cust && (cust.name+' '+(cust.document||'')).toLowerCase().includes(q));
  }).forEach(inv=>{
    const cust = customers.find(c=>c.id===inv.customerId);
    const tr = document.createElement('tr');
    const d = new Date(inv.date);
    tr.innerHTML = `<td>${String(inv.number).padStart(6,'0')}</td><td>${d.toLocaleString('es-VE')}</td><td>${cust?.name||''}</td><td>${fmtMoney(inv.total)}</td><td>${inv.currency}</td>
      <td><button class="secondary" data-view="${inv.id}">Ver</button></td>`;
    tbody.appendChild(tr);
  });
}
$('#buscar-factura').addEventListener('input', e=>renderInvoices(e.target.value));
$('#tabla-facturas').addEventListener('click', e=>{
  const id = e.target.getAttribute('data-view'); if(!id) return;
  const inv = invoices.find(x=>x.id===id); if(inv) showInvoice(inv);
});

function showInvoice(inv){
  const cust = customers.find(c=>c.id===inv.customerId) || {};
  const d = new Date(inv.date);
  const html = `
  <section class="invoice" id="invoice-print">
    <header>
      ${settings.logoPath?`<img src="${settings.logoPath}" alt="logo">`:''}
      <div>
        <h2>${settings.storeName||'4Patitas Pet Shop'}</h2>
        <small>${settings.rif?('RIF: '+settings.rif):''}</small><br/>
        <small>${settings.address||''}</small>
      </div>
      <div style="margin-left:auto;text-align:right">
        <div class="meta">
          <div>
            <small class="muted">Factura</small>
            <strong># ${String(inv.number).padStart(6,'0')}</strong>
          </div>
          <div>
            <small class="muted">Fecha</small>
            <strong>${d.toLocaleString('es-VE')}</strong>
          </div>
        </div>
        <div><small class="muted">Método</small> <strong>${inv.paymentMethod||''}</strong></div>
      </div>
    </header>

    <section style="margin-top:.5rem">
      <div><small class="muted">Cliente</small><br><strong>${cust.name||''}</strong></div>
      <small>${cust.document||''} • ${cust.email||''} • ${cust.phone||''}</small><br>
      <small>${cust.address||''}</small>
    </section>

    <table>
      <thead><tr><th>SKU</th><th>Descripción</th><th>Cant.</th><th>Precio</th><th>Total</th></tr></thead>
      <tbody>
        ${inv.lines.map(l=>`<tr><td>${l.sku||''}</td><td>${l.name||''}</td><td>${l.qty}</td><td>${fmtMoney(l.price)}</td><td>${fmtMoney(l.total)}</td></tr>`).join('')}
      </tbody>
    </table>

    <div class="totals">
      <div>Subtotal: <strong>${fmtMoney(inv.subtotal)}</strong></div>
      <div>IVA (${inv.taxPct}%): <strong>${fmtMoney(inv.tax)}</strong></div>
      <div>Total: <strong>${fmtMoney(inv.total)}</strong></div>
    </div>
  </section>`;
  $('#invoice').innerHTML = html;
  const dlg = $('#modal-factura'); dlg.showModal();
}
$('#btn-print').addEventListener('click', ()=>{
  const w = window.open('','PRINT','height=650,width=900');
  w.document.write('<html><head><title>Factura</title><link rel="stylesheet" href="styles.css"></head><body>'+$('#invoice').innerHTML+'</body></html>');
  w.document.close(); w.focus(); w.print(); w.close();
});
$('#btn-cerrar-factura').addEventListener('click', ()=>$('#modal-factura').close());

// ----- Configuración -----
function renderConfig(){
  const f = $('#form-config');
  f.storeName.value = settings.storeName||'';
  f.rif.value = settings.rif||'';
  f.address.value = settings.address||'';
  f.currency.value = settings.currency||'VES';
  f.iva.value = settings.iva??16;
  f.logoPath.value = settings.logoPath||'';
}
$('#form-config').addEventListener('submit', e=>{
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target).entries());
  settings = { ...settings, storeName:data.storeName, rif:data.rif, address:data.address, currency:data.currency||'VES', iva:+data.iva||0, logoPath:data.logoPath };
  persist();
  applySettings();
  alert('Configuración guardada');
});

// ----- Respaldo -----
$('#btn-save').addEventListener('click', ()=>{
  const payload = { products, customers, invoices, settings, savedAt:new Date().toISOString() };
  const blob = new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = '4patitas-backup.json'; a.click();
});
$('#btn-load').addEventListener('click', ()=>$('#backup-file').click());
$('#backup-file').addEventListener('change', async e=>{
  const file = e.target.files[0]; if(!file) return; const text = await file.text();
  try{ const data = JSON.parse(text); products=data.products||[]; customers=data.customers||[]; invoices=data.invoices||[]; settings=data.settings||settings; persist(); applySettings(); alert('Datos restaurados'); }
  catch(err){ alert('Archivo inválido'); }
  e.target.value='';
});


function renderReports(){
  // Top productos por cantidad vendida
  const qtyBySku = new Map();
  invoices.forEach(inv=>inv.lines.forEach(l=>qtyBySku.set(l.sku||l.name, (qtyBySku.get(l.sku||l.name)||0) + (l.qty||0))));
  const top = Array.from(qtyBySku.entries()).sort((a,b)=>b[1]-a[1]).slice(0,10);
  const ulTop = document.getElementById('top-productos');
  if(ulTop){ ulTop.innerHTML = top.length? top.map(([k,v])=>`<li>${k}: <strong>${v}</strong></li>`).join('') : '<li class="muted">Sin datos aún</li>'; }

  // Stock bajo
  const low = products.filter(p=>p.stock <= (p.minStock||0));
  const ulLow = document.getElementById('lista-stock-bajo');
  if(ulLow){ ulLow.innerHTML = low.length? low.map(p=>`<li>${p.name} — stock: <strong>${p.stock}</strong> (mín: ${p.minStock||0})</li>`).join('') : '<li class="muted">Todo OK</li>'; }
}

// ----- Dashboard / Reportes -----
function calcKPIs(){
  const today = new Date(); today.setHours(0,0,0,0);
  const ventasHoy = invoices.filter(inv=>{ const d=new Date(inv.date); d.setHours(0,0,0,0); return d.getTime()===today.getTime(); });
  $('#kpi-ventas-hoy').textContent = ventasHoy.length;
  $('#kpi-ingresos-hoy').textContent = fmtMoney(ventasHoy.reduce((s,i)=>s+i.total,0));
  $('#kpi-productos').textContent = products.length;
  $('#kpi-stock-bajo').textContent = products.filter(p=>p.stock<= (p.minStock??0)).length;
}

function drawCharts(){
  const ctx = document.getElementById('chart-7dias').getContext?.('2d') || null;
  const days = [...Array(7)].map((_,i)=>{ const d=new Date(); d.setDate(d.getDate()-i); d.setHours(0,0,0,0); return d; }).reverse();
  const totals = days.map(d=>invoices.filter(inv=>{const x=new Date(inv.date); x.setHours(0,0,0,0); return x.getTime()===d.getTime();}).reduce((s,i)=>s+i.total,0));
  // Dibujar con canvas simple si no hay Chart.js
  const canvas = document.getElementById('chart-ventas'); const c = canvas.getContext('2d');
  const w = canvas.width = canvas.offsetWidth || 600; const h = canvas.height;
  c.clearRect(0,0,w,h);
  const max = Math.max(...totals, 1);
  const pad = 20; const stepX = (w-2*pad)/(totals.length-1); const scaleY = (h-2*pad)/max;
  c.strokeStyle = '#94a3b8'; c.beginPath(); c.moveTo(pad,h-pad);
  c.lineTo(w-pad,h-pad); c.stroke();
  c.strokeStyle = '#1db6a9'; c.beginPath();
  totals.forEach((v,i)=>{ const x = pad + i*stepX; const y = h-pad - v*scaleY; i?c.lineTo(x,y):c.moveTo(x,y); });
  c.stroke();
}

function renderAll(){
  renderInventory($('#buscar-producto').value||'');
  renderStore();
  renderCustomers($('#buscar-cliente').value||'');
  renderInvoices($('#buscar-factura').value||'');
  calcKPIs();
  renderReports();
}

// Inicialización
applySettings();
renderAll();
renderConfig();

// Datos de ejemplo si está vacío
if(products.length===0){
  products = [
    {id:uid(), sku:'ALIM-001', name:'Croquetas para perro 2kg', category:'Alimentos', cost:5, price:9.5, stock:12, minStock:3, image:'', description:'Alimento balanceado para perros adultos.'},
    {id:uid(), sku:'JUG-002', name:'Pelota de caucho', category:'Juguetes', cost:1, price:3, stock:25, minStock:5, image:'', description:'Pelota resistente para juego.'},
    {id:uid(), sku:'HIG-003', name:'Arena para gato 5kg', category:'Higiene', cost:4, price:7.5, stock:8, minStock:2, image:'', description:'Arena aglutinante para gatos.'}
  ];
  persist();
}
