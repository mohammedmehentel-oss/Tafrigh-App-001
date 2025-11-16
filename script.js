/* ===== Persistent keys ===== */
const K_WORKERS = 'tafrigh_workers_v2';
const K_OPS = 'tafrigh_ops_v2';
const K_WITHD = 'tafrigh_withdraws_v2';

/* ===== Data loads ===== */
let workers = JSON.parse(localStorage.getItem(K_WORKERS) || '[]');   // {id, name}
let ops = JSON.parse(localStorage.getItem(K_OPS) || '[]');           // {id,item,qty,coef,workers[],date}
let withdraws = JSON.parse(localStorage.getItem(K_WITHD) || '[]');   // {id, workerId, amount, date}

function saveAll(){
  localStorage.setItem(K_WORKERS, JSON.stringify(workers));
  localStorage.setItem(K_OPS, JSON.stringify(ops));
  localStorage.setItem(K_WITHD, JSON.stringify(withdraws));
  renderAll();
}

/* ===== Helpers ===== */
function uid(){return Date.now() + Math.floor(Math.random()*999);}
function formatDate(d= new Date()){ const dt = new Date(d); return dt.toLocaleDateString('ar-DZ'); }

/* ===== UI: navigation tabs ===== */
document.querySelectorAll('.navbtn').forEach(btn=>{
  btn.addEventListener('click', ()=> {
    document.querySelectorAll('.navbtn').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.dataset.tab || btn.textContent.trim();
    showTab(btn.dataset.tab || btn.getAttribute('data-tab') || btn.textContent.trim());
  });
});

/* map navbtn data-tab values */
document.querySelectorAll('.navbtn')[0]?.setAttribute('data-tab','workers');
document.querySelectorAll('.navbtn')[1]?.setAttribute('data-tab','operations');
document.querySelectorAll('.navbtn')[2]?.setAttribute('data-tab','withdraws');
document.querySelectorAll('.navbtn')[3]?.setAttribute('data-tab','summary');
document.querySelectorAll('.navbtn')[4]?.setAttribute('data-tab','charts');

function showTab(name){
  document.querySelectorAll('.tabpage').forEach(s=>s.classList.add('hidden'));
  const el = document.getElementById(`tab-${name}`);
  if(el) el.classList.remove('hidden');
  renderAll();
}

/* initialize to workers tab */
showTab('workers');

/* ===== Workers management ===== */
function addWorker(){
  const inp = document.getElementById('workerName');
  const name = inp.value.trim();
  if(!name) return alert('أدخل اسم العامل');
  workers.push({ id: uid(), name });
  inp.value = '';
  saveAll();
}

function renderWorkersList(){
  const container = document.getElementById('workersList');
  container.innerHTML = '';
  if(workers.length === 0){
    container.innerHTML = `<div class="card meta">لا يوجد عمال بعد</div>`;
    return;
  }
  workers.forEach(w=>{
    const div = document.createElement('div');
    div.className = 'item';
    div.innerHTML = `
      <div>
        <div style="font-weight:700">${w.name}</div>
        <div class="meta">صافي مستحق: ${workerNet(w.id)} دج</div>
      </div>
      <div style="display:flex;gap:8px;align-items:center">
        <button class="btn ghost" onclick="openWorkerWithdraws(${w.id})">🧾 سحوبات</button>
        <button class="btn btn-danger" onclick="removeWorker('${w.id}')">🗑 حذف</button>
      </div>
    `;
    container.appendChild(div);
  });
}

/* remove worker: also remove references in ops and withdraws */
function removeWorker(id){
  if(!confirm('حذف العامل سيزيله من النظام. موافق؟')) return;
  workers = workers.filter(w=> w.id != id);
  ops.forEach(o=> o.workers = o.workers.filter(wid => wid != id));
  withdraws = withdraws.filter(w => w.workerId != id);
  saveAll();
}

/* ===== Operations management ===== */
function renderWorkersChips(){
  const box = document.getElementById('opWorkers');
  box.innerHTML = '';
  if(workers.length===0){ box.innerHTML = '<div class="meta">أضف عمالاً أولاً</div>'; return; }
  workers.forEach(w=>{
    const chip = document.createElement('label');
    chip.className = 'chip';
    chip.innerHTML = `<input type="checkbox" value="${w.id}"> ${w.name}`;
    box.appendChild(chip);
  });
}

function clearOpForm(){
  document.getElementById('opItem').value='';
  document.getElementById('opQty').value='';
  document.getElementById('opCoef').value='';
  document.querySelectorAll('#opWorkers input').forEach(i=>i.checked=false);
}

function addOperation(){
  const item = document.getElementById('opItem').value.trim();
  const qty = parseFloat(document.getElementById('opQty').value);
  const coef = parseFloat(document.getElementById('opCoef').value);
  const selected = [...document.querySelectorAll('#opWorkers input:checked')].map(i=>i.value);

  if(!qty || !coef || selected.length === 0) return alert('أكمل الحقول واختر عامل/عمال');

  const op = { id: uid(), item, qty, coef, workers: selected.slice(), date: formatDate() };
  ops.push(op);
  saveAll();
  clearOpForm();
  showTab('operations');
}

function renderOperations(){
  const list = document.getElementById('operationsList');
  const filter = document.getElementById('filterDate').value;
  list.innerHTML = '';
  const set = ops.filter(o => !filter || o.date === filter);
  if(set.length === 0){ list.innerHTML = '<div class="card meta">لا توجد عمليات</div>'; return; }

  set.forEach(o=>{
    const div = document.createElement('div');
    div.className = 'item';
    const per = calcPerWorker(o);
    div.innerHTML = `
      <div>
        <div style="font-weight:700">${o.item || '(بدون سلعة)'}</div>
        <div class="meta">الكمية: ${o.qty} • معامل: ${o.coef} • مشاركة: ${o.workers.length} عمال</div>
        <div class="meta">حصة العامل: ${per.toFixed(2)} دج</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px">
        <button class="btn ghost" onclick='openDetail("${o.id}")'>تفاصيل</button>
        <button class="btn btn-danger" onclick='deleteOp("${o.id}")'>حذف</button>
      </div>
    `;
    list.appendChild(div);
  });
}

/* delete operation */
function deleteOp(id){
  if(!confirm('حذف العملية؟')) return;
  ops = ops.filter(o=> o.id !== id);
  saveAll();
}

/* calc per-worker share for an op */
function calcPerWorker(op){ return (op.qty * op.coef) / (op.workers.length || 1); }

/* get totals */
function workerGross(workerId){
  return ops.reduce((acc,o)=>{
    if(o.workers.includes(String(workerId)) || o.workers.includes(workerId)) acc += calcPerWorker(o);
    return acc;
  }, 0);
}
function workerWithdrawSum(workerId){
  return withdraws.filter(w=> w.workerId == workerId).reduce((a,b)=>a + Number(b.amount), 0);
}
function workerNet(workerId){
  return Math.round((workerGross(workerId) - workerWithdrawSum(workerId)) * 100) / 100;
}

/* ===== Withdraws ===== */
function renderWithdrawSelect(){
  const sel = document.getElementById('withdrawWorker');
  sel.innerHTML = '';
  if(workers.length === 0){ sel.innerHTML = '<option>لا يوجد عمال</option>'; return; }
  workers.forEach(w => sel.innerHTML += `<option value="${w.id}">${w.name}</option>`);
}

function addWithdraw(){
  const wid = document.getElementById('withdrawWorker').value;
  const amt = parseFloat(document.getElementById('withdrawAmount').value);
  if(!wid || !amt || amt <= 0) return alert('اختر عاملًا وأدخل مبلغًا صحيحًا');
  withdraws.push({ id: uid(), workerId: wid, amount: amt, date: formatDate() });
  saveAll();
  document.getElementById('withdrawAmount').value = '';
}

function renderWithdrawList(){
  const div = document.getElementById('withdrawList');
  div.innerHTML = '';
  if(withdraws.length === 0){ div.innerHTML = '<div class="card meta">لا توجد سحوبات</div>'; return; }
  withdraws.slice().reverse().forEach(w => {
    const name = workers.find(x=> x.id == w.workerId)?.name || '—';
    const node = document.createElement('div');
    node.className = 'item';
    node.innerHTML = `
      <div>
        <div style="font-weight:700">${name}</div>
        <div class="meta">${w.amount} دج • ${w.date}</div>
      </div>
      <div>
        <button class="btn btn-danger" onclick='deleteWithdraw("${w.id}")'>حذف</button>
      </div>
    `;
    div.appendChild(node);
  });
}

function deleteWithdraw(id){
  if(!confirm('حذف السحب؟')) return;
  withdraws = withdraws.filter(w => w.id != id);
  saveAll();
}

/* Open worker's withdraws modal */
function openWorkerWithdraws(wid){
  const w = workers.find(x=> x.id == wid);
  if(!w) return;
  const modal = document.getElementById('detailModal');
  const content = document.getElementById('detailContent');
  const rows = withdraws.filter(x=> x.workerId == wid).map(x=> `<div class="op-detail">💸 ${x.amount} دج — ${x.date} <button class="btn btn-danger" onclick='deleteWithdraw("${x.id}")'>حذف</button></div>`).join('') || '<div class="op-detail meta">لا توجد سحوبات</div>';
  content.innerHTML = `<h3>${w.name} — السحوبات</h3><div>${rows}</div>`;
  modal.classList.remove('hidden');
}

function closeDetail(){ document.getElementById('detailModal').classList.add('hidden'); }
function closeModal(e){ if(e.target === e.currentTarget) closeDetail(); }

/* ===== Summary ===== */
function renderSummary(){
  const container = document.getElementById('summaryList');
  container.innerHTML = '';
  if(workers.length === 0){ container.innerHTML = '<div class="card meta">لا يوجد عمال</div>'; return; }
  workers.forEach(w => {
    const gross = Math.round(workerGross(w.id)*100)/100;
    const wd = Math.round(workerWithdrawSum(w.id)*100)/100;
    const net = Math.round((gross - wd)*100)/100;
    const node = document.createElement('div');
    node.className = 'item';
    node.innerHTML = `
      <div>
        <div style="font-weight:700">${w.name}</div>
        <div class="meta">الإجمالي: ${gross} دج • السحوبات: ${wd} دج</div>
      </div>
      <div style="text-align:left">
        <div style="font-weight:800">${net} دج</div>
        <div class="meta">الصافي</div>
      </div>
    `;
    container.appendChild(node);
  });
}

/* ===== Detail Modal for Operation ===== */
function openDetail(opId){
  const op = ops.find(o=> o.id == opId);
  if(!op) return;
  const modal = document.getElementById('detailModal');
  const content = document.getElementById('detailContent');
  const rows = op.workers.map(wid => {
    const name = workers.find(x=> x.id == wid)?.name || '—';
    const per = (op.qty * op.coef) / op.workers.length;
    return `<div class="op-detail"><b>${name}</b> — ${per.toFixed(2)} دج</div>`;
  }).join('');
  content.innerHTML = `
    <h3>${op.item || '(بدون سلعة)'}</h3>
    <div class="op-detail">الكمية: ${op.qty} — المعامل: ${op.coef} — التاريخ: ${op.date}</div>
    ${rows}
    <div style="margin-top:10px"><button class="btn btn-danger" onclick='deleteOp("${op.id}"); closeDetail();'>حذف العملية</button></div>
  `;
  modal.classList.remove('hidden');
}

/* ===== Charts using Chart.js ===== */
let chartWorkers = null;
let chartOps = null;

function renderCharts(){
  const ctxW = document.getElementById('chartWorkers').getContext('2d');
  const ctxO = document.getElementById('chartOps').getContext('2d');

  const labels = workers.map(w=> w.name);
  const dataWorkers = workers.map(w => Math.round(workerGross(w.id) * 100) / 100);

  if(chartWorkers) chartWorkers.destroy();
  chartWorkers = new Chart(ctxW, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'إجمالي قبل السحب (دج)',
        data: dataWorkers,
        backgroundColor: labels.map(()=> 'rgba(13,110,253,0.85)'),
        borderColor: labels.map(()=> 'rgba(13,110,253,1)'),
        borderWidth: 1
      }]
    },
    options: {
      maintainAspectRatio:false,
      plugins: { legend:{ display:false } },
      scales:{ y:{ beginAtZero:true } }
    }
  });

  // ops per month (simple grouping by month-year)
  const monthsMap = {};
  ops.forEach(o=>{
    const d = new Date(o.date);
    const key = `${d.getFullYear()}-${d.getMonth()+1}`;
    monthsMap[key] = (monthsMap[key]||0) + 1;
  });

  const monthLabels = Object.keys(monthsMap).sort();
  const monthData = monthLabels.map(k => monthsMap[k]);

  if(chartOps) chartOps.destroy();
  chartOps = new Chart(ctxO, {
    type: 'line',
    data: {
      labels: monthLabels,
      datasets: [{
        label: 'عدد العمليات',
        data: monthData,
        fill: true,
        backgroundColor: 'rgba(255,176,33,0.12)',
        borderColor: 'rgba(255,176,33,1)',
        tension: 0.3
      }]
    },
    options:{
      maintainAspectRatio:false,
      plugins:{ legend:{ display:false }}
    }
  });
}

/* ===== Render all views ===== */
function renderAll(){
  renderWorkersChips();
  renderWorkersList();
  renderOperations();
  renderWithdrawSelect();
  renderWithdrawList();
  renderSummary();
  renderCharts();
}

/* initial call */
renderAll();

/* ===== extra UI helpers ===== */
document.getElementById('themeBtn').addEventListener('click', ()=>{
  document.documentElement.classList.toggle('dark');
});

document.querySelectorAll('.navbtn').forEach(btn => {
  btn.addEventListener('click', ()=> {
    document.querySelectorAll('.navbtn').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    const t = btn.getAttribute('data-tab');
    showTab(t);
  });
});

/* set initial active nav */
document.querySelectorAll('.navbtn')[0].classList.add('active');
