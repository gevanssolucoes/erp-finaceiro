// ===================== Filtros estilo Power BI do Fluxo de caixa – análise (fluxo do grupo)
// Regional, Empresa, Cidade, Obra, Produto, Serviço, Insumo e Item: cada um com pesquisa, "Selecionar tudo" e escolha de um ou vários.
// Os filtros conversam entre si (as opções de cada um seguem o que já foi escolhido nos outros) e valem para cards, gráfico, matriz, PDF e Excel.
// Nada marcado = todos. Linhas sem o campo (ex.: o FLUXO não traz obra) aparecem como "(Em branco)".
(()=>{
if(typeof S==='undefined')return;
const BR='(Em branco)';
const cod=x=>String(x||'').split(' - ')[0].trim();
const chave=(l,d)=>d==='unidade'?cod(l.unidade):String(l[d]||'').trim();
const I=()=>S.indic||(S.indic={});
const fl=()=>{const i=I();if(!i.fl)i.fl={};if(i.reg){i.fl.regional=[i.reg];i.reg=''}return i.fl};
const DIMS=()=>(window.GrupoDados&&GrupoDados.DIMS)||[['regional','Regional']];
const ativo=d=>Array.isArray(fl()[d])&&fl()[d].length>0;
const passa=(l,f,exceto)=>{for(const [d] of DIMS()){if(d===exceto)continue;const s=f[d];if(s&&s.length&&!s.includes(chave(l,d)))return false}return true};
// linhas "só detalhe" (movimentos dos meses do FLUXO) entram só com filtro de detalhe; sem ele vale o total do FLUXO
const DET=['cidade','obra','produto','servico','insumo','item'];
function aplicar(G){const f=fl(),det=DET.some(ativo);const S_={};for(const [d] of DIMS())if(ativo(d))S_[d]=new Set(f[d]);
  return G.filter(l=>{if(l.soDetalhe&&!det)return false;for(const d in S_)if(!S_[d].has(chave(l,d)))return false;return true})}
let ultimoG=null;
// opções de um filtro: valores que sobram com os outros filtros aplicados (como no Power BI)
function opcoes(G,d){const f=fl(),m=new Map();for(const l of G){if(!passa(l,f,d))continue;const k=chave(l,d);if(!m.has(k))m.set(k,d==='unidade'?String(l.unidade||'').trim()||BR:k||BR)}
  // o que está marcado continua na lista, mesmo que os outros filtros o escondam
  for(const k of f[d]||[])if(!m.has(k))m.set(k,k||BR);
  return [...m].sort((a,b)=>(a[0]==='')-(b[0]==='')||a[1].localeCompare(b[1],'pt-BR',{numeric:true}))}
const curto=t=>t.length>34?t.slice(0,32)+'…':t;
function resumo(G,d){const s=fl()[d];if(!s||!s.length)return 'Todos';if(s.length===1){const o=opcoes(G,d).find(x=>x[0]===s[0]);return curto(o?o[1]:s[0]||BR)}return s.length+' selecionados'}
function texto(){const G=ultimoG;if(!G)return '';return DIMS().filter(([d])=>ativo(d)).map(([d,n])=>n+': '+resumo(G,d)).join(' · ')}
function barra(G){ultimoG=G;const algum=DIMS().some(([d])=>ativo(d));
  const det=DIMS().filter(([d])=>!['regional','unidade'].includes(d)&&ativo(d)).length>0;
  const b=DIMS().map(([d,n])=>{const ops=opcoes(G,d),vazio=ops.length===1&&ops[0][0]==='';
    return `<div class="fl-s${ativo(d)?' on':''}"><div class="v3-lbl">${n}</div><button type="button" class="fl-b" data-fl="${d}" ${vazio?'disabled title="Ainda sem dados: vem da planilha do mês"':''} aria-haspopup="true"><b>${esc(vazio?'Sem dados':resumo(G,d))}</b><span aria-hidden="true">▾</span></button></div>`}).join('');
  return `<div class="panel fl-bar" data-nao-imprime><div class="fl-row">${b}${algum?'<button type="button" class="btn ghost fl-x" data-fl-limpar>Limpar filtros</button>':''}</div>
   ${G.detalhe?'':'<p class="hint" style="margin:8px 0 0">Cidade, Obra, Produto, Serviço, Insumo e Item vêm da planilha do mês (Caixa e auditoria › Subir planilha do mês). O FLUXO até o último mês fechado só traz Regional e Empresa.</p>'}
   ${det?`<p class="hint" style="margin:8px 0 0">Com filtro de Cidade, Obra, Produto, Serviço, Insumo ou Item, entram só os meses com movimentos do Caixa e auditoria${[...(G.mesesDet||[]),...(G.mesesMov||[])].length?' ('+[...(G.mesesDet||[]),...(G.mesesMov||[])].sort().map(p=>['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'][+p.slice(5)-1]+'/'+p.slice(2,4)).join(', ')+')':''}; o FLUXO dos outros meses e o orçado não têm esse detalhe. Item só existe a partir da planilha de nov/26.</p>`:''}</div>`}

// ---------- caixa de seleção (abre embaixo do botão)
let pop=null;// {d, stage:Set, ops, busca}
const MAX=400;
function desenhaLista(){if(!pop)return;const box=document.getElementById('flPop');if(!box)return;const q=pop.busca.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
  const vis=pop.ops.filter(([,t])=>!q||t.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().includes(q));pop.vis=vis;
  const todos=vis.length>0&&vis.every(([k])=>pop.stage.has(k));
  box.querySelector('.fl-all input').checked=todos;box.querySelector('.fl-all span').textContent=q?`Selecionar os ${vis.length} encontrados`:'Selecionar tudo';
  box.querySelector('.fl-list').innerHTML=vis.slice(0,MAX).map(([k,t],i)=>`<label class="fl-o"><input type="checkbox" data-fli="${i}" ${pop.stage.has(k)?'checked':''}><span>${esc(t)}</span></label>`).join('')
    +(vis.length>MAX?`<p class="hint" style="margin:6px 4px">Mostrando ${MAX} de ${vis.length}. Pesquise para achar os outros.</p>`:'')+(vis.length?'':'<p class="hint" style="margin:6px 4px">Nada encontrado.</p>');
  box.querySelector('.fl-n').textContent=pop.stage.size?pop.stage.size+' de '+pop.ops.length+' marcados':'Nenhum marcado = todos'}
function abrir(btn){fechar();const d=btn.dataset.fl,G=ultimoG;if(!G)return;const ops=opcoes(G,d),n=(DIMS().find(x=>x[0]===d)||[])[1]||d;
  pop={d,ops,busca:'',stage:new Set(fl()[d]||[])};
  const el=document.createElement('div');el.id='flPop';el.className='fl-pop';el.setAttribute('role','dialog');el.setAttribute('aria-label','Filtro '+n);
  el.innerHTML=`<div class="fl-h"><b>${esc(n)}</b><button type="button" class="fl-c" data-fl-fechar aria-label="Fechar">✕</button></div>
   <input type="search" class="fl-q" placeholder="Pesquisar ${esc(n.toLowerCase())}…" aria-label="Pesquisar" autocomplete="off">
   <label class="fl-o fl-all"><input type="checkbox"><span>Selecionar tudo</span></label>
   <div class="fl-list"></div>
   <div class="fl-f"><span class="fl-n hint"></span><span style="display:flex;gap:6px"><button type="button" class="btn ghost" data-fl-zerar>Limpar</button><button type="button" class="btn" data-fl-ok>Aplicar</button></span></div>`;
  document.body.appendChild(el);desenhaLista();
  const r=btn.getBoundingClientRect();if(innerWidth>640){el.style.top=(r.bottom+scrollY+6)+'px';el.style.left=Math.max(8,Math.min(r.left+scrollX,scrollX+innerWidth-el.offsetWidth-12))+'px'}
  el.querySelector('.fl-q').focus()}
function fechar(){const e=document.getElementById('flPop');if(e)e.remove();pop=null}
function ok(){if(!pop)return;const d=pop.d,s=[...pop.stage];const f=fl();if(!s.length||s.length===pop.ops.length)delete f[d];else f[d]=s;fechar();render(true)}
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-fl]');if(b){ev.preventDefault();if(pop&&pop.d===b.dataset.fl)fechar();else abrir(b);return}
  if(ev.target.closest('[data-fl-limpar]')){S.indic.fl={};fechar();render(true);return}
  const p=ev.target.closest('#flPop');if(!p){if(pop)fechar();return}
  if(ev.target.closest('[data-fl-fechar]'))return fechar();
  if(ev.target.closest('[data-fl-ok]'))return ok();
  if(ev.target.closest('[data-fl-zerar]')){pop.stage.clear();desenhaLista()}});
document.addEventListener('change',ev=>{if(!pop||!ev.target.closest('#flPop'))return;const t=ev.target;
  if(t.closest('.fl-all')){for(const [k] of pop.vis)t.checked?pop.stage.add(k):pop.stage.delete(k);desenhaLista();return}
  if(t.dataset.fli!=null){const k=pop.vis[+t.dataset.fli][0];t.checked?pop.stage.add(k):pop.stage.delete(k);desenhaLista()}});
document.addEventListener('input',ev=>{if(pop&&ev.target.classList.contains('fl-q')){pop.busca=ev.target.value;desenhaLista()}});
document.addEventListener('keydown',ev=>{if(!pop)return;if(ev.key==='Escape')fechar();else if(ev.key==='Enter'&&ev.target.classList.contains('fl-q')){ev.preventDefault();ok()}});
window.addEventListener('hashchange',fechar);

const css=document.createElement('style');css.textContent=`
.fl-bar{padding:12px 14px}
.fl-row{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end}
.fl-s{min-width:0;flex:1 1 128px;max-width:220px}
.fl-b{font:inherit;font-size:13px;font-weight:600;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:9px;padding:8px 10px;min-height:40px;width:100%;display:flex;justify-content:space-between;gap:6px;align-items:center;cursor:pointer;text-align:left}
.fl-b b{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.fl-b span{color:var(--ink-3);font-size:11px;flex:none}
.fl-b:disabled{color:var(--ink-3);cursor:default;background:var(--surface-2)}
.fl-s.on .fl-b{border-color:var(--brand,#0f5c63);box-shadow:inset 0 0 0 1px var(--brand,#0f5c63)}
.fl-s.on .v3-lbl{color:var(--brand,#0f5c63)}
.fl-pop{position:absolute;z-index:60;width:340px;max-width:calc(100vw - 16px);background:var(--surface);border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.18);padding:10px;display:flex;flex-direction:column;gap:6px}
.fl-h{display:flex;justify-content:space-between;align-items:center}
.fl-c{all:unset;cursor:pointer;padding:4px 8px;color:var(--ink-3)}
.fl-q{font:inherit;font-size:13px;border:1px solid var(--line);border-radius:8px;padding:8px 10px;background:var(--surface);color:var(--ink)}
.fl-list{max-height:280px;overflow:auto;border-top:1px solid var(--line);padding-top:4px}
.fl-o{display:flex;gap:8px;align-items:flex-start;padding:5px 4px;font-size:13px;cursor:pointer;border-radius:6px}
.fl-o:hover{background:var(--surface-2)}
.fl-o input{margin-top:2px;flex:none}
.fl-all{font-weight:700}
.fl-f{display:flex;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid var(--line);padding-top:8px}
@media (max-width:640px){.fl-s{flex:1 1 calc(50% - 10px);max-width:none}.fl-b{width:100%}.fl-pop{position:fixed;left:8px;right:8px;bottom:8px;width:auto;max-height:80vh}.fl-list{max-height:45vh}}
@media print{.fl-bar{display:none}}`;document.head.appendChild(css);

window.Filtros={aplicar,barra,texto,chave,opcoes};
})();
