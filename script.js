// Mobile-friendly script: tap to edit (no double-click), inputs with input events, and localStorage persistence
const nf = new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR',maximumFractionDigits:2});
const STORAGE_KEY = 'familienkonto:modern:v1';
let state = { incomes: [ {id:'a',label:'Teilzeit T',amount:2500}, {id:'b',label:'Elterngeld',amount:300}, {id:'c',label:'Kindergeld',amount:200}], ft:{tam:40000,and:45000} };
let demoOn=false, demoTimer=null;

function load(){ try{ const raw = localStorage.getItem(STORAGE_KEY); if(raw) state = JSON.parse(raw); }catch(e){ console.warn('load failed',e);} }
function save(){ try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }catch(e){ console.warn('save failed',e);} }

function render(){
  const total = state.incomes.reduce((s,i)=>s+(Number(i.amount)||0),0);
  const ftSum = (Number(state.ft.tam)||0) + (Number(state.ft.and)||0) || 1;
  const tamShare = (Number(state.ft.tam)||0) / ftSum;
  const tam = Math.round(((total) * tamShare) * 100)/100;
  const and = Math.round(((total) * (1-tamShare)) * 100)/100;

  document.getElementById('total').textContent = nf.format(total);
  document.getElementById('gemeinschaftSmall').textContent = nf.format(Math.max(0,total - tam - and));
  document.getElementById('tamaraSmall').textContent = nf.format(tam);
  document.getElementById('andreasSmall').textContent = nf.format(and);

  const list = document.getElementById('incomeList'); list.innerHTML='';
  state.incomes.forEach(it=>{
    const el = document.createElement('div'); el.className='item';

    // left: label
    const left = document.createElement('div'); left.style.display='flex'; left.style.gap='8px';
    const label = document.createElement('input'); label.className='input'; label.value = it.label; label.style.minWidth='120px'; label.style.border='none'; label.style.padding='8px'; label.autocomplete='off';
    label.addEventListener('input', (e)=>{ updateItem(it.id, {label: e.target.value}); });
    left.appendChild(label);

    // right: amount + remove
    const right = document.createElement('div'); right.style.display='flex'; right.style.gap='8px'; right.style.alignItems='center';
    const amount = document.createElement('input'); amount.className='input'; amount.value = it.amount; amount.type='number'; amount.inputMode='decimal'; amount.style.width='110px'; amount.style.textAlign='right'; amount.style.border='none';
    amount.addEventListener('input', (e)=>{ updateItem(it.id, {amount: parseFloat(e.target.value)||0}); });
    const btn = document.createElement('button'); btn.className='icon'; btn.textContent='✖'; btn.title='Löschen'; btn.onclick = ()=> removeItem(it.id);
    right.appendChild(amount); right.appendChild(btn);

    el.appendChild(left); el.appendChild(right);
    list.appendChild(el);
  });

  updatePie([Math.max(0,total - tam - and), tam, and]);
  renderSankey({total, tam, and});
  save();
}

function updateItem(id, changes){ const it = state.incomes.find(x=>x.id===id); if(!it) return; if(changes.label!==undefined) it.label = changes.label; if(changes.amount!==undefined) it.amount = Number(changes.amount)||0; render(); }
function removeItem(id){ state.incomes = state.incomes.filter(x=>x.id!==id); render(); }

function quickAdd(){ const l = document.getElementById('quickLabel').value.trim() || 'Einnahme'; const a = parseFloat(document.getElementById('quickAmount').value)||0; if(!a) return alert('Betrag > 0 nötig'); state.incomes.push({id:Math.random().toString(36).slice(2,9),label:l,amount:a}); document.getElementById('quickLabel').value=''; document.getElementById('quickAmount').value=''; render(); }
function demoAdd(){ state.incomes.push({id:Math.random().toString(36).slice(2,9),label:'Demo',amount:Math.round(Math.random()*1000)}); render(); }
function demoReset(){ if(!confirm('Alle Einnahmen löschen?')) return; state.incomes=[]; render(); }
function openQuick(){ document.getElementById('quickLabel').focus(); }
function toggleDemo(){ demoOn = !demoOn; if(demoOn){ demoTimer = setInterval(()=> demoAdd(),800); } else { clearInterval(demoTimer); } }

// Pie
let pie=null; function updatePie(data){ if(!pie){ const ctx=document.getElementById('pie').getContext('2d'); pie = new Chart(ctx,{type:'doughnut',data:{labels:['Gemeinschaft','Tamara','Andreas'],datasets:[{data:data, backgroundColor:['#17374a','#fb7185','#34d399']} ]}, options:{plugins:{legend:{display:false}},cutout:'50%'}); } else { pie.data.datasets[0].data = data; pie.update(); } }

// Sankey
function renderSankey(b){ const el = document.getElementById('flowViz'); el.innerHTML=''; const nodes=[{name:'Einnahmen'},{name:'Gemeinschaft'},{name:'Tamara'},{name:'Andreas'}]; const links=[]; if(b.total>0) links.push({source:'Einnahmen',target:'Gemeinschaft',value:b.total}); if(b.tam>0) links.push({source:'Gemeinschaft',target:'Tamara',value:b.tam}); if(b.and>0) links.push({source:'Gemeinschaft',target:'Andreas',value:b.and}); const graph={nodes:nodes.map(d=>Object.assign({},d)), links:links.map(d=>Object.assign({},d))}; const map = new Map(graph.nodes.map((n,i)=>[n.name,i])); graph.links.forEach(l=>{ l.source = map.get(l.source); l.target = map.get(l.target); });
  try{ d3.sankey().nodeWidth(12).nodePadding(6).extent([[1,1],[el.clientWidth-1, el.clientHeight-1]])(graph); }catch(e){}
  const svg = d3.create('svg').attr('viewBox',`0 0 ${el.clientWidth || 420} ${el.clientHeight || 200}`).style('width','100%').style('height','100%');
  svg.append('g').attr('fill','none').selectAll('path').data(graph.links).join('path').attr('d', d3.sankeyLinkHorizontal()).attr('stroke', d=>{ const t=graph.nodes[d.target].name; return t==='Tamara'?'#fb7185':t==='Andreas'?'#34d399':'#60a5fa'; }).attr('stroke-width', d=>Math.max(2,d.width||2)).attr('stroke-opacity',0.9).on('mouseover',(e,d)=>{ showTip(el,`${graph.nodes[d.source].name} → ${graph.nodes[d.target].name}: ${nf.format(d.value)}`); }).on('mousemove', e=>moveTip(el,e)).on('mouseout', ()=>hideTip(el));
  const node = svg.append('g').selectAll('g').data(graph.nodes).join('g');
  node.append('rect').attr('x', d=>d.x0||0).attr('y', d=>d.y0||0).attr('height', d=>Math.max(6,(d.y1||0)-(d.y0||0))).attr('width', d=>Math.max(6,(d.x1||0)-(d.x0||0))).attr('fill', d=>d.name==='Tamara'?'#fb7185':d.name==='Andreas'?'#34d399':d.name==='Gemeinschaft'?'#60a5fa':'#d1d5db').attr('stroke','rgba(255,255,255,0.03)');
  node.append('text').attr('x', d=> (d.x0||0) - 6).attr('y', d=> ((d.y1||0) + (d.y0||0))/2).attr('dy','0.35em').attr('text-anchor','end').text(d=>d.name).filter(d=> (d.x0||0) < (el.clientWidth || 420)/2).attr('x', d=> (d.x1||0) + 6).attr('text-anchor','start');
  el.appendChild(svg.node());
  if(!el._tip){ el._tip = document.createElement('div'); el._tip.className='sankey-tooltip'; el._tip.style.display='none'; el.appendChild(el._tip); }
  function showTip(container,txt){ container._tip.style.display='block'; container._tip.textContent = txt; }
  function moveTip(container,ev){ const rect = container.getBoundingClientRect(); container._tip.style.left = (ev.clientX - rect.left + 10) + 'px'; container._tip.style.top = (ev.clientY - rect.top + 10) + 'px'; }
  function hideTip(container){ container._tip.style.display='none'; }
}

// wire ft inputs
document.addEventListener('input', (e)=>{
  if(e.target && e.target.id === 'ftTam'){ state.ft.tam = Number(e.target.value)||0; render(); }
  if(e.target && e.target.id === 'ftAnd'){ state.ft.and = Number(e.target.value)||0; render(); }
});

// init
load(); render();
console.log('Familienkonto modern preview loaded (mobile friendly)');