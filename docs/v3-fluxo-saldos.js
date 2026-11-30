// ===================== Fluxo e saldos (Gevans Dados) · no padrão do Power BI de fluxo de caixa
// Duas abas, montadas só com as bases da empresa (dados_linhas, realizado pela data de caixa), sem extrato bancário:
//  · Fluxo de caixa: Seção › Grupo › Conta › Empresa, mês a mês, com saldo inicial, geração de caixa e saldo final
//  · Saldos: por mês (e dia), saldo inicial, entradas, saídas, movimentado e saldo final + entradas × saídas por empresa
// O saldo parte de um ponto conhecido: saldo_partida dentro do painel (dados_paineis.conteudo.saldo_partida = {data, unidades:{nome:valor}} ou {data,total})
// ou, se não houver, a soma dos saldos iniciais da conciliação do painel do Caixa e auditoria (dia 1 do mês).
// Não muda nenhuma tela existente: é um item novo do menu.
(()=>{
if(typeof S==='undefined'||typeof ROTAS==='undefined'||!window.FontesDados)return;
const P=S.fxs=S.fxs||{emp:null,tab:'fluxo',ano:null,tri:'',mes:'',un:'',bco:'',ab:{},abM:{},cache:{}};
const MS=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const SEC=[['op','Fluxo operacional',['receita_bruta','deducoes','custos','despesas_operacionais','ir_csll','outras']],['fin','Fluxo financeiro',['resultado_financeiro']],['nop','Não operacional, investimentos e financiamentos',['nao_operacional','_']]];
const nomeG=g=>g==='_'?'Sem grupo da DRE':(GRUPOS[g]||g);
const k=v=>{const t=Math.round(v/1000);return t===0?'–':(t<0?'−':'')+Math.abs(t).toLocaleString('pt-BR')};
const kR=v=>(v<0?'−':'')+'R$ '+Math.abs(Math.round(v)).toLocaleString('pt-BR');
const dt=d=>d.slice(8,10)+'/'+d.slice(5,7);

const css=document.createElement('style');css.textContent=`
.fxs .fxs-fil{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-bottom:12px}
.fxs tr.sec td{font-weight:700;background:var(--surface-2)}
.fxs tr.tot td{font-weight:700;background:var(--surface-2);border-top:2px solid var(--line)}
.fxs tr.sal td{font-weight:700;color:var(--ink)}
.fxs tr.l2 td:first-child{padding-left:22px}.fxs tr.l3 td:first-child{padding-left:38px;color:var(--ink-2)}.fxs tr.l4 td:first-child{padding-left:54px;color:var(--ink-3)}
.fxs .neg{color:var(--bad)}
.fxs button.tg{all:unset;cursor:pointer}
.fxs-bars{display:grid;gap:10px}
.fxs-bar{display:grid;grid-template-columns:minmax(90px,180px) 1fr;gap:10px;align-items:center;font-size:13px}
.fxs-bar .t{display:grid;gap:3px}.fxs-bar i{display:block;height:12px;border-radius:3px;min-width:2px}
.fxs-bar small{color:var(--ink-2);font-size:11.5px}
`;document.head.appendChild(css);

async function linhas(emp){const ck=emp+':';const I=S.indic=S.indic||{cache:{}};I.cache=I.cache||{};
  if(!I.cache[ck])I.cache[ck]=await todos(()=>sb.from('dados_linhas').select('empresa_id,tipo,competencia,data_caixa,conta_codigo,conta_nome,grupo_dre,valor,unidade').eq('empresa_id',emp).order('id'));return I.cache[ck]}
async function ancora(emp){if(P.cache['a:'+emp]!==undefined)return P.cache['a:'+emp];let a=null;
  const {data}=await sb.from('dados_paineis').select('periodo,parte,conteudo').eq('empresa_id',emp).in('parte',['perguntas','resumo']).order('periodo',{ascending:false});
  const s=(data||[]).map(r=>r.conteudo?.saldo_partida).find(x=>x&&x.data);
  if(s)a={data:s.data,bancos:s.bancos||null,un:s.unidades||null,total:s.total??Object.values(s.unidades||{}).reduce((x,y)=>x+ +y,0),fonte:s.fonte||''};
  else{const r=(data||[]).find(r=>r.parte==='resumo'&&r.conteudo?.conciliacao?.length);
    if(r){const [y,m]=r.periodo.split('-').map(Number);const d=new Date(Date.UTC(y,m-1,0)).toISOString().slice(0,10);
      a={data:d,un:null,bancos:Object.fromEntries(r.conteudo.conciliacao.map(c=>[c.conta_bancaria,+c.saldo_inicial||0])),total:r.conteudo.conciliacao.reduce((x,c)=>x+(+c.saldo_inicial||0),0),fonte:'saldo inicial dos bancos na conciliação de '+MS[m-1]+'/'+y}}}
  return P.cache['a:'+emp]=a}

async function vFluxoSaldos(){
  const emps=S.empresas;if(!emps.length)return semEmpresa();
  if(!emps.some(e=>e.id===P.emp))P.emp=(selEmp()[0]||emps[0]).id;const emp=P.emp;
  let ls;try{ls=await linhas(emp)}catch(e){return vazio('Fluxo e saldos ainda não ativado','<p style="margin:0">Falta aplicar no banco a atualização 0030 (Gevans Dados).</p>')}
  if(!ls.length)return vazio('Suba a primeira base','<p style="margin:0">O fluxo e os saldos aparecem assim que a empresa tiver uma base em Conexões de dados.</p>',podeEditar(emp)?'<button class="btn" data-v3go="conexoes">Subir dados</button>':'');
  const rs=ls.filter(l=>l.tipo==='realizado').map(l=>({d:(l.data_caixa||l.competencia).slice(0,10),v:+l.valor,g:l.grupo_dre||'_',c:(l.conta_codigo?l.conta_codigo+' ':'')+l.conta_nome,n:l.conta_nome,cod:l.conta_codigo,u:l.unidade||''}));
  // nome e grupo do plano de contas mandam (Cadastros), como nos Indicadores
  for(const r of rs){if(!r.cod)continue;const p=(S.contas||[]).find(c=>c.empresa_id===emp&&c.codigo===r.cod);if(p){r.n=p.nome;r.g=p.grupo_dre||r.g}}
  const uns=[...new Set(rs.map(r=>r.u).filter(Boolean))].sort();if(P.un&&!uns.includes(P.un))P.un='';
  const anos=[...new Set(rs.map(r=>r.d.slice(0,4)))].sort();if(!P.ano||!anos.includes(String(P.ano)))P.ano=anos.includes(HOJE.slice(0,4))?HOJE.slice(0,4):anos[anos.length-1];
  const A=await ancora(emp);const bcos=A?.bancos?Object.keys(A.bancos):[];if(P.bco&&!bcos.includes(P.bco))P.bco='';
  const branco=!!P.bco; // conta bancária escolhida: sem extrato ainda, os valores ficam em branco
  const doUn=rs.filter(r=>!P.un||r.u===P.un);
  // saldo em uma data (fim do dia): ponto conhecido ± o que entrou e saiu entre as datas
  const base=A?(P.un&&A.un?(+A.un[P.un]||0):(P.un?null:A.total)):null;
  const saldoAte=d=>{if(base==null)return null;let s=base;for(const r of doUn){if(r.d<=d&&r.d>A.data)s+=r.v;else if(r.d>d&&r.d<=A.data)s-=r.v}return s};
  const meses=MS.map((_,i)=>i).filter(i=>(!P.tri||Math.floor(i/3)+1===+P.tri)&&(P.mes===''||i===+P.mes));
  const doAno=doUn.filter(r=>r.d.startsWith(P.ano));
  const ini=m=>saldoAte(new Date(Date.UTC(+P.ano,m,0)).toISOString().slice(0,10)),fim=m=>saldoAte(new Date(Date.UTC(+P.ano,m+1,0)).toISOString().slice(0,10));
  const sel=(id,ops,v,rot)=>`<label class="hint">${rot}<br><select id="${id}" class="v3-sel">${ops.map(([a,b])=>`<option value="${esc(a)}" ${String(a)===String(v)?'selected':''}>${esc(b)}</option>`).join('')}</select></label>`;
  const topo=`<div class="fxs-fil">
    <div class="cx-fontes" role="tablist" style="margin:0">${[['fluxo','Fluxo de caixa'],['saldos','Saldos']].map(([a,b])=>`<button type="button" role="tab" aria-pressed="${P.tab===a}" data-fxstab="${a}">${b}</button>`).join('')}</div>
    ${emps.length>1?sel('fxsEmp',emps.map(e=>[e.id,nomeEmp(e)]),emp,'Empresa do app'):''}
    ${sel('fxsAno',anos.map(a=>[a,a]),P.ano,'Ano')}${sel('fxsTri',[['','Todos'],['1','1º tri'],['2','2º tri'],['3','3º tri'],['4','4º tri']],P.tri,'Trimestre')}
    ${sel('fxsMes',[['','Todos'],...MS.map((m,i)=>[String(i),m])],P.mes,'Mês')}
    ${sel('fxsBco',[['','Todos'+(bcos.length?' ('+bcos.length+')':'')],...bcos.map(b=>[b,b])],P.bco,'Banco')}
    ${uns.length>1?sel('fxsUn',[['','Todas ('+uns.length+')'],...uns.map(u=>[u,u])],P.un,'Empresa'):''}</div>`;
  const nota=`<p class="hint" style="margin:8px 0 0">Realizado pela data de pagamento e recebimento, a partir das bases da empresa (sem extrato bancário). ${A?(base==null?'Saldo por empresa indisponível: o ponto de partida só tem o total.':'Saldo calculado a partir de '+kR(base)+' em '+dt(A.data)+'/'+A.data.slice(0,4)+(A.fonte?' ('+esc(A.fonte)+')':'')+'.'):'Sem saldo de partida cadastrado: as linhas de saldo ficam em branco.'} Valores em R$ mil.</p>`;
  const aviso=branco?`<p class="hint" style="margin:0 0 10px;padding:8px 10px;border:1px dashed var(--line);border-radius:8px">${esc(P.bco)}: os valores por conta bancária ficam em branco até o extrato do banco entrar no app.</p>`:'';
  return `<div class="v3 fxs">${topo}${aviso}${P.tab==='saldos'?telaSaldos(doAno,meses,ini,fim,saldoAte,doUn,bcos,branco):telaFluxo(doAno,meses,ini,fim,branco)}${nota}</div>`}

function telaFluxo(rs,meses,ini,fim,branco){if(branco){rs=[];ini=fim=()=>null}
  const vm=f=>meses.map(m=>f(m)),som=a=>a.reduce((x,y)=>x+(y||0),0);
  const por=(f)=>{const o=meses.map(()=>0);for(const r of rs.filter(f)){const i=meses.indexOf(+r.d.slice(5,7)-1);if(i>=0)o[i]+=r.v}return o};
  const td=(vals,tot=true)=>branco?vals.map(()=>'<td></td>').join('')+'<td></td>':vals.map(v=>`<td class="${v<0?'neg':''}">${v==null?'':k(v)}</td>`).join('')+(tot?`<td class="${som(vals)<0?'neg':''}"><b>${k(som(vals))}</b></td>`:'<td></td>');
  const si=vm(ini),sf=vm(fim);let h='';
  h+=`<tr class="sal"><td>Saldo inicial</td>${si.map(v=>`<td>${v==null?'':k(v)}</td>`).join('')}<td>${si[0]==null?'':k(si[0])}</td></tr>`;
  const ger=meses.map(()=>0);
  for(const [sk,sn,gs] of SEC){const rsS=rs.filter(r=>gs.includes(r.g));if(!rsS.length&&!branco)continue;const vS=por(r=>gs.includes(r.g));vS.forEach((v,i)=>ger[i]+=v);
    const ab=P.ab[sk]!==false;h+=`<tr class="sec"><td><button class="tg" data-fxsab="${sk}">${ab?'▾':'▸'} ${esc(sn)}</button></td>${td(vS)}</tr>`;if(!ab)continue;
    for(const g of gs){const rG=rsS.filter(r=>r.g===g);if(!rG.length)continue;const kg=sk+'|'+g,abG=!!P.ab[kg];
      h+=`<tr class="l2"><td><button class="tg" data-fxsab="${esc(kg)}">${abG?'▾':'▸'} ${esc(nomeG(g))}</button></td>${td(por(r=>r.g===g))}</tr>`;if(!abG)continue;
      const cs=[...new Set(rG.map(r=>r.c))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
      for(const c of cs){const rC=rG.filter(r=>r.c===c),kc=kg+'|'+c,abC=!!P.ab[kc],us=[...new Set(rC.map(r=>r.u).filter(Boolean))];
        h+=`<tr class="l3"><td title="${esc(c)}">${us.length>1?`<button class="tg" data-fxsab="${esc(kc)}">${abC?'▾':'▸'} ${esc(rC[0].n)}</button>`:esc(rC[0].n)}</td>${td(por(r=>r.g===g&&r.c===c))}</tr>`;
        if(abC&&us.length>1)for(const u of us)h+=`<tr class="l4"><td>${esc(u)}</td>${td(por(r=>r.g===g&&r.c===c&&r.u===u))}</tr>`}}}
  h+=`<tr class="tot"><td>Geração de caixa</td>${td(ger)}</tr>`;
  h+=`<tr class="sal"><td>Saldo final</td>${sf.map(v=>`<td class="${v<0?'neg':''}">${v==null?'':k(v)}</td>`).join('')}<td>${sf[sf.length-1]==null?'':k(sf[sf.length-1])}</td></tr>`;
  return `<div class="panel"><div class="v3-ph"><div><h2>Fluxo de caixa ${P.ano}</h2><p class="hint" style="margin:2px 0 0">Seção › Grupo › Conta › Empresa · clique para abrir</p></div></div>
   <div class="v3-mx"><table><thead><tr><th>Fluxo</th>${meses.map(m=>`<th>${MS[m]}</th>`).join('')}<th>Total</th></tr></thead><tbody>${h}</tbody></table></div></div>`}

function telaSaldos(rs,meses,ini,fim,saldoAte,todosUn,bcos,branco){const B6='<td></td>'.repeat(5);
  const mov=m=>rs.filter(r=>+r.d.slice(5,7)-1===m);const sm=(a,f)=>a.filter(f).reduce((x,r)=>x+r.v,0);
  let h='',tE=0,tS=0;
  for(const m of meses){const ms=mov(m),e=sm(ms,r=>r.v>0),s=sm(ms,r=>r.v<0);tE+=e;tS+=s;const a=!!P.abM[m],si=ini(m),sf=fim(m);
    if(branco){h+=`<tr class="${a?'sec':''}"><td><button class="tg" data-fxsm="${m}">${a?'▾ ':'▸ '}${MS[m]}/${String(P.ano).slice(2)}</button></td>${B6}</tr>`;if(a)h+=`<tr class="l2"><td>${esc(P.bco)}</td>${B6}</tr>`;continue}
    h+=`<tr class="${a?'sec':''}"><td><button class="tg" data-fxsm="${m}">${ms.length||bcos.length?(a?'▾ ':'▸ '):''}${MS[m]}/${String(P.ano).slice(2)}</button></td><td>${si==null?'':k(si)}</td><td>${k(e)}</td><td class="neg">${k(s)}</td><td class="${e+s<0?'neg':''}">${k(e+s)}</td><td class="${sf<0?'neg':''}"><b>${sf==null?'':k(sf)}</b></td></tr>`;
    if(a)for(const b of bcos)h+=`<tr class="l2" title="depende do extrato do banco"><td>${esc(b)}</td>${B6}</tr>`;
    if(a){const dias=[...new Set(ms.map(r=>r.d))].sort();for(const d of dias){const md=ms.filter(r=>r.d===d),de=sm(md,r=>r.v>0),ds=sm(md,r=>r.v<0),f=saldoAte(d);
      h+=`<tr class="l3"><td>${dt(d)}</td><td>${f==null?'':k(f-de-ds)}</td><td>${k(de)}</td><td class="neg">${k(ds)}</td><td class="${de+ds<0?'neg':''}">${k(de+ds)}</td><td class="${f<0?'neg':''}">${f==null?'':k(f)}</td></tr>`}}}
  const si0=ini(meses[0]),sfN=fim(meses[meses.length-1]);
  if(branco)h+=`<tr class="tot"><td>Período</td>${B6}</tr>`;else h+=`<tr class="tot"><td>Período</td><td>${si0==null?'':k(si0)}</td><td>${k(tE)}</td><td class="neg">${k(tS)}</td><td class="${tE+tS<0?'neg':''}">${k(tE+tS)}</td><td>${sfN==null?'':k(sfN)}</td></tr>`;
  // entradas × saídas por empresa (no Power BI é por banco; aqui as bases não trazem o banco)
  const per=branco?[]:rs.filter(r=>meses.includes(+r.d.slice(5,7)-1));const us=[...new Set(per.map(r=>r.u||'Empresa'))];
  const bars=us.map(u=>{const x=per.filter(r=>(r.u||'Empresa')===u);return [u,sm(x,r=>r.v>0),-sm(x,r=>r.v<0)]}).sort((a,b)=>b[1]+b[2]-a[1]-a[2]);
  const mx=Math.max(1,...bars.flatMap(b=>[b[1],b[2]]));
  return `<div class="grid" style="display:grid;grid-template-columns:1fr;gap:14px;align-items:start">
   <div class="panel" style="margin:0"><div class="v3-ph"><div><h2>Saldos ${P.ano}</h2><p class="hint" style="margin:2px 0 0">Mês › dia · clique no mês para ver os dias</p></div></div>
    <div class="v3-mx"><table><thead><tr><th>Período</th><th>Saldo inicial</th><th>Entradas</th><th>Saídas</th><th>Movimentado</th><th>Saldo final</th></tr></thead><tbody>${h}</tbody></table></div></div>
   <div class="panel" style="margin:0"><div class="v3-ph"><div><h2>Receitas e despesas por banco</h2><p class="hint" style="margin:2px 0 0">em branco até o extrato de cada conta entrar no app</p></div></div>
    <div class="v3-mx" style="max-height:none"><table><thead><tr><th>Conta bancária</th><th>Receitas</th><th>Despesas</th><th>Saldo</th></tr></thead><tbody>${(P.bco?[P.bco]:bcos).map(b=>`<tr><td>${esc(b)}</td><td></td><td></td><td></td></tr>`).join('')||'<tr><td colspan="4">Nenhuma conta bancária cadastrada.</td></tr>'}</tbody></table></div>
    <div class="v3-ph" style="margin-top:16px"><div><h2>Entradas × saídas por empresa</h2><p class="hint" style="margin:2px 0 0">período filtrado · R$ mil</p></div></div>
    <div class="fxs-bars">${branco?'<p class="hint">Em branco: filtro de banco ativo.</p>':''}${bars.map(([u,e,s])=>`<div class="fxs-bar"><b style="overflow-wrap:anywhere">${esc(u)}</b><div class="t"><i style="width:${e/mx*100}%;background:var(--v3-in-bar,#2f9e6f)"></i><small>Entradas ${k(e)}</small><i style="width:${s/mx*100}%;background:var(--v3-out-bar,#d65a4a)"></i><small>Saídas ${k(-s)}</small></div></div>`).join('')||(branco?'':'<p class="hint">Sem movimento no período.</p>')}</div></div></div>`}

document.addEventListener('click',ev=>{const t=ev.target.closest('[data-fxstab]');if(t){P.tab=t.dataset.fxstab;render(true);return}
  const a=ev.target.closest('[data-fxsab]');if(a){const key=a.dataset.fxsab;P.ab[key]=key.includes('|')?!P.ab[key]:P.ab[key]===false;render(true);return}
  const m=ev.target.closest('[data-fxsm]');if(m){P.abM[m.dataset.fxsm]=!P.abM[m.dataset.fxsm];render(true)}});
document.addEventListener('change',ev=>{const t=ev.target,map={fxsEmp:'emp',fxsAno:'ano',fxsTri:'tri',fxsMes:'mes',fxsUn:'un',fxsBco:'bco'};if(!map[t.id])return;P[map[t.id]]=t.value;
  if(t.id==='fxsTri')P.mes='';if(t.id==='fxsMes'&&t.value!=='')P.tri='';if(t.id==='fxsEmp'){P.un='';P.bco=''}render(true)});

if(!ROTAS.some(x=>x[0]==='fluxo-saldos'))ROTAS.push(['fluxo-saldos','Fluxo e saldos']);
TITULOS['fluxo-saldos']='Fluxo e saldos';VIEWS['fluxo-saldos']=vFluxoSaldos;
})();
