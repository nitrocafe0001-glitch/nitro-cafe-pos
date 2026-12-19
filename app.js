(async function(){
const $=s=>document.querySelector(s), money=n=>'\u20B9'+Number(n||0).toFixed(2), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const menuSeed=[
['Classic hotdog',99,'Hotdogs','assets/menu/01.jpg'],
['BBQ hotdog',110,'Hotdogs','assets/menu/02.jpg'],
['Spicy hotdog',110,'Hotdogs','assets/menu/03.jpg'],
['Peri peri hotdog',110,'Hotdogs','assets/menu/04.jpg'],
['Ghost hotdog',110,'Hotdogs','assets/menu/05.jpg'],
['Sweet and spicy hotdog',110,'Hotdogs','assets/menu/06.jpg'],
['Normal fries',70,'Fries','assets/menu/07.jpg'],
['Peri fries',99,'Fries','assets/menu/08.jpg'],
['Loaded fries',150,'Fries','assets/menu/09.jpg'],
['Cheese fries',99,'Fries','assets/menu/10.jpg'],
['Peri peri wings (4 nos)',150,'Wings','assets/menu/11.jpg'],
['BBQ wings (4 nos)',150,'Wings','assets/menu/12.jpg'],
['Sweet chilli wings (4 nos)',150,'Wings','assets/menu/35.jpg'],
['Hot honey wings (4 nos)',150,'Wings','assets/menu/34.jpg'],
['Cutlet burger',49,'Burgers','assets/menu/37.jpg'],
['Big burger',120,'Burgers','assets/menu/13.jpg'],
['Double burger',140,'Burgers','assets/menu/14.jpg'],
['Watermelon juice',69,'Juices','assets/menu/16.jpg'],
['Orange juice',69,'Juices','assets/menu/17.jpg'],
['Pineapple juice',69,'Juices','assets/menu/18.jpg'],
['Apple juice',69,'Juices','assets/menu/19.jpg'],
['Onion rings (10 nos)',130,'Sides','assets/menu/20.jpg'],
['Lemon ice tea',89,'Ice Tea','assets/menu/21.jpg'],
['Peach ice tea',89,'Ice Tea','assets/menu/22.jpg'],
['Passion ice tea',89,'Ice Tea','assets/menu/23.jpg'],
['Ice tea coffee',89,'Ice Tea','assets/menu/24.jpg'],
['Boba',99,'Boba','assets/menu/27.jpg'],
['Coffee',20,'Hot Drinks','assets/menu/28.jpg'],
['Boost',20,'Hot Drinks','assets/menu/29.jpg'],
['Horlicks',20,'Hot Drinks','assets/menu/30.jpg'],
['Momos (6 nos)',99,'Momos','assets/menu/25.jpg'],
['Sweet chilli momos (6 nos)',110,'Momos','assets/menu/26.jpg'],
['3 pcs wings + 3 chicken strips + 2 portions fries',349,'Combo Offers','assets/menu/38.jpg'],
['Hotdog + ice tea',150,'Combo Offers','assets/menu/31.jpg'],
['2 burgers + 1 portion fries + 2 lemon juices',399,'Combo Offers','assets/menu/32.jpg'],
['2 juices (pineapple + watermelon)',120,'Combo Offers','assets/menu/33.jpg'],
['Lemon juice',30,'Juices','assets/menu/36.jpg']
];
const sharedPassword=sessionStorage.getItem('nitroPosPassword')||'';
const authHeaders={'Content-Type':'application/json','x-pos-password':sharedPassword};
const blankDb=()=>({settings:{name:'NITRO CAF\u00C9',address:'',phone:'',tax:0},menu:[],orders:[],expenses:[],customers:[],ingredients:[],ingredientLedger:[],staff:[{name:'Owner',role:'Administrator',phone:''}],next:1001});
let remoteApplying=false, lastRemote='', lastLocalWrite=0, writeQueue=Promise.resolve(), remoteVersion=0, pendingWrites=0;
let db=blankDb();
try{
 const r=await fetch('/api/shared-data',{headers:authHeaders});
 if(r.status===401){sessionStorage.removeItem('nitroPosPassword');location.reload();return}
 if(!r.ok)throw new Error('Shared server unavailable');
 const payload=await r.json();
 if(payload.data){db=payload.data;remoteVersion=Number(payload.version)||1;lastRemote=JSON.stringify(db)}
 else {db=JSON.parse(localStorage.nitrocafepos||localStorage.jprpos||'null')||blankDb()}
}catch(e){document.body.innerHTML='<main style="padding:30px;font:16px Arial">Cannot connect to the shared POS server. Check your internet connection and hosting setup, then reload.</main>';return}

if(!db.settings)db.settings={name:'NITRO CAF\u00C9',address:'',phone:'',tax:0};
if(/jpr|food cart/i.test(db.settings.name||''))db.settings.name='NITRO CAF\u00C9';
if((Number(db.menuVersion)||0)<3){
 const oldMenu=db.menu||[];
 db.menu=menuSeed.map((x,i)=>{const old=oldMenu.find(m=>String(m.name).toLowerCase()===x[0].toLowerCase());return {id:old?.id||i+1,name:x[0],price:x[1],category:x[2],emoji:'',photo:x[3],stock:old?.stock??50}});
 db.menuVersion=3;
}
db.menu.forEach(m=>{m.emoji='';if(!m.photo)m.photo=photoFor(m.name,m.category)});
localStorage.nitrocafepos=JSON.stringify(db);

let settingsUnlocked=false,pendingSettingsToken='';let cart=[],payment='Cash',orderType='Takeaway',page='dashboard',reportDate='',kitchenDate='',dashboardDate='',salesDate='',expensesDate='',cancelledDate='';function save(){
 const snapshot=JSON.stringify(db);localStorage.nitrocafepos=snapshot;
 if(remoteApplying)return Promise.resolve(true);
 const settingsToken=pendingSettingsToken;pendingSettingsToken='';
 lastLocalWrite=Date.now();pendingWrites++;
 const task=writeQueue.then(async()=>{
  const r=await fetch('/api/shared-data',{method:'PUT',headers:{...authHeaders,...(settingsToken?{'x-settings-otp-token':settingsToken}:{})},body:JSON.stringify({data:JSON.parse(snapshot),expectedVersion:remoteVersion})});
  if(r.status===401){sessionStorage.removeItem('nitroPosPassword');location.reload();throw new Error('POS login expired.');}
  const result=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(r.status===409?'Another device changed the POS data. Refresh before saving again.':(result.error||'Server sync failed.'));
  if(result.ok!==true||!Number.isSafeInteger(Number(result.version)))throw new Error('Server did not confirm the save. Please retry.');
  remoteVersion=Number(result.version);
  lastRemote=JSON.stringify(result.data||JSON.parse(snapshot));
  return true;
 });
 writeQueue=task.catch(()=>{});
 return task.catch(e=>{if(typeof toast==='function')toast(e.message||'Server sync failed. Check internet connection.');return false})
  .finally(()=>{pendingWrites=Math.max(0,pendingWrites-1)});
}if(lastRemote && JSON.stringify(db)!==lastRemote)save();function toast(t){$('#toast').textContent=t;$('#toast').classList.add('show');setTimeout(()=>$('#toast').classList.remove('show'),2800)}async function requestSettingsOtp(){
 try{
  const r=await fetch('/api/settings/request-otp',{method:'POST',headers:authHeaders});
  const d=await r.json().catch(()=>({}));
  if(!r.ok){toast(d.error||'Could not send OTP');return null}
  const otp=prompt('Enter the 6-digit OTP sent to owner email');
  if(!otp)return null;
  const v=await fetch('/api/settings/verify-otp',{method:'POST',headers:authHeaders,body:JSON.stringify({otp:otp.trim()})});
  const result=await v.json().catch(()=>({}));
  if(!v.ok){toast(result.error||'OTP verification failed');return null}
  return result.settingsToken;
 }catch(e){toast('OTP request failed. Check connection.');return null}
}
async function go(p){if(p==='settings'&&!settingsUnlocked){if(!confirm('Security Warning: Opening Restaurant Settings requires Owner Email OTP verification. Continue?'))return;const token=await requestSettingsOtp();if(!token)return;settingsUnlocked=true}if(p!=='settings')settingsUnlocked=false;page=p;document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===p));$('#pageTitle').textContent=({dashboard:'Dashboard',pos:'POS / Billing',kitchen:'Kitchen Order Management',menu:'Menu Management',inventory:'Inventory & Stock',ingredients:'Ingredient Stock',customers:'Customer Management',reports:'Sales Reports',sales:'Sales Management',expenses:'Expense Management',staff:'Staff & Roles',settings:'Restaurant Settings',cancelled:'Cancelled Bills'})[p];render()};$('#nav').addEventListener('click',e=>{let b=e.target.closest('[data-page]');if(b)go(b.dataset.page)});
function localDateKey(value){const d=new Date(value);if(isNaN(d.getTime()))return '';const year=d.getFullYear();const month=String(d.getMonth()+1).padStart(2,'0');const day=String(d.getDate()).padStart(2,'0');return `${year}-${month}-${day}`}
function today(){return localDateKey(new Date())}
function todayOrders(){return db.orders.filter(o=>localDateKey(o.date)===today()&&(o.status||'').toLowerCase()!=='cancelled'&&!o.cancelledAt)}
function sum(a){return a.reduce((s,x)=>s+Number(x.total||0),0)}function table(headers,rows){return `<div class="tablewrap"><table><thead><tr>${headers.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows||`<tr><td colspan="${headers.length}" class="empty">No records yet</td></tr>`}</tbody></table></div>`}
function setDashboardDate(value){dashboardDate=value||today();render()}
function dashboard(){const selectedDate=dashboardDate||today();const selectedOrders=db.orders.filter(o=>localDateKey(o.date)===selectedDate&&(o.status||'').toLowerCase()!=='cancelled'&&!o.cancelledAt);const pending=selectedOrders.filter(o=>o.status!=='Completed').length;return `<section class="panel"><div class="section-head"><div><h2>Dashboard Date</h2><small>View sales and orders for any date</small></div><input type="date" value="${selectedDate}" onchange="setDashboardDate(this.value)"></div></section><div class="grid stats"><div class="card stat"><label>Net Sales</label><strong>${money(sum(selectedOrders))}</strong><em>${selectedOrders.length} orders on selected date</em></div><div class="card stat"><label>Total Orders</label><strong>${selectedOrders.length}</strong><em>Orders on selected date</em></div><div class="card stat"><label>Kitchen Pending</label><strong>${pending}</strong><em>Needs preparation / pickup</em></div><div class="card stat"><label>Menu Items</label><strong>${db.menu.length}</strong><em>${db.menu.filter(i=>i.stock<=5).length} low-stock items</em></div></div><div class="grid cols"><section class="panel"><div class="section-head"><h2>Orders on Selected Date</h2><button class="btn" onclick="go('reports')">View reports</button></div>${table(['Order / Bill','Customer','Type','Status','Total'],selectedOrders.slice(-8).reverse().map(o=>`<tr><td><b>${esc(o.bill)}</b><br><small>${esc(o.time)}</small></td><td>${esc(o.customer||'Walk-in')}</td><td>${esc(o.type)}</td><td><span class="badge ${o.status==='Food Ready'||o.status==='Completed'?'green':''}">${esc(o.status)}</span></td><td><b>${money(o.total)}</b></td></tr>`).join(''))}</section><section class="panel"><div class="section-head"><h2>Quick Actions</h2></div><div class="grid"><button class="primary wide" onclick="go('pos')">Create new order</button><button class="btn wide" onclick="go('kitchen')">Open kitchen board</button><button class="btn wide" onclick="go('menu')">Manage menu items</button><button class="btn wide" onclick="go('inventory')">Check inventory</button></div></section></div>`}function pos(){return `<div class="pos-layout"><section class="panel"><div class="section-head"><h2>Menu</h2><input id="menuSearch" style="max-width:220px" placeholder="Search items\u2026" oninput="renderMenuCards()"></div><div class="pillnav"><button onclick="setCat('All')">All</button>${[...new Set(db.menu.map(x=>x.category))].map(c=>`<button onclick="setCat('${esc(c)}')">${esc(c)}</button>`).join('')}</div><div class="menu-grid" id="menuCards"></div></section><section class="panel"><div class="section-head"><h2>Current Order</h2><button class="btn" onclick="cart=[];render()">Clear</button></div><div class="formgrid"><div class="field"><label>Customer name</label><input id="custName" placeholder="Walk-in customer"></div><div class="field"><label>WhatsApp / Mobile</label><input id="custPhone" placeholder="10-digit number"></div><div class="field"><label>Order type</label><select id="orderType"><option>Takeaway</option><option>Dine-in</option><option>Delivery</option></select></div><div class="field"><label>Table (if dine-in)</label><input id="tableNo" placeholder="Table 1"></div></div><div id="cartLines" style="margin-top:12px"></div><div class="field"><label>Discount (\u20B9)</label><input id="discount" type="number" min="0" value="0" oninput="updateCart()"></div><div class="field"><label>Tax % (set in Settings)</label><input disabled value="${Number(db.settings.tax)||0}%"></div><div class="total"><span>Total</span><span id="cartTotal">\u20B90.00</span></div><div class="field"><label>Payment method</label><select id="payMethod"><option>Cash</option><option>UPI</option><option>Card</option><option>Online</option><option>Unpaid</option></select></div><button class="primary wide" style="margin-top:14px" onclick="checkout()">Complete Payment & Save Order</button><small>After saving, use the order in Kitchen to mark it Food Ready.</small></section></div>`}
let category='All';function setCat(c){category=c;renderMenuCards()}function photoFor(name,category){const n=(name+' '+category).toLowerCase();if(n.includes('burger'))return 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=700&q=85';if(n.includes('coffee')||n.includes('drink'))return 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=700&q=85';if(n.includes('fries'))return 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=700&q=85';if(n.includes('momo'))return 'https://images.unsplash.com/photo-1625220194771-7eb9753b6b3f?auto=format&fit=crop&w=700&q=85';if(n.includes('roll'))return 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=700&q=85';return 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=700&q=85'}function renderMenuCards() {
  let q = ($('#menuSearch')?.value || '').toLowerCase();
  $('#menuCards').innerHTML = db.menu
    .filter(m => (category === 'All' || m.category === category) && m.name.toLowerCase().includes(q))
    .map(m => {
      const menuSoldOut = Number(m.stock) <= 0; const soldOut = menuSoldOut;
      return `<button class="food" ${soldOut ? 'disabled' : ''} onclick="addCart(${m.id})">
        <img class="food-photo" src="${esc(m.photo || photoFor(m.name, m.category))}" alt="${esc(m.name)}" loading="lazy" onerror="this.onerror=null;this.src='food-placeholder.svg'">
        <b>${esc(m.name)}</b><small>${esc(m.category)}</small>
        <p><span>${money(m.price)}</span>${menuSoldOut ? 'SOLD OUT' : ingredientOut ? 'OUT OF STOCK' : ''}</p>
      </button>`;
    }).join('') || '<p class="empty">No menu items</p>';
  updateCart();
}
function updateCart() {
  const root = $('#cartLines');
  if (!root) return;

  root.innerHTML = cart.map(i => `
    <div class="cart-line">
      <span>${esc(i.name)} x ${i.qty}</span>
      <div>
        <button onclick="changeQty(${i.id},-1)">-</button>
        <b>${i.qty}</b>
        <button onclick="changeQty(${i.id},1)">+</button>
        <strong>${money(i.price * i.qty)}</strong>
      </div>
    </div>
  `).join('') || '<p class="empty">Cart is empty</p>';

  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const discount = Math.min(subtotal, Math.max(0, Number($('#discount')?.value) || 0));
  const tax = (subtotal - discount) * (Number(db.settings.tax) || 0) / 100;

  $('#cartTotal').textContent = money(subtotal - discount + tax);
}

function changeQty(id, delta) {
  const item = cart.find(i => i.id === id);
  if (!item) return;

  const menuItem = db.menu.find(i => i.id === id);
  const nextQty = item.qty + delta;

  if (nextQty > 0 && (!menuItem || nextQty > Number(menuItem.stock || 0))) {
    return toast(`Only ${menuItem?.stock || 0} available`);
  }


  item.qty = nextQty;
  cart = cart.filter(i => i.qty > 0);
  updateCart();
}
function renderMenuCards() {
  let q = ($('#menuSearch')?.value || '').toLowerCase();

  $('#menuCards').innerHTML = db.menu
    .filter(m =>
      (category === 'All' || m.category === category) &&
      m.name.toLowerCase().includes(q)
    )
    .map(m => {
      const menuSoldOut = Number(m.stock) <= 0; const soldOut = menuSoldOut;

      return `
        <button
          class="food"
          ${soldOut ? 'disabled' : `onclick="addCart(${m.id})"`}
          style="${soldOut ? 'opacity:.55;cursor:not-allowed' : ''}"
        >
          <img class="food-photo"
            src="${esc(m.photo || photoFor(m.name, m.category))}"
            alt="${esc(m.name)}"
            loading="lazy"
            onerror="this.onerror=null;this.src='food-placeholder.svg'">
          <b>${esc(m.name)}</b>
          <small>${esc(m.category)}</small>
          <p>
            <span>${money(m.price)}</span>
            ${soldOut
              ? menuSoldOut ? '<strong style="color:#dc2626">SOLD OUT</strong>' : '<strong style="color:#dc2626">OUT OF STOCK</strong>'
              : ''}
          </p>
        </button>`;
    }).join('') || '<p class="empty">No menu items</p>';

  updateCart();
}
function ingredientStockCheck(menuItem, quantity=1){
  const recipe=Array.isArray(menuItem.recipe)?menuItem.recipe:[];
  const requiredByIngredient=new Map();
  for(const part of recipe){
    const key=String(part.ingredientId);
    const required=Number(part.qty||0)*quantity;
    if(!Number.isFinite(required)||required<=0)return {ok:false,message:'Invalid recipe quantity'};
    requiredByIngredient.set(key,(requiredByIngredient.get(key)||0)+required);
  }
  for(const [id,required] of requiredByIngredient){
    const ingredient=(db.ingredients||[]).find(x=>String(x.id)===id);
    if(!ingredient)return {ok:false,message:'Recipe ingredient missing'};
    if(required>Number(ingredient.stock||0))
      return {ok:false,message:ingredient.name+' stock insufficient'};
  }
  return {ok:true};
}
function addCart(id) {
  const m = db.menu.find(x => x.id === id);
  if (!m) return;

  const f = cart.find(x => x.id === id);
  const alreadyInCart = f ? f.qty : 0;
  const available = Number(m.stock) || 0;

  if (available <= 0) {
    return toast(`${m.name} is SOLD OUT`);
  }

  if (alreadyInCart + 1 > available) {
    return toast(`Only ${available} ${m.name} available`);
  }


  if (f) f.qty++;
  else cart.push({ ...m, qty: 1 });

  updateCart();
}
async function checkout() {
  if (!cart.length) {
    return toast('Add at least one menu item.');
  }

  const name = $('#custName').value.trim();
  const phone = $('#custPhone').value.replace(/\D/g, '');
  const type = $('#orderType').value;
  const tableNo = $('#tableNo').value.trim();
  const pay = $('#payMethod').value;

  const sub = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const discount = Math.min(
    sub,
    Math.max(0, Number($('#discount').value) || 0)
  );
  const tax = (sub - discount) *
    (Number(db.settings.tax) || 0) / 100;

  const o = {
    id: Date.now(),
    bill: `NITRO-${db.next}`,
    date: new Date().toISOString(),
    time: new Date().toLocaleTimeString(),
    customer: name,
    phone,
    type,
    tableNo,
    payment: pay,
    items: cart.map(i => ({ ...i })),
    subtotal: sub,
    discount,
    tax,
    total: sub - discount + tax,
    status: 'New',
    whatsappConsent: false
  };

  try {
    const response = await fetch('/api/checkout', {
      method: 'POST',
      headers: {
        ...authHeaders,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ order: o })
    });

    const result = await response.json();

    if (!response.ok || !result.ok || !result.data) {
      return alert(
        result.error || 'Order could not be saved. Please try again.'
      );
    }

    db = result.data;
    remoteVersion = Number(result.version) || remoteVersion;

    const snapshot = JSON.stringify(db);
    localStorage.nitrocafepos = snapshot;
    lastRemote = snapshot;

    cart = [];
    render();
    toast(`Order ${o.bill} saved`);

    if (confirm(`Order ${o.bill} saved. Print receipt now?`)) {
      printBill(o.id);
    }

    if (
      o.phone &&
      o.payment !== 'Unpaid' &&
      confirm('Payment recorded. Has the customer agreed to receive the bill on WhatsApp? Send bill now?')
    ) {
      sendBill(o.id);
    }
  } catch (error) {
    console.error(error);
    alert('Connection error. Please check your internet and try again.');
  }
}
function setKitchenDate(value){kitchenDate=value||today();render()}
function kitchen(){
const selectedDate=kitchenDate||today();
const dayOrders=db.orders.filter(o=>localDateKey(o.date)===selectedDate);
const active=dayOrders.filter(o=>(o.status||'').toLowerCase()!=='cancelled'&&!o.cancelledAt&&o.status!=='Completed').slice().reverse();
return `<section class="panel"><div class="section-head"><div><h2>Kitchen Management</h2><small>Choose a date to view orders</small></div><input type="date" value="${selectedDate}" onchange="setKitchenDate(this.value)"></div></section>

<h3>Active Orders (${active.length})</h3>
<div class="grid kitchen-grid">${active.map(o=>`<article class="panel order-card"><div class="section-head"><div><h3>${esc(o.bill)}</h3><small>${esc(o.time)} - ${esc(o.type)} ${o.tableNo?'- '+esc(o.tableNo):''}</small></div><span class="badge ${o.status==='Food Ready'?'green':''}">${esc(o.status)}</span></div><p><b>${esc(o.customer||'Walk-in')}</b> ${o.phone?'- '+esc(o.phone):''}</p><ul>${o.items.map(i=>`<li>${i.qty} x ${esc(i.name)}</li>`).join('')}</ul><div class="total"><span>Total</span><span>${money(o.total)}</span></div><div class="actions">${o.status==='New'?`<button class="btn" onclick="setStatus(${o.id},'Preparing')">Start preparing</button>`:''}${o.status==='Preparing'?`<button class="primary" onclick="foodReady(${o.id})">Food Ready + WhatsApp</button>`:''}${o.status==='Food Ready'?`<button class="btn" onclick="setStatus(${o.id},'Completed')">Mark picked up</button>`:''}<button class="btn" onclick="printBill(${o.id})">Receipt</button></div></article>`).join('')||'<div class="panel empty">No active kitchen orders for this date.</div>'}</div>
</section>`;
}function setStatus(id,s){let o=db.orders.find(x=>x.id===id);if(o){o.status=s;save();render()}}async function sendBill(id){let o=db.orders.find(x=>x.id===id);if(!o||!o.phone)return toast('Customer mobile number is missing.');if(!confirm('Confirm customer consent to receive this bill on WhatsApp?'))return;try{let r=await fetch('/api/whatsapp/send-bill',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({phone:o.phone,customerName:o.customer||'Customer',billNo:o.bill,total:o.total,shopName:db.settings.name,consent:true})});let d=await r.json();if(!r.ok)throw Error(d.error||'WhatsApp not configured');toast('Bill message accepted by WhatsApp API.')}catch(e){toast('Bill not sent by API: '+e.message);if(confirm('Open WhatsApp with bill summary instead?'))window.open('https://wa.me/'+o.phone.replace(/\D/g,'')+'?text='+encodeURIComponent(`Bill ${o.bill} from ${db.settings.name}. Total ${money(o.total)}. Payment: ${o.payment}. Thank you!`),'_blank')}}async function foodReady(id){let o=db.orders.find(x=>x.id===id);if(!o)return;o.status='Food Ready';save();render();if(!o.phone){toast('Food marked ready. No customer phone number saved.');return}if(!confirm('Send Food Ready WhatsApp message to '+o.phone+'?'))return;try{let r=await fetch('/api/whatsapp/food-ready',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({phone:o.phone,customerName:o.customer||'Customer',billNo:o.bill,shopName:db.settings.name,consent:true})});let d=await r.json();if(!r.ok)throw Error(d.error||'WhatsApp not configured');toast('Food Ready message accepted by WhatsApp API.')}catch(e){toast('Food marked ready; WhatsApp not sent: '+e.message);if(confirm('API unavailable. Open WhatsApp with a pre-filled message?'))window.open('https://wa.me/'+o.phone.replace(/\D/g,'')+'?text='+encodeURIComponent(`Hi ${o.customer||'Customer'}, your order ${o.bill} from ${db.settings.name} is ready! Please collect it. Thank you.`),'_blank')}}
function menuPage(){return `<section class="panel"><div class="section-head"><div><h2>Menu Items (${db.menu.length})</h2><small>Add, edit, upload photos or remove menu items</small></div><button class="primary" onclick="openMenuEditor()">+ Add item</button></div><div class="row menu-tools"><input id="manageMenuSearch" placeholder="Search menu items\u2026" oninput="filterManageMenu()" style="max-width:320px"><select id="manageMenuCategory" onchange="filterManageMenu()" style="max-width:220px"><option value="All">All categories</option>${[...new Set(db.menu.map(m=>m.category))].map(c=>`<option>${esc(c)}</option>`).join('')}</select></div><div id="manageMenuTable">${menuTable()}</div></section><div id="menuEditorRoot"></div>`}
function menuTable(list=db.menu){return table(['Photo','Item','Category','Price','Stock','Actions'],list.map(m=>`<tr><td><img class="mini-food-photo" src="${esc(m.photo||'food-placeholder.svg')}" alt="${esc(m.name)}" onerror="this.onerror=null;this.src='food-placeholder.svg'"></td><td><b>${esc(m.name)}</b></td><td>${esc(m.category)}</td><td>${money(m.price)}</td><td>${Number(m.stock)||0}</td><td><div class="actions"><button class="btn" onclick="editMenu(${m.id})">Edit</button><button class="btn danger" onclick="deleteMenu(${m.id})">Delete</button></div></td></tr>`).join(''))}
function filterManageMenu(){let q=($('#manageMenuSearch')?.value||'').toLowerCase(),c=$('#manageMenuCategory')?.value||'All';$('#manageMenuTable').innerHTML=menuTable(db.menu.filter(m=>(c==='All'||m.category===c)&&m.name.toLowerCase().includes(q)))}
function openMenuEditor(existing){let m=existing||null;$('#menuEditorRoot').innerHTML=`<div class="editor-backdrop" onclick="if(event.target===this)closeMenuEditor()"><section class="editor-panel"><div class="section-head"><div><h2>${m?'Edit menu item':'Add new menu item'}</h2><small>Update item details and food photo</small></div><button class="btn" onclick="closeMenuEditor()">x</button></div><form id="menuEditorForm" onsubmit="saveMenuEditor(event,${m?m.id:'null'})"><div class="formgrid"><div class="field"><label>Item name *</label><input id="edName" required maxlength="90" value="${esc(m?.name||'')}"></div><div class="field"><label>Price (\u20B9) *</label><input id="edPrice" type="number" required min="0" step=".01" value="${m?.price??''}"></div><div class="field"><label>Category *</label><input id="edCategory" list="menuCategories" required value="${esc(m?.category||'Hotdogs')}"><datalist id="menuCategories">${[...new Set([...db.menu.map(x=>x.category),'Hotdogs','Fries','Wings','Burgers','Juices','Ice Tea','Boba','Hot Drinks','Momos','Combo Offers','Sides'])].map(c=>`<option value="${esc(c)}">`).join('')}</datalist></div><div class="field"><label>Stock quantity</label><input id="edStock" type="number" min="0" step="1" value="${m?.stock??50}"></div></div><div class="field" style="margin-top:12px"><label>Photo URL (paste a direct image URL)</label><input id="edPhotoUrl" type="text" placeholder="https://\u2026" value="${esc(m?.photo||'')}" oninput="previewMenuPhoto(this.value)"></div><div class="field" style="margin-top:12px"><label>Or upload photo from your device</label><input id="edPhotoFile" type="file" accept="image/*" onchange="uploadMenuPhoto(this)"><small>Image will be resized and saved in this browser.</small></div><img id="edPhotoPreview" class="editor-preview" src="${esc(m?.photo||'food-placeholder.svg')}" alt="Food photo preview" onerror="this.src='food-placeholder.svg'"><input type="hidden" id="edPhotoData" value=""><div class="actions" style="margin-top:16px;justify-content:flex-end"><button type="button" class="btn" onclick="closeMenuEditor()">Cancel</button><button type="submit" class="primary">Save menu item</button></div></form></section></div>`}
function previewMenuPhoto(url){if(url&&/^https?:\/\//i.test(url)){$('#edPhotoPreview').src=url;$('#edPhotoData').value=''}}
function uploadMenuPhoto(input){let file=input.files?.[0];if(!file)return;if(!file.type.startsWith('image/'))return toast('Please choose an image file.');let reader=new FileReader();reader.onload=()=>{let img=new Image();img.onload=()=>{let scale=Math.min(1,1100/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);let data=canvas.toDataURL('image/jpeg',.78);$('#edPhotoData').value=data;$('#edPhotoPreview').src=data;$('#edPhotoUrl').value=''};img.onerror=()=>toast('Could not read this image.');img.src=reader.result};reader.readAsDataURL(file)}
async function saveMenuEditor(e,id){
 e.preventDefault();
 let name=$('#edName').value.trim(),price=Number($('#edPrice').value),category=$('#edCategory').value.trim(),stock=Math.max(0,Number($('#edStock').value)||0);
 if(!name||!category||!Number.isFinite(price)||price<0)return toast('Please enter a valid name, category and price.');
 let old=id===null?null:db.menu.find(x=>x.id===id);
 let previous=old?{...old}:null;
 let photo=$('#edPhotoData').value||$('#edPhotoUrl').value.trim()||(old?.photo||'');
 if(old)Object.assign(old,{name,price,category,stock,photo});
 else db.menu.push({id:Date.now(),name,price,category,stock,photo,emoji:''});
 const saved=await save();
 if(!saved){
  if(old)Object.assign(old,previous);
  else db.menu=db.menu.filter(x=>x.name!==name||Number(x.price)!==price||Number(x.stock)!==stock);
  render();return;
 }
 closeMenuEditor();render();toast(old?'Menu item updated and synced':'Menu item added and synced');
}
function closeMenuEditor(){$('#menuEditorRoot').innerHTML=''}
function addMenu(existing){openMenuEditor(existing||null)}function editMenu(id){addMenu(db.menu.find(m=>m.id===id))}async function deleteMenu(id) {
  const m = db.menu.find(x => String(x.id) === String(id));
  if (!m) return toast('Menu item not found.');

  if (!confirm(`Delete "${m.name}" from the menu? Existing bills will remain unchanged. Owner email OTP is required.`)) return;

  try {
    const request = await fetch('/api/menu/delete/request-otp', {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId: String(m.id) })
    });

    const requestData = await request.json();
    if (!request.ok) return alert(requestData.error || 'Could not send OTP.');

    alert('Product deletion OTP sent to owner email.');
    const otp = prompt('Enter the 6-digit OTP sent to owner email:');
    if (!otp) return;

    const verify = await fetch('/api/menu/delete/verify-otp', {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId: String(m.id), otp: otp.trim() })
    });

    const result = await verify.json();
    if (!verify.ok) return alert(result.error || 'OTP verification failed.');

    const latest = await fetch('/api/shared-data', { headers: authHeaders });
    const latestData = await latest.json();

    if (!latest.ok || !latestData.data) {
      return alert('Product deleted, but refresh failed. Reload the POS.');
    }

    db = latestData.data;
    remoteVersion = Number(latestData.version) || remoteVersion;
    lastRemote = JSON.stringify(db);
    localStorage.nitrocafepos = lastRemote;

    render();
    toast('Menu item deleted successfully.');
  } catch (error) {
    console.error(error);
    alert('Could not complete product deletion. Check your connection.');
  }
}
let ingredientReportStart = '';
let ingredientReportEnd = '';

function setIngredientReportDates(){
  const start=document.getElementById('ingredientReportStart')?.value||'';
  const end=document.getElementById('ingredientReportEnd')?.value||'';
  if(!start||!end||start>end)return toast('Select a valid date range');
  ingredientReportStart=start;
  ingredientReportEnd=end;
  render();
}
function downloadIngredientReport(){
  const start=document.getElementById('ingredientReportStart')?.value||ingredientReportStart||today();
  const end=document.getElementById('ingredientReportEnd')?.value||ingredientReportEnd||today();
  if(!start||!end||start>end)return toast('Select a valid date range');
  const password=sessionStorage.getItem('nitroPosPassword')||'';
  fetch('/api/ingredient-report.xlsx?start='+encodeURIComponent(start)+'&end='+encodeURIComponent(end),{headers:{'x-pos-password':password}})
    .then(async response=>{if(!response.ok){let d={};try{d=await response.json()}catch{}throw new Error(d.error||'Excel export failed')}return response.blob()})
    .then(blob=>{const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='ingredient-report-'+start+'-to-'+end+'.xlsx';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url)})
    .catch(error=>toast(error.message||'Excel export failed'));
}
function ingredientsPage(){
  if(!Array.isArray(db.ingredients))db.ingredients=[];
  if(!Array.isArray(db.ingredientLedger))db.ingredientLedger=[];
  const start=ingredientReportStart||today();
  const end=ingredientReportEnd||today();
  const ledger=db.ingredientLedger||[];
  const inRange=x=>{const d=String(x.date||'').slice(0,10);return d>=start&&d<=end};
  const rows=db.ingredients.filter(i=>!i.archived).map(i=>`<tr><td>${esc(i.name)}</td><td>${esc(i.unit)}</td><td>${Number(i.stock||0)}</td><td><button class="btn" onclick="editIngredient(${i.id})">Edit</button> <button class="btn" onclick="ingredientPurchase(${i.id})">Purchase</button></td><td><button class="btn" onclick="deleteIngredient(${i.id})">Delete</button></td></tr>`).join('');
  const recipes=(db.menu||[]).map(m=>{const r=Array.isArray(m.recipe)?m.recipe:[];const names=r.map(x=>{const i=(db.ingredients||[]).find(y=>y.id===x.ingredientId);return i?esc(i.name)+` (${x.qty} ${esc(i.unit)})`:''}).filter(Boolean).join(', ');return `<tr><td>${esc(m.name)}</td><td>${names||'Not set'}</td><td><button class="btn" onclick="editIngredientRecipe(${m.id})">Set Recipe</button> <button class="btn" onclick="editIngredientRecipe(${m.id})">Edit</button> ${r.length?`<button class="btn" onclick="deleteIngredientRecipe(${m.id})">Delete</button>`:''}</td></tr>`}).join('');
  const days=[];const cursor=new Date(start+'T00:00:00Z');const last=new Date(end+'T00:00:00Z');
  while(cursor<=last&&days.length<366){days.push(cursor.toISOString().slice(0,10));cursor.setUTCDate(cursor.getUTCDate()+1)}
  const daily=[];
  for(const i of db.ingredients){
    const relevant=ledger.filter(x=>String(x.ingredientId)===String(i.id)&&String(x.date||'').slice(0,10)>=start);
    let balance=Number(i.stock||0)-relevant.reduce((sum,x)=>{const t=String(x.type||'').toLowerCase(),q=Number(x.qty||0);return sum+(t.includes('usage')?-q:(t.includes('purchase')||t.includes('opening')||t.includes('reversal'))?q:0)},0);
    for(const day of days){
      const entries=relevant.filter(x=>String(x.date||'').slice(0,10)===day);
      const sum=word=>entries.filter(x=>String(x.type||'').toLowerCase().includes(word)).reduce((a,x)=>a+Number(x.qty||0),0);
      const opening=balance,openingAdded=sum('opening'),purchases=sum('purchase'),usage=sum('usage'),reversals=sum('reversal');
      balance=opening+openingAdded+purchases-usage+reversals;
      daily.push(`<tr><td>${day}</td><td>${esc(i.name)}</td><td>${esc(i.unit)}</td><td>${opening}</td><td>${openingAdded}</td><td>${purchases}</td><td>${usage}</td><td>${reversals}</td><td>${balance}</td></tr>`);
    }
  }
  const history=ledger.filter(inRange).slice().reverse().map(x=>`<tr><td>${esc(x.date?new Date(x.date).toLocaleString():'')}</td><td>${esc(x.name||'')}</td><td>${esc(x.type||'')}</td><td>${Number(x.qty||0)} ${esc(x.unit||'')}</td><td>${esc(x.note||'')}</td><td>${String(x.type||'').toLowerCase()==='purchase'?`<button class="btn" onclick="deleteIngredientPurchase(${x.id})">Delete</button>`:'-'}</td></tr>`).join('');
  return `<section class="panel"><div class="section-head"><h2>Ingredient Stock</h2><button class="primary" onclick="addIngredient()">+ Add Ingredient</button></div><div class="table-wrap">${table(['Ingredient','Unit','Available Stock','Purchase','Delete'],rows||'<tr><td colspan="5">No ingredients added yet.</td></tr>')}</div></section><section class="panel"><h2>Menu Item Recipes</h2><div class="table-wrap">${table(['Menu Item','Recipe','Action'],recipes||'<tr><td colspan="3">No menu items available.</td></tr>')}</div></section><section class="panel"><h2>Ingredient Daily Report</h2><div class="section-head"><label>From <input id="ingredientReportStart" type="date" value="${start}"></label><label>To <input id="ingredientReportEnd" type="date" value="${end}"></label><button class="btn" onclick="setIngredientReportDates()">Apply Dates</button><button class="primary" onclick="downloadIngredientReport()">Download Excel</button></div><div class="table-wrap">${table(['Date','Ingredient','Unit','Opening','Opening Added','Purchases','Usage','Cancellation Reversal','Closing'],daily.join('')||'<tr><td colspan="9">No report data.</td></tr>')}</div></section><section class="panel"><h2>Ingredient Stock History</h2><div class="table-wrap">${table(['Date','Ingredient','Type','Quantity','Supplier / Note','Action'],history||'<tr><td colspan="6">No stock history in this date range.</td></tr>')}</div></section>`;
}
function addIngredient(){
  if(!Array.isArray(db.ingredients))db.ingredients=[];
  if(!Array.isArray(db.ingredientLedger))db.ingredientLedger=[];
  const name=prompt('Ingredient name:');if(!name||!name.trim())return;
  const units=['Piece','Pack','Bottle','Kg','Gram','Litre','Millilitre'];
  const choice=prompt('Select Unit:\n1. Piece\n2. Pack\n3. Bottle\n4. Kg\n5. Gram\n6. Litre\n7. Millilitre','4');
  if(choice===null)return;
  const unit=units[Number(choice)-1];
  if(!unit||!(/^[1-7]$/.test(choice.trim())))return toast('Select a valid unit (1-7)');
  const stock=Number(prompt('Opening stock quantity:','0'));if(!Number.isFinite(stock)||stock<0)return toast('Enter a valid quantity');
  const id=Date.now();
  db.ingredients.push({id,name:name.trim(),unit:unit.trim(),stock});
  if(stock>0)db.ingredientLedger.push({id:Date.now()+1,ingredientId:id,name:name.trim(),type:'Opening Stock',qty:stock,unit:unit.trim(),date:new Date().toISOString(),note:'Opening balance'});
  save();render();
}
function editIngredient(id){
  const item=(db.ingredients||[]).find(i=>String(i.id)===String(id));
  if(!item||item.archived)return;
  const name=prompt('Ingredient name:',item.name);
  if(name===null||!name.trim())return;
  const units=['Piece','Pack','Bottle','Kg','Gram','Litre','Millilitre'];
  const current=units.indexOf(item.unit);
  const choice=prompt('Select Unit:\n1. Piece\n2. Pack\n3. Bottle\n4. Kg\n5. Gram\n6. Litre\n7. Millilitre',String(current>=0?current+1:1));
  if(choice===null)return;
  const unit=units[Number(choice)-1];
  if(!unit||!/^[1-7]$/.test(choice.trim()))return toast('Select a valid unit (1-7)');
  const stock=Number(prompt('Available stock quantity:',String(item.stock||0)));
  if(!Number.isFinite(stock)||stock<0)return toast('Enter a valid quantity');
  const oldName=item.name,oldUnit=item.unit;
  item.name=name.trim();item.unit=unit;item.stock=stock;
  (db.ingredientLedger||[]).forEach(x=>{
    if(String(x.ingredientId)===String(id)){
      if(x.name===oldName)x.name=item.name;
      if(x.unit===oldUnit)x.unit=item.unit;
    }
  });
  save();render();toast('Ingredient updated.');
}function deleteIngredient(id){
  const item=(db.ingredients||[]).find(i=>i.id===id);
  if(!item||item.archived)return;
  if(!confirm('Delete '+item.name+'? Its old stock history will be preserved and its recipe mapping will be removed.'))return;
  item.archived=true;
  (db.menu||[]).forEach(m=>{
    if(Array.isArray(m.recipe))m.recipe=m.recipe.filter(r=>String(r.ingredientId)!==String(id));
  });
  save();render();toast('Ingredient deleted. Previous history preserved.');
}
function deleteIngredientPurchase(ledgerId){
  const ledger=db.ingredientLedger||[];
  const index=ledger.findIndex(x=>String(x.id)===String(ledgerId)&&String(x.type||'').toLowerCase()==='purchase');
  if(index<0)return;
  const entry=ledger[index];
  const item=(db.ingredients||[]).find(i=>String(i.id)===String(entry.ingredientId));
  if(!item)return toast('Ingredient not found. Purchase cannot be deleted.');
  const qty=Number(entry.qty||0);
  if(!Number.isFinite(qty)||qty<=0)return toast('Invalid purchase quantity.');
  if(Number(item.stock||0)<qty)return toast('Not enough available stock to reverse this purchase.');
  if(!confirm('Delete this purchase of '+qty+' '+(entry.unit||item.unit)+' for '+(entry.name||item.name)+'? Available stock will be reduced.'))return;
  item.stock=Number(item.stock||0)-qty;
  ledger.splice(index,1);
  save();render();toast('Purchase deleted and stock updated.');
}
function deleteIngredientRecipe(menuId){
  const menu=(db.menu||[]).find(m=>m.id===menuId);
  if(!menu||!Array.isArray(menu.recipe)||!menu.recipe.length)return;
  if(!confirm('Delete recipe for '+menu.name+'? The menu item and past bills will remain unchanged.'))return;
  menu.recipe=[];
  save();render();toast('Recipe deleted. Menu item preserved.');
}
function editIngredientRecipe(menuId){
  const menu=(db.menu||[]).find(m=>String(m.id)===String(menuId));if(!menu)return;
  const ingredients=(db.ingredients||[]).filter(i=>!i.archived);
  if(!ingredients.length)return toast('Add ingredients first');
  const recipe=[];
  while(true){
    const choices=ingredients.map((i,index)=>(index+1)+'. '+i.name+' ('+i.unit+')').join('\n');
    const raw=prompt('Enter ingredient NUMBER. Leave blank to finish:\n'+choices,'');
    if(raw===null)return;
    if(!raw.trim())break;
    if(!/^\d+$/.test(raw.trim())){alert('Enter a valid ingredient number.');continue}
    const ingredient=ingredients[Number(raw.trim())-1];
    if(!ingredient){alert('Ingredient number not found.');continue}
    if(recipe.some(r=>String(r.ingredientId)===String(ingredient.id))){alert('This ingredient is already added.');continue}
    const qty=Number(prompt('Quantity of '+ingredient.name+' per menu item ('+ingredient.unit+'):',''));
    if(!Number.isFinite(qty)||qty<=0){alert('Enter a valid quantity');continue}
    recipe.push({ingredientId:ingredient.id,qty});
  }
  menu.recipe=recipe;save();render();toast('Recipe saved.');
}function ingredientPurchase(id){
  const item=(db.ingredients||[]).find(x=>x.id===id);if(!item)return;
  const qty=Number(prompt('Purchase quantity ('+item.unit+'):',''));if(!Number.isFinite(qty)||qty<=0)return toast('Enter a valid purchase quantity');
  const supplier=prompt('Supplier name / note:','')||'';
  item.stock=Number(item.stock||0)+qty;
  db.ingredientLedger.push({id:Date.now(),ingredientId:id,name:item.name,type:'Purchase',qty,unit:item.unit,date:new Date().toISOString(),note:supplier});
  save();render();
}function inventory(){return `<section class="panel"><div class="section-head"><h2>Stock & Reorder</h2><button class="primary" onclick="addStock()">+ Add stock item</button></div>${table(['Item','Category','On hand','Status','Update'],db.menu.map(m=>`<tr><td>${esc(m.name)}</td><td>${esc(m.category)}</td><td>${m.stock}</td><td><span class="badge ${m.stock<=5?'':'green'}">${m.stock<=5?'Low stock':'In stock'}</span></td><td><button class="btn" onclick="stockChange(${m.id})">Adjust</button></td></tr>`).join(''))}</section>`}async function stockChange(id){let m=db.menu.find(x=>x.id===id);if(!m)return;let previous=Number(m.stock)||0,n=prompt('New stock quantity for '+m.name,m.stock);if(n===null)return;let next=Number(n);if(!Number.isFinite(next)||next<0||!Number.isInteger(next))return toast('Enter a valid whole-number stock quantity.');m.stock=next;render();const saved=await save();if(saved){render();toast(m.name+' stock saved and synced.')}else{m.stock=previous;render()}}function addStock(){let id=Number(prompt('Enter menu item ID to adjust: '+db.menu.map(m=>`${m.id}=${m.name}`).join(', ')));if(db.menu.some(m=>m.id===id))stockChange(id)}
function customers(){return `<section class="panel"><div class="section-head"><h2>Customer Directory</h2><button class="btn" onclick="exportCsv('customers')">Export CSV</button></div>${table(['Customer','Mobile','Visits','Sales total'],db.customers.map(c=>`<tr><td>${esc(c.name)}</td><td>${esc(c.phone)}</td><td>${c.visits}</td><td>${money(c.total)}</td></tr>`).join(''))}</section>`}function setReportDate(value){reportDate=value||today();render()}
function reports(){
  if(!reportDate)reportDate=today();
  const selectedDate=reportDate;
  const t=db.orders.filter(o=>localDateKey(o.date)===selectedDate&&(o.status||'').toLowerCase()!=='cancelled'&&!o.cancelledAt);
  const collected=t.filter(o=>o.payment!=='Unpaid');
  const collection=sum(collected);
  const unpaid=sum(t.filter(o=>o.payment==='Unpaid'));
  const byPay=['Cash','UPI','Card','Online','Unpaid'].map(p=>`<tr><td>${p}</td><td>${money(sum(t.filter(o=>o.payment===p)))}</td></tr>`).join('');
  const items={};
  t.forEach(o=>(o.items||[]).forEach(i=>{
    const key=i.name||'Unknown item';
    items[key]=(items[key]||0)+Number(i.qty||0);
  }));
  const itemRows=Object.entries(items).sort((a,b)=>b[1]-a[1]).map(([n,q])=>`<tr><td>${esc(n)}</td><td>${q}</td><td>${q}</td></tr>`).join('');
  return `<section class="panel"><div class="section-head"><div><h2>Daily Reports</h2><small>Select a date to view collection and stock reduction</small></div><input type="date" value="${esc(selectedDate)}" onchange="setReportDate(this.value)" style="max-width:190px"></div></section>
  <div class="grid stats">
    <div class="card stat"><label>Total Collection</label><strong>${money(collection)}</strong></div>
    <div class="card stat"><label>Unpaid Amount</label><strong>${money(unpaid)}</strong></div>
    <div class="card stat"><label>Orders</label><strong>${t.length}</strong></div>
    <div class="card stat"><label>Daily Net Sales</label><strong>${money(sum(t))}</strong></div>
  </div>
  <div class="grid cols">
    <section class="panel"><h2>Daily Collection - ${esc(selectedDate)}</h2>${table(['Payment Method','Amount'],byPay)}</section>
    <section class="panel"><h2>Daily Item & Stock Report</h2>${table(['Item','Qty Sold','Stock Reduced'],itemRows)}</section>
  </div>
  <section class="panel" style="margin-top:16px"><div class="section-head"><h2>Order History</h2><button class="btn" onclick="exportCsv('orders')">Download CSV</button></div>${table(['Bill','Date','Customer','Type','Payment','Status','Total','Receipt'],t.slice().reverse().map(o=>`<tr><td>${esc(o.bill)}</td><td>${esc(new Date(o.date).toLocaleString())}</td><td>${esc(o.customer||'Walk-in')}<br><small>${esc(o.phone||'')}</small></td><td>${esc(o.type)}</td><td>${esc(o.payment)}</td><td>${esc(o.status)}</td><td>${money(o.total)}</td><td><button class="btn" onclick="printBill(${o.id})">Print</button> <button class="btn" onclick="sendBill(${o.id})">WhatsApp bill</button></td></tr>`).join(''))}</section>`;
}function setSalesDate(value){salesDate=value||today();render()}
function sales(){
const selectedDate=salesDate||today();
const dayOrders=db.orders.filter(o=>localDateKey(o.date)===selectedDate).slice().reverse();
const active=dayOrders.filter(o=>(o.status||'').toLowerCase()!=='cancelled'&&!o.cancelledAt);
return `<section class="panel"><div class="section-head"><div><h2>Sales Management</h2><small>View bills by date</small></div><button class="btn" onclick="go('reports')">Back to reports</button></div><label>Select date</label><input type="date" value="${selectedDate}" onchange="setSalesDate(this.value)"><h3>Sales Bills (${active.length})</h3>${table(['Bill','Date','Customer','Payment','Total','Actions'],active.map(o=>`<tr><td><b>${esc(o.bill)}</b></td><td>${esc(new Date(o.date).toLocaleString())}</td><td>${esc(o.customer||'Walk-in')}</td><td>${esc(o.payment)}</td><td>${money(o.total)}</td><td><div class="actions"><button class="btn" onclick="editSale(${o.id})">Edit sale</button><button class="btn danger" onclick="deleteSale(${o.id})">Delete sale</button></div></td></tr>`).join('')||'<tr><td colspan="6">No sales for this date.</td></tr>')}</section>`;
}function editSale(id){
 const o=db.orders.find(x=>x.id===id);if(!o)return;
 const customer=prompt('Customer name',o.customer||'');if(customer===null)return;
 const total=Number(prompt('Correct bill total (\u20B9)',String(o.total)));if(!Number.isFinite(total)||total<0)return toast('Enter a valid total.');
 const payment=prompt('Payment method: Cash / UPI / Card / Online / Unpaid',o.payment||'Cash');if(payment===null)return;
 if(!confirm(`Save changes to ${o.bill}? This changes the recorded bill total and payment method.`))return;
 o.customer=customer.trim();o.total=total;o.payment=payment.trim()||o.payment;o.editedAt=new Date().toISOString();save();render();toast('Sale updated and synced.');
}
async function deleteSale(id) {
  const o = db.orders.find(x => x.id === id);
  if (!o) return;

  if (o.status === 'Cancelled' || o.cancelledAt) {
    return toast('This bill is already cancelled.');
  }

  const reasonOptions = [
    'Customer cancelled',
    'Wrong order',
    'Duplicate bill',
    'Payment issue',
    'Other'
  ];
  const reasonChoice = prompt(
    `Select cancellation reason for bill ${o.bill}:\n1. Customer cancelled\n2. Wrong order\n3. Duplicate bill\n4. Payment issue\n5. Other\n\nEnter number (1-5):`
  );
  if (reasonChoice === null) return;
  const reasonIndex = Number(reasonChoice.trim()) - 1;
  if (!Number.isInteger(reasonIndex) || reasonIndex < 0 || reasonIndex >= reasonOptions.length) {
    return alert('Invalid cancellation reason. Please try again.');
  }
  const reason = reasonOptions[reasonIndex];

  if (!confirm(`Cancel bill ${o.bill} for ${money(o.total)}?\nReason: ${reason}\nOwner email OTP is required.`)) {
    return;
  }

  try {
    const request = await fetch('/api/delete/request-otp', {
      method: 'POST',
      headers: {
        ...authHeaders,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ billId: String(o.bill) })
    });

    const requestData = await request.json();

    if (!request.ok) {
      return alert(requestData.error || 'Could not send OTP.');
    }

    alert('OTP sent to the owner email.');

    const otp = prompt('Enter the 6-digit OTP sent to the owner email:');
    if (!otp) return;

    const verify = await fetch('/api/delete/verify-otp', {
      method: 'POST',
      headers: {
        ...authHeaders,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        billId: String(o.bill),
        otp: otp.trim(),
        reason
      })
    });

    const result = await verify.json();

    if (!verify.ok) {
      return alert(result.error || 'OTP verification failed.');
    }

    const latest = await fetch('/api/shared-data', {
      headers: authHeaders
    });

    const latestData = await latest.json();

    if (latest.ok && latestData.data) {
      db = latestData.data;
      remoteVersion = Number(latestData.version) || remoteVersion;
      lastRemote = JSON.stringify(db);
      localStorage.nitrocafepos = lastRemote;
    }

    render();
    toast('Bill cancelled. Stock restoration completed.');
  } catch (error) {
    console.error(error);
    alert('Could not complete cancellation. Please check your connection.');
  }
}
function setCancelledDate(value){cancelledDate=value||today();render()}
function cancelled(){
const selectedDate=cancelledDate||today();
const reasons=['Customer cancelled','Wrong order','Duplicate bill','Payment issue','Other','Reason not recorded'];
const bills=db.orders.filter(o=>localDateKey(o.date)===selectedDate&&((o.status||'').toLowerCase()==='cancelled'||o.cancelledAt));
const groups=[...new Set([...reasons,...bills.map(o=>o.cancelledReason||'Reason not recorded')])];
return `<section class="panel"><div class="section-head"><div><h2>Cancelled Bills (${bills.length})</h2><small>Cancelled bills grouped by reason</small></div><input type="date" value="${selectedDate}" onchange="setCancelledDate(this.value)"></div></section>${groups.map(reason=>{const list=bills.filter(o=>(o.cancelledReason||'Reason not recorded')===reason);return `<section class="panel"><h3>${esc(reason)} (${list.length})</h3>${table(['Bill','Order Date','Customer','Payment','Total','Status'],list.map(o=>`<tr><td>${esc(o.bill)}</td><td>${esc(new Date(o.date).toLocaleString())}</td><td>${esc(o.customer||'Walk-in')}</td><td>${esc(o.payment||'')}</td><td>${money(o.total)}</td><td>Cancelled</td></tr>`).join(''))}</section>`}).join('')}`;
}function setExpensesDate(value){expensesDate=value||today();render()}
function expenseDateKey(value){
if(!value)return '';
const v=String(value);
if(/^\d{4}-\d{2}-\d{2}/.test(v))return v.slice(0,10);
const m=v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
if(m)return `${m[3]}-${String(m[2]).padStart(2,'0')}-${String(m[1]).padStart(2,'0')}`;
return localDateKey(v);
}
function expenses(){
const selectedDate=expensesDate||today();
const dayExpenses=db.expenses.filter(e=>expenseDateKey(e.date)===selectedDate).slice().reverse();
return `<section class="panel"><div class="section-head"><div><h2>Expenses</h2><small>Expenses for selected date</small></div><input type="date" value="${selectedDate}" onchange="setExpensesDate(this.value)"><button class="primary" onclick="addExpense()">Record expense</button></div>${table(['Date','Expense','Category','Amount'],dayExpenses.map(e=>`<tr><td>${esc(e.date)}</td><td>${esc(e.name)}</td><td>${esc(e.category)}</td><td>${money(e.total)}</td></tr>`).join('')||'<tr><td colspan="4">No expenses for this date.</td></tr>')}</section>`;
}
function addExpense(){
let name=prompt('Expense description');if(!name)return;
let total=Number(prompt('Amount ?','0'));
if(!Number.isFinite(total)||total<=0)return toast('Enter a valid amount');
db.expenses.push({name,total,category:prompt('Category','General')||'General',date:today()});
save();render();
}function staff(){return `<section class="panel"><div class="section-head"><h2>Staff & Roles</h2><button class="primary" onclick="addStaff()">+ Add staff</button></div>${table(['Name','Role','Phone','Actions'],db.staff.map((s,i)=>`<tr><td>${esc(s.name)}</td><td>${esc(s.role)}</td><td>${esc(s.phone)}</td><td><button class="btn danger" onclick="removeStaff(${i})">Remove</button></td></tr>`).join(''))}</section>`}function addStaff(){let name=prompt('Staff name');if(!name)return;db.staff.push({name,role:prompt('Role','Cashier')||'Cashier',phone:prompt('Phone (optional)','')||''});save();render()}function removeStaff(i){if(confirm('Remove this staff entry?')){db.staff.splice(i,1);save();render()}}
function settings(){return `<section class="panel"><h2>Restaurant Settings</h2><p class="muted">Company details and receipt settings.</p><div class="formgrid" style="margin-top:18px">
<div class="field"><label>Company / Cafe Name *</label><input id="setName" required value="${esc(db.settings.name)}"></div>
<div class="field"><label>Logo / Photo (Optional)</label><input id="setLogo" type="file" accept="image/*"><small class="muted">Maximum 500 KB</small>${db.settings.logo?`<img src="${esc(db.settings.logo)}" style="display:block;max-width:120px;max-height:80px;margin-top:8px;object-fit:contain">`:''}</div>
<div class="field"><label>FSSAI Certificate Number</label><input id="setFssai" value="${esc(db.settings.fssai||'')}"></div>
<div class="field"><label>GSTIN (Optional)</label><input id="setGstin" value="${esc(db.settings.gstin||'')}"></div>
<div class="field"><label>GST Percentage (%) (Optional; leave 0 for no GST)</label><input id="setTax" type="number" min="0" max="100" step="0.01" value="${Number(db.settings.tax)||0}"></div>
<div class="field"><label>Company Mobile Number</label><input id="setPhone" value="${esc(db.settings.phone||'')}"></div>
<div class="field" style="grid-column:1/-1"><label>Address</label><input id="setAddress" value="${esc(db.settings.address||'')}"></div>
<div class="field"><label>Receipt Printer Width</label><select id="setPrinterWidth"><option value="58" ${String(db.settings.printerWidth||'58')==='58'?'selected':''}>58 mm</option><option value="80" ${String(db.settings.printerWidth||'58')==='80'?'selected':''}>80 mm</option></select></div>
</div><div class="actions" style="margin-top:16px"><button class="primary" onclick="saveSettings()">Save settings</button><button class="btn" onclick="exportCsv('backup')">Export backup JSON</button><button class="btn danger" onclick="resetData()">Reset demo data</button></div><hr style="border:0;border-top:1px solid var(--line);margin:22px 0"><h2>WhatsApp Integration Status</h2><p class="muted">Bill and Food Ready endpoints use Meta WhatsApp Cloud API when configured in the server .env file. The server does not expose tokens to the browser.</p><button class="btn" onclick="checkApi()">Check API configuration</button><div id="apiStatus" class="muted" style="margin-top:10px"></div></section>`}async function saveSettings(){
 const name=$('#setName').value.trim();
 if(!name)return toast('Company / Cafe name is required');
 const file=$('#setLogo').files[0];
 let logo=db.settings.logo||'';
 if(file){
  if(file.size>500*1024)return toast('Logo must be 500 KB or smaller');
  try{logo=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||''));reader.onerror=()=>reject(new Error('Logo read failed'));reader.readAsDataURL(file)})}
  catch(e){return toast('Could not read logo image')}
 }
 const token=await requestSettingsOtp();
 if(!token)return;
 pendingSettingsToken=token;
 db.settings={...db.settings,name,logo,fssai:$('#setFssai').value.trim(),gstin:$('#setGstin').value.trim(),phone:$('#setPhone').value.trim(),address:$('#setAddress').value.trim(),tax:Math.max(0,Math.min(100,Number($('#setTax').value)||0)),printerWidth:$('#setPrinterWidth').value};
 save();
 $('#shopBrand').textContent=db.settings.name.toUpperCase();
 toast('Settings save submitted');
 render();
}async function checkApi(){try{let r=await fetch('/api/health'),d=await r.json();$('#apiStatus').textContent=d.whatsappConfigured?'WhatsApp API configuration looks complete.':'Not configured yet. Missing: '+(d.missingConfiguration||[]).join(', ')}catch(e){$('#apiStatus').textContent='Cannot reach backend. Start the app with npm start.'}}function exportCsv(kind){let rows;if(kind==='customers')rows=[['Name','Phone','Visits','Total'],...db.customers.map(c=>[c.name,c.phone,c.visits,c.total])];else if(kind==='orders')rows=[['Bill','Date','Customer','Phone','Type','Payment','Status','Total'],...db.orders.map(o=>[o.bill,o.date,o.customer,o.phone,o.type,o.payment,o.status,o.total])];else{let blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'});download(blob,'nitro-cafe-backup.json');return}let csv=rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');download(new Blob([csv],{type:'text/csv'}),`nitro-cafe-${kind}.csv`)}function download(blob,name){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();URL.revokeObjectURL(a.href)}function printBill(id){
 let o=db.orders.find(x=>x.id===id);if(!o)return;
 let w=window.open('','_blank','width=480,height=700');
 if(!w)return toast('Allow popups to print receipt');
 const width=Number(db.settings.printerWidth)===80?80:58;
 const headerLines=[
  db.settings.fssai?`<div>FSSAI No: ${esc(db.settings.fssai)}</div>`:'',
  db.settings.gstin?`<div>GSTIN: ${esc(db.settings.gstin)}</div>`:'',
  db.settings.phone?`<div>Mobile: ${esc(db.settings.phone)}</div>`:''
 ].filter(Boolean).join('');
 w.document.write(`<html><head><meta charset="utf-8"><title>${esc(o.bill)}</title><style>
 @page{size:${width}mm auto;margin:3mm}
 *{box-sizing:border-box}
 body{font:12px Arial;padding:3mm;width:${width}mm;max-width:100%;margin:0 auto}
 h2,p{text-align:center;margin:5px 0}
 .company-logo{display:block;max-width:100px;max-height:65px;object-fit:contain;margin:0 auto 6px}
 .company-details{text-align:center;line-height:1.5}
 table{width:100%;border-collapse:collapse}
 td{padding:6px 0;border-bottom:1px dashed #bbb}
 .right{text-align:right}
 .total{font-weight:bold;font-size:17px}
 hr{border:0;border-top:1px dashed #888}
 </style></head><body>
 ${db.settings.logo?`<img class="company-logo" src="${esc(db.settings.logo)}">`:''}
 <h2>${esc(db.settings.name)}</h2>
 <div class="company-details">${headerLines}${db.settings.address?`<div>${esc(db.settings.address)}</div>`:''}</div>
 <hr><p>Bill: ${esc(o.bill)}<br>${esc(new Date(o.date).toLocaleString())}<br>Customer: ${esc(o.customer||'Walk-in')}</p>
 <table>${o.items.map(i=>`<tr><td>${esc(i.name)} \u00D7 ${i.qty}</td><td class="right">${money(i.price*i.qty)}</td></tr>`).join('')}
 <tr><td>Subtotal</td><td class="right">${money(o.subtotal)}</td></tr>
 <tr><td>Discount</td><td class="right">-${money(o.discount)}</td></tr>
 ${Number(o.tax)>0?`<tr><td>GST</td><td class="right">${money(o.tax)}</td></tr>`:'' }
 <tr class="total"><td>Total</td><td class="right">${money(o.total)}</td></tr>
 <tr><td>Payment</td><td class="right">${esc(o.payment)}</td></tr></table>
 <p>Thank you! Visit again.</p>
 <script>window.onload=()=>window.print()<\/script></body></html>`);
 w.document.close()
}
function render(){let html=({dashboard,pos,kitchen,menu:menuPage,inventory,ingredients:ingredientsPage,customers,reports,sales,cancelled,expenses,staff,settings})[page]();$('#content').innerHTML=html;if(page==='pos')renderMenuCards();$('#shopBrand').textContent=db.settings.name.toUpperCase()}function resetData(){
 if(!confirm('Clear all recorded sales, expenses and customer history? Menu items, prices, settings and staff will be kept. Export a backup first.'))return;
 db.orders=[];db.expenses=[];db.customers=[];db.next=1001;save();render();toast('Sales, expenses and customer history cleared.');
}

// Expose handlers used by inline HTML attributes (the app is wrapped in an async IIFE).
window.addCart=addCart;
window.downloadIngredientReport=downloadIngredientReport;
window.setIngredientReportDates=setIngredientReportDates;
window.editIngredientRecipe=editIngredientRecipe;
window.deleteIngredientRecipe=deleteIngredientRecipe;
window.ingredientPurchase=ingredientPurchase;
window.deleteIngredientPurchase=deleteIngredientPurchase;
window.editIngredient=editIngredient;
window.addIngredient=addIngredient;
window.deleteIngredient=deleteIngredient;
window.addExpense=addExpense;
window.addMenu=addMenu;
window.addStaff=addStaff;
window.addStock=addStock;
window.changeQty=changeQty;
window.checkApi=checkApi;
window.checkout=checkout;
window.closeMenuEditor=closeMenuEditor;
window.customers=customers;
window.dashboard=dashboard;
window.setDashboardDate=setDashboardDate;
window.deleteMenu=deleteMenu;
window.deleteSale=deleteSale;
window.download=download;
window.editMenu=editMenu;
window.editSale=editSale;
window.expenses=expenses;
window.exportCsv=exportCsv;
window.filterManageMenu=filterManageMenu;
window.foodReady=foodReady;
window.go=go;
window.inventory=inventory;
window.kitchen=kitchen;
window.menuPage=menuPage;
window.menuTable=menuTable;
window.openMenuEditor=openMenuEditor;
window.photoFor=photoFor;
window.pos=pos;
window.previewMenuPhoto=previewMenuPhoto;
window.printBill=printBill;
window.removeStaff=removeStaff;
window.render=render;
window.renderMenuCards=renderMenuCards;
window.reports=reports;
window.sales=sales;
window.save=save;
window.saveMenuEditor=saveMenuEditor;
window.saveSettings=saveSettings;
window.sendBill=sendBill;
window.setCat=setCat;
window.setKitchenDate=setKitchenDate;
window.setReportDate=setReportDate;
window.setSalesDate=setSalesDate;
window.setCancelledDate=setCancelledDate;
window.setExpensesDate=setExpensesDate;
window.setStatus=setStatus;
window.settings=settings;
window.staff=staff;
window.stockChange=stockChange;
window.sum=sum;
window.table=table;
window.toast=toast;
window.today=today;
window.todayOrders=todayOrders;
window.debugTodaySales=()=>({
  today:today(),
  orders:db.orders.map(o=>({
    bill:o.bill,
    date:o.date,
    localDate:localDateKey(o.date)
  })),
  todayCount:todayOrders().length,
  todayTotal:sum(todayOrders())
});
window.updateCart=updateCart;
window.uploadMenuPhoto=uploadMenuPhoto;
window.resetData=resetData;
$('#clock').textContent=new Date().toLocaleDateString('en-IN',{dateStyle:'medium'});render();
if(!lastRemote){save()}
setInterval(async()=>{
 if(pendingWrites>0||Date.now()-lastLocalWrite<3500)return;
 try{
  const r=await fetch('/api/shared-data',{headers:authHeaders});
  if(r.status===401){sessionStorage.removeItem('nitroPosPassword');location.reload();return}
  if(!r.ok)return;
  const p=await r.json();if(!p.data)return;remoteVersion=Number(p.version)||remoteVersion;
  const snap=JSON.stringify(p.data);
  if(snap!==lastRemote){
   remoteApplying=true;db=p.data;lastRemote=snap;localStorage.nitrocafepos=snap;render();remoteApplying=false;
  }
 }catch(e){remoteApplying=false}
},2000);
})();
