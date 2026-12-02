// ===================== De onde vêm os valores (DRE e Fluxo de caixa)
// Faixa "De onde vêm estes valores" no topo das telas e, em cada conta, uma etiqueta com a base de origem
// (clique na etiqueta: base, tipo de conexão, data da última atualização, lançamentos no ano e código da conta).
(()=>{
if(typeof S==='undefined')return;
const ORIG={excel:'Planilha Excel',csv:'Arquivo CSV',pdf:'PDF',web:'Link de API',sql:'Banco SQL',manual:'Lançado à mão'};
const O={bs:[],porConta:{},porBase:{},ano:null};
const dtH=s=>{if(!s)return '';const d=new Date(s);return d.toLocaleDateString('pt-BR')+' '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})};
const mA=s=>{const MS=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];return s?MS[+s.slice(5,7)-1]+'/'+s.slice(2,4):''};
// banco SQL: mostra o tipo e o nome do banco, sem o endereço do servidor
const detalhe=b=>{const d=b.detalhe||'';if(b.origem==='sql'){const p=d.split(' · ');const banco=d.split(' / ')[1];return [p[0],banco].filter(Boolean).join(' · ')}return d};
const chave=(cod,nome)=>cod?'c:'+cod:'n:'+(nome||'');
const nomeG=g=>g==='_'||!g?'Sem grupo da DRE':(typeof GRUPOS!=='undefined'&&GRUPOS[g])||g;

// ls = linhas salvas (com base_id), bs = dados_bases da empresa, ano = ano da tela; filtro = quais linhas a tela usa
function preparar(ls,bs,ano,filtro){O.bs=bs;O.ano=String(ano);O.porConta={};O.porBase={};
  const nomeB=Object.fromEntries(bs.map(b=>[b.id,b]));
  for(const l of ls){if(filtro&&!filtro(l))continue;const b=nomeB[l.base_id];if(!b)continue;
    const pb=O.porBase[b.id]=O.porBase[b.id]||{n:0,nAno:0,de:'',ate:'',tipos:new Set(),grupos:{}};
    const c=String(l.competencia||'');pb.n++;pb.tipos.add(l.tipo);if(!pb.de||c<pb.de)pb.de=c;if(c>pb.ate)pb.ate=c;
    const doAno=String(l.data_caixa||c).startsWith(O.ano)||c.startsWith(O.ano);
    if(doAno){pb.nAno++;if(l.tipo==='realizado'){const g=l.grupo_dre||'_';pb.grupos[g]=(pb.grupos[g]||0)+Math.abs(+l.valor||0)}}
    const k=chave(l.conta_codigo,l.conta_nome),pc=O.porConta[k]=O.porConta[k]||{};const x=pc[b.id]=pc[b.id]||{n:0,nAno:0};x.n++;if(doAno)x.nAno++}
  if(window.V3BI)window.V3BI.origem=true}

const TIPOS={realizado:'realizado',orcado:'orçado',forecast:'forecast'};
function painel(titulo,regras){const usadas=O.bs.filter(b=>O.porBase[b.id]);if(!usadas.length&&!regras)return '';
  const lin=usadas.map(b=>{const p=O.porBase[b.id];const gs=Object.entries(p.grupos).sort((a,c)=>c[1]-a[1]).slice(0,4).map(([g])=>nomeG(g));
    return `<tr><td><b>${esc(b.nome)}</b><br><span class="hint">${esc(ORIG[b.origem]||b.origem||'')}${detalhe(b)?' · '+esc(detalhe(b)):''}</span></td>
      <td>${gs.length?esc(gs.join(', ')):'<span class="hint">sem realizado no ano</span>'}<br><span class="hint">${[...p.tipos].map(t=>TIPOS[t]||t).join(', ')}</span></td>
      <td>${mA(p.de)} a ${mA(p.ate)}</td><td style="text-align:right">${p.nAno.toLocaleString('pt-BR')}<br><span class="hint">${p.n.toLocaleString('pt-BR')} no total</span></td><td>${dtH(b.atualizado_em)}</td></tr>`}).join('');
  return `<details class="origem" data-nao-imprime ${O.aberto?'open':''}><summary><b>De onde vêm estes valores</b> <span class="hint">· ${usadas.length} ${usadas.length===1?'base':'bases'}${usadas.length?' · última atualização '+dtH(usadas.map(b=>b.atualizado_em).sort().pop()):''} · clique na etiqueta de cada conta para ver a origem dela</span></summary>
    ${usadas.length?`<div class="cx-wrap" style="margin-top:8px"><table class="cx-tab"><thead><tr><th>Base</th><th>O que alimenta</th><th>Período</th><th style="text-align:right">Lançamentos ${O.ano}</th><th>Atualizada em</th></tr></thead><tbody>${lin}</tbody></table></div>`:''}
    ${regras?`<div style="margin-top:8px;font-size:12.5px"><b>Regras usadas:</b> ${regras}</div>`:''}</details>`}

// etiqueta da conta (id do motor: "código nome"); some quando só há uma base, porque a faixa do topo já diz tudo
function chip(id){const inf=window.V3BI&&window.V3BI.INFO[id];const pc=inf&&(O.porConta[chave(inf.codigo,inf.nome)]||O.porConta[chave('',inf.nome)]);if(!pc)return '';
  const ids=Object.keys(pc);const b=O.bs.find(x=>x.id===ids[0]);const txt=ids.length>1?ids.length+' bases':(b?b.nome:'');
  const curto=ids.length>1?txt:(txt.split(/\s+/)[0]||txt).slice(0,14);
  return ` <button type="button" class="orig-chip" data-orig="${esc(id)}" title="De onde vem: ${esc(txt)} (clique para ver)">${esc(curto)}</button>`}

function detalheConta(id){const inf=window.V3BI.INFO[id]||{};const pc=O.porConta[chave(inf.codigo,inf.nome)]||O.porConta[chave('',inf.nome)]||{};
  return `<b>${esc(inf.nome||id)}</b>${inf.codigo?` <span class="hint">código ${esc(inf.codigo)}</span>`:''}<br>Grupo: ${esc(nomeG(inf.grupo))}`
   +Object.entries(pc).map(([bid,x])=>{const b=O.bs.find(y=>y.id===bid)||{};return `<div style="margin-top:6px;padding-top:6px;border-top:1px solid var(--line)">Base <b>${esc(b.nome||'')}</b><br><span class="hint">${esc(ORIG[b.origem]||b.origem||'')}${detalhe(b)?' · '+esc(detalhe(b)):''}</span><br>${x.nAno.toLocaleString('pt-BR')} lançamentos em ${O.ano} (${x.n.toLocaleString('pt-BR')} no total)<br><span class="hint">atualizada em ${dtH(b.atualizado_em)}</span></div>`}).join('')}

const css=document.createElement('style');css.textContent=`
details.origem{margin:8px 0 10px;padding:8px 12px;border:1px solid var(--line);border-radius:8px;background:var(--surface-2);font-size:13px}
details.origem summary{cursor:pointer}
.orig-chip{all:unset;position:relative;z-index:2;cursor:pointer;font-size:10.5px;line-height:1;padding:3px 6px;margin-left:6px;border-radius:10px;border:1px solid var(--line);color:var(--ink-2);background:var(--surface);white-space:nowrap;vertical-align:middle}
.orig-chip:hover,.orig-chip:focus-visible{border-color:var(--ink-3);color:var(--ink)}
.orig-pop{position:fixed;z-index:999;max-width:320px;padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink);box-shadow:0 6px 24px rgba(0,0,0,.18);font-size:12.5px;line-height:1.4}
@media print{.orig-chip{display:none}}`;document.head.appendChild(css);
const fechar=()=>document.querySelectorAll('.orig-pop').forEach(p=>p.remove());
document.addEventListener('click',ev=>{const c=ev.target.closest('[data-orig]');if(!c){if(!ev.target.closest('.orig-pop'))fechar();return}
  ev.stopPropagation();ev.preventDefault();fechar();const p=document.createElement('div');p.className='orig-pop';p.innerHTML=detalheConta(c.dataset.orig);document.body.appendChild(p);
  const r=c.getBoundingClientRect(),w=p.offsetWidth,h=p.offsetHeight;p.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px';p.style.top=(r.bottom+h+8<innerHeight?r.bottom+6:Math.max(8,r.top-h-6))+'px'},true);
document.addEventListener('toggle',ev=>{if(ev.target.matches&&ev.target.matches('details.origem'))O.aberto=ev.target.open},true);
addEventListener('scroll',fechar,true);addEventListener('hashchange',fechar);

// Fluxo de caixa diário (Gestor): os valores vêm dos lançamentos do próprio app
const gestor=`<details class="origem" data-nao-imprime><summary><b>De onde vêm estes valores</b> <span class="hint">· lançamentos do app e bancos cadastrados</span></summary>
  <div style="margin-top:8px;font-size:12.5px"><b>Realizado:</b> contas a pagar e a receber marcadas como pagas, pela data do pagamento ou do recebimento (lançamentos do app, importados ou digitados).
  <b>Em aberto:</b> parcelas ainda não pagas, pela data de vencimento. <b>Saldos:</b> saldo inicial de cada conta bancária cadastrada (menu Bancos) mais as parcelas pagas nela.
  O filtro de banco usa a conta bancária informada em cada lançamento.</div></details>`;

window.Origem={preparar,painel,chip,gestor,limpar:()=>{O.bs=[];O.porConta={};O.porBase={};if(window.V3BI)window.V3BI.origem=false}};
})();
