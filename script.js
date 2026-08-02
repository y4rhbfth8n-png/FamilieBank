(function(){
  const LS='fresh-family-v2'; const nf = new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR',maximumFractionDigits:2});
  const $ = id => document.getElementById(id);
  let state = { incomes: [], extras:{tamara:[],andreas:[]}, fulltime:{tamara:40000,andreas:45000}, distributed:[] };
  const uid = (p='id')=>p+'_'+Math.random().toString(36).slice(2,9);

  function load(){ try{ const r=localStorage.getItem(LS); if(r) state=JSON.parse(r);}catch(e){console.warn(e);} }
  function save(){ localStorage.setItem(LS,JSON.stringify(state)); toast('Gespeichert'); }

  function sumIncomes(){ return state.incomes.reduce((s,i)=>s+(parseFloat(i.amount)||0),0); }
  function extrasSum(p){ return (state.extras[p]||[]).reduce((s,e)=>s+(parseFloat(e.amount)||0),0); }
  function tamaraShare(){ const ft=parseFloat(state.fulltime.tamara)||0; const fa=parseFloat(state.fulltime.andreas)||0; const total=(ft+fa)||1; return ft/total; }

  function computeBalances(){ const total=sumIncomes(); const tExtra=extrasSum('tamara'); const aExtra=extrasSum('andreas'); const distT = state.distributed.filter(d=>d.to==='tamara').reduce((s,d)=>s+(parseFloat(d.amount)||0),0); const distA = state.distributed.filter(d=>d.to==='andreas').reduce((s,d)=>s+(parseFloat(d.amount)||0),0); const shared = Math.max(0, total - (tExtra + aExtra)); const tam = tExtra + shared * tamaraShare() + distT; const and = aExtra + shared * (1 - tamaraShare()) + distA; const gemeinschaft = Math.max(0, total - tam - and); return { total, tam, and, gemeinschaft }; }

  function format(n){ return nf.format(n); }

  function render(){
    const list=$('incomeList'); list.innerHTML=''; if(state.incomes.length===0){ list.innerHTML='<p class="muted">Keine Einnahmen</p>'; }
    state.incomes.forEach(i=>{
      const el=document.createElement('div'); el.className='item';
      const left=document.createElement('div'); left.style.display='flex'; left.style.gap='8px';
      const lbl=document.createElement('input'); lbl.className='editable'; lbl.value=i.label; lbl.readOnly=true;
      const amt=document.createElement('input'); amt.type='number'; amt.step='0.01'; amt.className='editable'; amt.value=i.amount; amt.readOnly=true;
      lbl.addEventListener('dblclick',()=>{ lbl.readOnly=false; lbl.focus(); }); amt.addEventListener('dblclick',()=>{ amt.readOnly=false; amt.focus(); });
      const commit=()=>{ i.label=lbl.value||i.label; i.amount=parseFloat(amt.value)||0; lbl.readOnly=true; amt.readOnly=true; save(); render(); };
      lbl.addEventListener('blur',commit); amt.addEventListener('blur',commit); amt.addEventListener('keydown',e=>{ if(e.key==='Enter') commit(); });
      left.appendChild(lbl); left.appendChild(amt);
      const right=document.createElement('div'); const del=document.createElement('button'); del.textContent='✖'; del.onclick=()=>{ state.incomes=state.incomes.filter(x=>x.id!==i.id); save(); render(); };
      right.appendChild(del); el.appendChild(left); el.appendChild(right); list.appendChild(el);
    });

    $('fulltimeTamara').value = state.fulltime.tamara || '';
    $('fulltimeAndreas').value = state.fulltime.andreas || '';
    const b = computeBalances(); animateNumber('total', b.total); $('tamara').textContent = format(b.tam); $('andreas').textContent = format(b.and); $('gemeinschaft').textContent = format(b.gemeinschaft);
    updateCharts(b);
  }

  function setup(){
    $('addIncome').addEventListener('click', ()=>{ const t=$('incomeType').value; const l=$('incomeLabel').value||t; const a=parseFloat($('incomeAmount').value)||0; if(a<=0){ alert('Betrag > 0'); return;} state.incomes.push({id:uid('i'),type:t,label:l,amount:a}); $('incomeLabel').value=''; $('incomeAmount').value=''; save(); render(); });
    $('saveBtn').addEventListener('click', save);
    $('resetBtn').addEventListener('click', ()=>{ if(confirm('Alles löschen?')){ state={incomes:[],extras:{tamara:[],andreas:[]},fulltime:{tamara:40000,andreas:45000},distributed:[]}; save(); render(); } });

    $('addExtraTamara').addEventListener('click', ()=>{ const l=$('extraTamaraLabel').value||'Sonder'; const a=parseFloat($('extraTamaraAmount').value)||0; if(a<=0){ alert('Betrag > 0'); return;} state.extras.tamara.push({id:uid('eT'),label:l,amount:a}); $('extraTamaraLabel').value=''; $('extraTamaraAmount').value=''; save(); render(); });
    $('addExtraAndreas').addEventListener('click', ()=>{ const l=$('extraAndreasLabel').value||'Sonder'; const a=parseFloat($('extraAndreasAmount').value)||0; if(a<=0){ alert('Betrag > 0'); return;} state.extras.andreas.push({id:uid('eA'),label:l,amount:a}); $('extraAndreasLabel').value=''; $('extraAndreasAmount').value=''; save(); render(); });

    $('distributeBtn').addEventListener('click', ()=>{ const a=parseFloat($('distributeAmount').value)||0; if(a<=0){ alert('Betrag > 0'); return;} const share = tamaraShare(); const tAmt = Math.round(a*share*100)/100; const aAmt = Math.round((a-tAmt)*100)/100; state.distributed.push({id:uid('d'),from:'gemeinschaft',to:'tamara',amount:tAmt}); state.distributed.push({id:uid('d'),from:'gemeinschaft',to:'andreas',amount:aAmt}); $('distributeAmount').value=''; save(); render(); });
    $('fulltimeTamara').addEventListener('input', ()=>{ state.fulltime.tamara = parseFloat($('fulltimeTamara').value)||0; save(); render(); });
    $('fulltimeAndreas').addEventListener('input', ()=>{ state.fulltime.andreas = parseFloat($('fulltimeAndreas').value)||0; save(); render(); });

    initCharts();
  }

  // charts
  let pie=null; function initCharts(){ const ctx=document.getElementById('pie').getContext('2d'); pie=new Chart(ctx,{type:'doughnut',data:{labels:['Gemeinschaft','Tamara','Andreas'],datasets:[{data:[1,1,1],backgroundColor:['#60a5fa','#fb7185','#34d399']}]},options:{plugins:{legend:{position:'bottom'}}}}); }
  function updateCharts(b){ if(!pie) return; pie.data.datasets[0].data=[b.gemeinschaft,b.tam,b.and]; pie.update(); renderSankey(b); }

  function renderSankey(b){ const cont=$('sankey'); cont.innerHTML=''; const w=cont.clientWidth||520; const h=240; const nodes=[{name:'Einnahmen'},{name:'Gemeinschaft'},{name:'Tamara'},{name:'Andreas'}]; const links=[]; if(b.total>0) links.push({source:'Einnahmen',target:'Gemeinschaft',value:b.total}); if(b.tam>0) links.push({source:'Gemeinschaft',target:'Tamara',value:b.tam}); if(b.and>0) links.push({source:'Gemeinschaft',target:'Andreas',value:b.and}); const graph={nodes:nodes.map(d=>Object.assign({},d)),links:links.map(d=>Object.assign({},d))}; const nodeByName=new Map(graph.nodes.map((d,i)=>[d.name,i])); graph.links.forEach(l=>{ l.source=nodeByName.get(l.source); l.target=nodeByName.get(l.target); }); const sank=d3.sankey().nodeWidth(14).nodePadding(10).extent([[1,1],[w-1,h-1]]); sank(graph); const svg=d3.create('svg').attr('viewBox',`0 0 ${w} ${h}`).style('width','100%').style('height','100%'); svg.append('g').attr('fill','none').selectAll('path').data(graph.links).join('path').attr('d',d3.sankeyLinkHorizontal()).attr('stroke',d=>{ const t=graph.nodes[d.target].name; return t==='Tamara'?'#fb7185':t==='Andreas'?'#34d399':'#60a5fa'; }).attr('stroke-width',d=>Math.max(2,d.width)).attr('stroke-opacity',0.85).on('mouseover',(e,d)=>{ showTooltip(e,`${graph.nodes[d.source].name} → ${graph.nodes[d.target].name}: ${nf.format(d.value)}`); }).on('mousemove',e=>moveTooltip(e)).on('mouseout',hideTooltip);
    const node=svg.append('g').selectAll('g').data(graph.nodes).join('g'); node.append('rect').attr('x',d=>d.x0).attr('y',d=>d.y0).attr('height',d=>Math.max(6,d.y1-d.y0)).attr('width',d=>Math.max(6,d.x1-d.x0)).attr('fill',d=>d.name==='Tamara'?'#fb7185':d.name==='Andreas'?'#34d399':d.name==='Gemeinschaft'?'#60a5fa':'#d1d5db').attr('stroke','rgba(2,6,23,0.06)').on('mouseover',(e,d)=>{ showTooltip(e,`${d.name}: ${nf.format(d.value||0)}`); }).on('mousemove',e=>moveTooltip(e)).on('mouseout',hideTooltip);
    node.append('text').attr('x',d=>d.x0-8).attr('y',d=> (d.y1+d.y0)/2).attr('dy','0.35em').attr('text-anchor','end').text(d=>d.name).filter(d=>d.x0<w/2).attr('x',d=>d.x1+8).attr('text-anchor','start'); cont.appendChild(svg.node()); let t = cont.querySelector('.sankey-tooltip'); if(!t){ t=document.createElement('div'); t.className='sankey-tooltip'; t.style.display='none'; cont.style.position='relative'; cont.appendChild(t);} function showTooltip(ev,txt){ t.style.display='block'; t.textContent=txt; moveTooltip(ev);} function moveTooltip(ev){ const rect=cont.getBoundingClientRect(); t.style.left=(ev.clientX-rect.left+10)+'px'; t.style.top=(ev.clientY-rect.top+10)+'px'; } function hideTooltip(){ if(t) t.style.display='none'; } }

  // small helpers
  function toast(msg){ const el=document.createElement('div'); el.textContent=msg; el.style.position='fixed'; el.style.left='50%'; el.style.transform='translateX(-50%)'; el.style.bottom='22px'; el.style.background='rgba(2,6,23,0.9)'; el.style.color='white'; el.style.padding='8px 12px'; el.style.borderRadius='8px'; document.body.appendChild(el); setTimeout(()=>el.remove(),1400); }

  function animateNumber(id, to){ const el=$(id); if(!el) return; const start = parseFloat((el.dataset.val)||0); const end = to || 0; el.dataset.val = String(end); let startTime=null; function step(ts){ if(!startTime) startTime=ts; const t = Math.min(1,(ts-startTime)/600); const v = start + (end-start)* (0.5 - Math.cos(Math.PI*t)/2); el.textContent = nf.format(Math.round(v*100)/100); if(t<1) requestAnimationFrame(step); }
    requestAnimationFrame(step);
  }

  load(); setup(); render();
})();