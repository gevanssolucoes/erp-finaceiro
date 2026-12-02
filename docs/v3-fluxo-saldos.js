// ===================== Fluxo e saldos (Gevans Dados) · no padrão do Power BI de fluxo de caixa
// Duas abas, montadas só com as bases da empresa (dados_linhas, realizado pela data de caixa), sem extrato bancário:
//  · Fluxo de caixa: Seção › Grupo › Conta › Empresa, mês a mês, com saldo inicial, geração de caixa e saldo final
//  · Saldos: por mês (e dia), saldo inicial, entradas, saídas, movimentado e saldo final + entradas × saídas por empresa
// Saldos vêm sempre dos extratos (conciliação e auditoria do painel do Caixa e auditoria); sem extrato ficam em branco.
// Filtro C/D (entradas/saídas) vale para o sistema e para o extrato, para confrontar um com o outro.
// Não muda nenhuma tela existente: é um item novo do menu.
(()=>{
if(typeof S==='undefined'||typeof ROTAS==='undefined'||!window.FontesDados)return;
const P=S.fxs=S.fxs||{emp:null,tab:'fluxo',ano:null,tri:'',mes:'',un:'',bco:'',cd:'',ab:{},abM:{},cache:{}};P.fs=P.fs||'base';P.reg=P.reg||'';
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

async function linhas(emp){
  // grupo (painel com o FLUXO de todas as empresas): usa o fluxo do grupo inteiro, não só a base subida
  if(window.GrupoDados){try{const g=await GrupoDados.linhas(emp);if(g&&g.length)return g}catch(e){console.warn(e)}}
  const ck=emp+':';const I=S.indic=S.indic||{cache:{}};I.cache=I.cache||{};
  if(!I.cache[ck])I.cache[ck]=await todos(()=>sb.from('dados_linhas').select('empresa_id,base_id,tipo,competencia,data_caixa,conta_codigo,conta_nome,grupo_dre,valor,unidade').eq('empresa_id',emp).order('id'));return I.cache[ck].filter(l=>!/^(FAT|CMV)/i.test(l.conta_codigo||''))}
// extratos: conciliação (saldo inicial/final, entradas e saídas por conta) e linhas da auditoria, por mês, do painel do Caixa e auditoria
async function extratos(emp){if(P.cache['x:'+emp])return P.cache['x:'+emp];
  const {data}=await sb.from('dados_paineis').select('periodo,parte,conteudo').eq('empresa_id',emp).in('parte',['perguntas','resumo','auditoria']).order('periodo',{ascending:false});
  const conc={},lin=[],bancos=new Set();let sp=null;
  for(const r of data||[]){const c=r.conteudo||{};
    if(r.parte==='perguntas'&&c.saldo_partida?.data&&(!sp||c.saldo_partida.data>sp.data))sp=c.saldo_partida;
    if(r.parte==='perguntas'&&c.saldo_partida?.bancos)Object.keys(c.saldo_partida.bancos).forEach(b=>bancos.add(b));
    if(r.parte==='resumo')for(const x of c.conciliacao||[]){bancos.add(x.conta_bancaria);(conc[r.periodo]=conc[r.periodo]||{})[x.conta_bancaria]={rg:x.regional||'',si:+x.saldo_inicial||0,sf:+x.saldo_final_extrato||0,ee:+x.entradas_extrato||0,se:-Math.abs(+x.saidas_extrato||0)}}
    if(r.parte==='auditoria'&&c.rows){const {cols,dic,rows}=c;const ix=n=>cols.indexOf(n),iv=ix('valor_extrato'),idt=ix('data'),ib=ix('conta_bancaria'),is=ix('status');
      for(const a of rows){const v=a[iv];if(v==null||v==='')continue;const st=dic.status?dic.status[a[is]]:a[is];if(/^Repetido/.test(st||''))continue;lin.push({d:String(a[idt]).slice(0,10),v:+v,b:dic.conta_bancaria?dic.conta_bancaria[a[ib]]:a[ib]})}}}
  return P.cache['x:'+emp]={conc,lin,sp,bancos:[...bancos].sort()}}

async function vFluxoSaldos(){
  const emps=S.empresas;if(!emps.length)return semEmpresa();
  if(!emps.some(e=>e.id===P.emp))P.emp=(selEmp()[0]||emps[0]).id;const emp=P.emp;
  let ls;try{ls=await linhas(emp)}catch(e){return vazio('Fluxo e saldos ainda não ativado','<p style="margin:0">Falta aplicar no banco a atualização 0030 (Gevans Dados).</p>')}
  if(!ls.length)return vazio('Suba a primeira base','<p style="margin:0">O fluxo e os saldos aparecem assim que a empresa tiver uma base em Conexões de dados.</p>',podeEditar(emp)?'<button class="btn" data-v3go="conexoes">Subir dados</button>':'');
  const rs=ls.filter(l=>l.tipo==='realizado').map(l=>({d:(l.data_caixa||l.competencia).slice(0,10),v:+l.valor,g:l.grupo_dre||'_',c:(l.conta_codigo?l.conta_codigo+' ':'')+l.conta_nome,n:l.conta_nome,cod:l.conta_codigo,u:l.unidade||'',rg:l.regional||''}));
  // nome e grupo do plano de contas mandam (Cadastros), como nos Indicadores
  for(const r of rs){if(!r.cod)continue;const p=(S.contas||[]).find(c=>c.empresa_id===emp&&c.codigo===r.cod);if(p){r.n=p.nome;r.g=p.grupo_dre||r.g}}
  const regs=[...new Set(rs.map(r=>r.rg).filter(Boolean))].sort();if(P.reg&&!regs.includes(P.reg))P.reg='';
  const naReg=r=>!P.reg||r.rg===P.reg;
  const uns=[...new Set(rs.filter(naReg).map(r=>r.u).filter(Boolean))].sort();if(P.un&&!uns.includes(P.un))P.un='';
  const anos=[...new Set(rs.map(r=>r.d.slice(0,4)))].sort();if(!P.ano||!anos.includes(String(P.ano)))P.ano=anos.includes(HOJE.slice(0,4))?HOJE.slice(0,4):anos[anos.length-1];
  const X=await extratos(emp);const bcos=X.bancos;if(P.bco&&!bcos.includes(P.bco))P.bco='';
  const branco=!!P.bco; // conta bancária escolhida: o sistema não traz o banco, então o lado do sistema fica em branco
  const cdOk=v=>!P.cd||(P.cd==='C'?v>0:v<0);
  const doUn=rs.filter(r=>naReg(r)&&(!P.un||r.u===P.un)&&cdOk(r.v));
  const bSel=b=>!P.bco||b===P.bco;
  // saldos sempre do extrato (conciliação do mês); sem extrato, em branco
  const cM=m=>X.conc[P.ano+'-'+String(m+1).padStart(2,'0')];
  const somaB=(m,f)=>{const c=cM(m);if(!c)return null;const ks=Object.keys(c).filter(bSel);if(!ks.length)return null;return ks.reduce((x,b)=>x+c[b][f],0)};
  const meses=MS.map((_,i)=>i).filter(i=>(!P.tri||Math.floor(i/3)+1===+P.tri)&&(P.mes===''||i===+P.mes));
  const doAno=doUn.filter(r=>r.d.startsWith(P.ano));
  // saldo pela base do fluxo (padrão): parte do saldo informado (saldo de partida) ou do saldo inicial de um mês com extrato
  // e anda com o realizado da base; o extrato só alimenta a Auditoria por conta e a visão "Saldo pelo extrato"
  const doSaldo=rs.filter(r=>naReg(r)&&(!P.un||r.u===P.un)),net={};for(const r of doSaldo){const km=r.d.slice(0,7);net[km]=(net[km]||0)+r.v}
  const iniM={};let fonteB='';
  if(X.sp){const sp=X.sp,src=P.un&&sp.unidades?{[P.un]:sp.unidades[P.un]}:(sp.bancos||sp.unidades||{});const tot=Object.values(src).reduce((a,b)=>a+(+b||0),0),km=sp.data.slice(0,7);
    iniM[km]=tot-doSaldo.filter(r=>r.d.startsWith(km)&&r.d<=sp.data).reduce((a,r)=>a+r.v,0);fonteB='saldo informado em '+dt(sp.data)+'/'+sp.data.slice(2,4)}
  else{const p0=Object.keys(X.conc).sort()[0];if(p0&&!P.un){iniM[p0]=Object.values(X.conc[p0]).filter(b=>!P.reg||b.rg===P.reg).reduce((a,b)=>a+b.si,0);fonteB='saldo inicial do extrato de '+MS[+p0.slice(5)-1]+'/'+p0.slice(2,4)}}
  const kAnc=Object.keys(iniM)[0];
  if(kAnc){const ks=[...new Set([...Object.keys(net),kAnc,...MS.map((_,i)=>P.ano+'-'+String(i+1).padStart(2,'0'))])].sort(),i0=ks.indexOf(kAnc);
    for(let i=i0+1;i<ks.length;i++)iniM[ks[i]]=iniM[ks[i-1]]+(net[ks[i-1]]||0);for(let i=i0-1;i>=0;i--)iniM[ks[i]]=iniM[ks[i+1]]-(net[ks[i]]||0)}
  const kM=m=>P.ano+'-'+String(m+1).padStart(2,'0');
  const pelaBase=P.fs!=='extrato';
  const ini=m=>pelaBase?(branco||iniM[kM(m)]==null?null:iniM[kM(m)]):somaB(m,'si'),fim=m=>pelaBase?(branco||iniM[kM(m)]==null?null:iniM[kM(m)]+(net[kM(m)]||0)):somaB(m,'sf');
  const sel=(id,ops,v,rot)=>`<label class="hint">${rot}<br><select id="${id}" class="v3-sel">${ops.map(([a,b])=>`<option value="${esc(a)}" ${String(a)===String(v)?'selected':''}>${esc(b)}</option>`).join('')}</select></label>`;
  const topo=`<div class="fxs-fil">
    <div class="cx-fontes" role="tablist" style="margin:0">${[['fluxo','Fluxo de caixa'],['saldos','Saldos']].map(([a,b])=>`<button type="button" role="tab" aria-pressed="${P.tab===a}" data-fxstab="${a}">${b}</button>`).join('')}</div>
    ${emps.length>1?sel('fxsEmp',emps.map(e=>[e.id,nomeEmp(e)]),emp,'Empresa do app'):''}
    ${sel('fxsAno',anos.map(a=>[a,a]),P.ano,'Ano')}${sel('fxsTri',[['','Todos'],['1','1º tri'],['2','2º tri'],['3','3º tri'],['4','4º tri']],P.tri,'Trimestre')}
    ${sel('fxsMes',[['','Todos'],...MS.map((m,i)=>[String(i),m])],P.mes,'Mês')}
    ${sel('fxsCd',[['','C e D'],['C','Só C · entradas'],['D','Só D · saídas']],P.cd,'Movimento')}
    ${sel('fxsFs',[['base','Pela base do fluxo'],['extrato','Pelo extrato dos bancos']],P.fs,'Saldo')}
    ${sel('fxsBco',[['','Todos'+(bcos.length?' ('+bcos.length+')':'')],...bcos.map(b=>[b,b])],P.bco,'Banco')}
    ${regs.length>1?sel('fxsReg',[['','Todas ('+regs.length+')'],...regs.map(u=>[u,u])],P.reg,'Regional'):''}
    ${uns.length>1?sel('fxsUn',[['','Todas ('+uns.length+')'],...uns.map(u=>[u,u])],P.un,'Empresa'):''}</div>`;
  const temEx=Object.keys(X.conc).length>0;
  const nota=`<p class="hint" style="margin:8px 0 0">Sistema: realizado pela data de pagamento e recebimento, ${ls.fonte?'do '+esc(ls.fonte.nome)+', todas as empresas do grupo':'das bases da empresa'}. ${pelaBase?`Saldos pela base do fluxo${fonteB?': partem do '+esc(fonteB)+' e andam com o realizado da base':' (falta o saldo de partida: informe o saldo dos bancos de uma data)'}. O extrato alimenta a Auditoria por conta.`:`Saldos pelos extratos bancários${temEx?' (meses com extrato: '+Object.keys(X.conc).sort().map(p=>MS[+p.slice(5)-1]+'/'+p.slice(2,4)).join(', ')+')':''}; onde ainda não há extrato, fica em branco.`} Valores em R$ mil.</p>`;
  const aviso=branco?`<p class="hint" style="margin:0 0 10px;padding:8px 10px;border:1px dashed var(--line);border-radius:8px">${esc(P.bco)}: o sistema não traz a conta bancária, então o lado do sistema fica em branco; o lado do extrato mostra só esta conta.</p>`:'';
  let orig='';if(window.Origem){try{const {data:bs}=await sb.from('dados_bases').select('id,nome,atualizado_em').eq('empresa_id',emp);orig=Origem.notas({ctx:'fluxo',bs:[...(bs||[]),...(ls.fonte?[ls.fonte]:[])],ano:+P.ano,rows:ls.filter(l=>!P.reg||l.regional===P.reg).map(l=>({b:l.base_id,g:l.grupo_dre||'_',k:String(l.data_caixa||l.competencia).slice(0,7),v:+l.valor,tipo:l.tipo,nome:l.conta_nome}))})}catch(e){console.warn(e)}}
  return `<div class="v3 fxs">${topo}${aviso}${P.tab==='saldos'?(pelaBase?telaSaldosBase(doAno,meses,ini,fim,branco,doSaldo):telaSaldos(doAno,meses,ini,fim,X,cM,bSel,bcos,branco,cdOk)):telaFluxo(doAno,meses,ini,fim,branco,pelaBase?'base':'extrato')}${nota}${orig}</div>`}

function telaFluxo(rs,meses,ini,fim,branco,fonte){if(branco)rs=[];const ft=fonte==='base'?'base':'extrato';
  const vm=f=>meses.map(m=>f(m)),som=a=>a.reduce((x,y)=>x+(y||0),0);
  const por=(f)=>{const o=meses.map(()=>0);for(const r of rs.filter(f)){const i=meses.indexOf(+r.d.slice(5,7)-1);if(i>=0)o[i]+=r.v}return o};
  const td=(vals,tot=true)=>branco?vals.map(()=>'<td></td>').join('')+'<td></td>':vals.map(v=>`<td class="${v<0?'neg':''}">${v==null?'':k(v)}</td>`).join('')+(tot?`<td class="${som(vals)<0?'neg':''}"><b>${k(som(vals))}</b></td>`:'<td></td>');
  const si=vm(ini),sf=vm(fim);let h='';
  h+=`<tr class="sal"><td>Saldo inicial (${ft})</td>${si.map(v=>`<td>${v==null?'':k(v)}</td>`).join('')}<td>${si[0]==null?'':k(si[0])}</td></tr>`;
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
  h+=`<tr class="sal"><td>Saldo final (${ft})</td>${sf.map(v=>`<td class="${v<0?'neg':''}">${v==null?'':k(v)}</td>`).join('')}<td>${sf[sf.length-1]==null?'':k(sf[sf.length-1])}</td></tr>`;
  return `<div class="panel"><div class="v3-ph"><div><h2>Fluxo de caixa ${P.ano}</h2><p class="hint" style="margin:2px 0 0">Seção › Grupo › Conta › Empresa · clique para abrir</p></div></div>
   <div class="v3-mx"><table><thead><tr><th>Fluxo</th>${meses.map(m=>`<th>${MS[m]}</th>`).join('')}<th>Total</th></tr></thead><tbody>${h}</tbody></table></div></div>`}

function telaSaldos(rs,meses,ini,fim,X,cM,bSel,bcos,branco,cdOk){
  const C=P.cd!=='D',D=P.cd!=='C';const sm=(a,f)=>a.filter(f).reduce((x,r)=>x+r.v,0),v=x=>x==null?'':k(x),ng=x=>x!=null&&x<0?'neg':'';
  const cols=[['Saldo inicial','ext',1],['Entradas (C)','sis',C],['Saídas (D)','sis',D],['Entradas (C)','ext',C],['Saídas (D)','ext',D],['Saldo final','ext',1]].filter(c=>c[2]);
  const linha=(rot,cl,si,se,ss,ee,es,sf)=>{const val={0:si,1:se,2:ss,3:ee,4:es,5:sf};const idx=[0,...(C?[1]:[]),...(D?[2]:[]),...(C?[3]:[]),...(D?[4]:[]),5];
    return `<tr class="${cl}"><td>${rot}</td>${idx.map(i=>`<td class="${ng(val[i])}">${i===5&&val[i]!=null?'<b>'+v(val[i])+'</b>':v(val[i])}</td>`).join('')}</tr>`};
  const exL=m=>X.lin.filter(l=>+l.d.slice(5,7)-1===m&&l.d.startsWith(P.ano)&&bSel(l.b)&&cdOk(l.v));
  const exT=(m,f)=>{const c=cM(m);if(!c)return null;const ks=Object.keys(c).filter(bSel);if(!ks.length)return null;return ks.reduce((x,b)=>x+c[b][f],0)};
  let h='',t={se:0,ss:0,ee:null,es:null};
  for(const m of meses){const ms=branco?[]:rs.filter(r=>+r.d.slice(5,7)-1===m),a=!!P.abM[m];
    const se=branco?null:sm(ms,r=>r.v>0),ss=branco?null:sm(ms,r=>r.v<0),ee=exT(m,'ee'),es=exT(m,'se');
    if(!branco){t.se+=se;t.ss+=ss}if(ee!=null){t.ee=(t.ee||0)+ee;t.es=(t.es||0)+es}
    h+=linha(`<button class="tg" data-fxsm="${m}">${a?'▾ ':'▸ '}${MS[m]}/${String(P.ano).slice(2)}</button>`,a?'sec':'',ini(m),se,ss,ee,es,fim(m));
    if(!a)continue;const c=cM(m)||{};
    for(const b of bcos.filter(bSel)){const x=c[b];h+=linha(esc(b),'l2',x?x.si:null,null,null,x?x.ee:null,x?x.se:null,x?x.sf:null)}
    const el=exL(m),dias=[...new Set([...ms.map(r=>r.d),...el.map(l=>l.d)])].sort();
    for(const d of dias){const md=ms.filter(r=>r.d===d),ed=el.filter(l=>l.d===d);
      h+=linha(dt(d),'l3',null,branco?null:sm(md,r=>r.v>0),branco?null:sm(md,r=>r.v<0),ed.length?sm(ed,l=>l.v>0):null,ed.length?sm(ed,l=>l.v<0):null,null)}}
  h+=linha('Período','tot',ini(meses[0]),branco?null:t.se,branco?null:t.ss,t.ee,t.es,fim(meses[meses.length-1]));
  const head=`<tr><th rowspan="2">Período</th><th rowspan="2">Saldo inicial<br><small>extrato</small></th><th colspan="${(C?1:0)+(D?1:0)}">Sistema</th><th colspan="${(C?1:0)+(D?1:0)}">Extrato do banco</th><th rowspan="2">Saldo final<br><small>extrato</small></th></tr><tr>${C?'<th>Entradas (C)</th>':''}${D?'<th>Saídas (D)</th>':''}${C?'<th>Entradas (C)</th>':''}${D?'<th>Saídas (D)</th>':''}</tr>`;
  // por conta bancária no período: só extrato
  const porB=bcos.filter(bSel).map(b=>{let ee=null,es=null,sf=null;for(const m of meses){const x=(cM(m)||{})[b];if(x){ee=(ee||0)+x.ee;es=(es||0)+x.se;sf=x.sf}}return [b,ee,es,sf]});
  return `<div class="grid" style="display:grid;grid-template-columns:1fr;gap:14px;align-items:start">
   <div class="panel" style="margin:0"><div class="v3-ph"><div><h2>Saldos ${P.ano}</h2><p class="hint" style="margin:2px 0 0">Mês › conta bancária › dia · sistema × extrato lado a lado · saldos do extrato</p></div></div>
    <div class="v3-mx"><table><thead>${head}</thead><tbody>${h}</tbody></table></div></div>
   <div class="panel" style="margin:0"><div class="v3-ph"><div><h2>Receitas e despesas por banco</h2><p class="hint" style="margin:2px 0 0">extrato do período filtrado · em branco onde ainda não há extrato</p></div></div>
    <div class="v3-mx" style="max-height:none"><table><thead><tr><th>Conta bancária</th>${C?'<th>Receitas (C)</th>':''}${D?'<th>Despesas (D)</th>':''}<th>Saldo final</th></tr></thead><tbody>${porB.map(([b,ee,es,sf])=>`<tr><td>${esc(b)}</td>${C?`<td>${v(ee)}</td>`:''}${D?`<td class="${ng(es)}">${v(es)}</td>`:''}<td class="${ng(sf)}">${v(sf)}</td></tr>`).join('')||`<tr><td colspan="4">Nenhuma conta bancária cadastrada.</td></tr>`}</tbody></table></div></div></div>`}

// saldos pela base do fluxo: mês › dia, com saldo do dia; e entradas e saídas por empresa
function telaSaldosBase(rs,meses,ini,fim,branco,doSaldo){const C=P.cd!=='D',D=P.cd!=='C',v=x=>x==null?'':k(x),ng=x=>x!=null&&x<0?'neg':'';
  const sm=(a,f)=>a.filter(f).reduce((x,r)=>x+r.v,0);let h='',te=0,ts=0;
  const lin=(rot,cl,si,e,s_,sf)=>`<tr class="${cl}"><td>${rot}</td><td class="${ng(si)}">${v(si)}</td>${C?`<td>${v(e)}</td>`:''}${D?`<td class="neg">${v(s_)}</td>`:''}<td class="${ng(sf)}">${sf!=null?'<b>'+v(sf)+'</b>':''}</td></tr>`;
  for(const m of meses){const ms=branco?[]:rs.filter(r=>+r.d.slice(5,7)-1===m),a=!!P.abM[m],e=branco?null:sm(ms,r=>r.v>0),s_=branco?null:sm(ms,r=>r.v<0);if(!branco){te+=e;ts+=s_}
    h+=lin(`<button class="tg" data-fxsm="${m}">${a?'▾ ':'▸ '}${MS[m]}/${String(P.ano).slice(2)}</button>`,a?'sec':'',ini(m),e,s_,fim(m));if(!a||branco)continue;
    const todosM=doSaldo.filter(r=>r.d.startsWith(P.ano+'-'+String(m+1).padStart(2,'0')));let run=ini(m);
    for(const d of [...new Set(todosM.map(r=>r.d))].sort()){const md=ms.filter(r=>r.d===d);if(run!=null)run+=todosM.filter(r=>r.d===d).reduce((x,r)=>x+r.v,0);
      h+=lin(dt(d),'l3',null,sm(md,r=>r.v>0),sm(md,r=>r.v<0),run)}}
  h+=lin('Período','tot',ini(meses[0]),branco?null:te,branco?null:ts,fim(meses[meses.length-1]));
  const us=[...new Set(rs.map(r=>r.u||'Sem empresa'))].sort().map(u=>{const x=rs.filter(r=>(r.u||'Sem empresa')===u&&meses.includes(+r.d.slice(5,7)-1));return [u,sm(x,r=>r.v>0),sm(x,r=>r.v<0)]});
  return `<div style="display:grid;grid-template-columns:1fr;gap:14px">
   <div class="panel" style="margin:0"><div class="v3-ph"><div><h2>Saldos ${P.ano} · pela base do fluxo</h2><p class="hint" style="margin:2px 0 0">Mês › dia · saldo do dia = saldo anterior + o que entrou − o que saiu na base · troque para "Pelo extrato dos bancos" no filtro Saldo</p></div></div>
    <div class="v3-mx"><table><thead><tr><th>Período</th><th>Saldo inicial</th>${C?'<th>Entradas (C)</th>':''}${D?'<th>Saídas (D)</th>':''}<th>Saldo final</th></tr></thead><tbody>${h}</tbody></table></div></div>
   <div class="panel" style="margin:0"><div class="v3-ph"><div><h2>Receitas e despesas por empresa</h2><p class="hint" style="margin:2px 0 0">base do fluxo · período filtrado</p></div></div>
    <div class="v3-mx" style="max-height:none"><table><thead><tr><th>Empresa</th>${C?'<th>Receitas (C)</th>':''}${D?'<th>Despesas (D)</th>':''}<th>Líquido</th></tr></thead><tbody>${branco?'':us.map(([u,e,s_])=>`<tr><td>${esc(u)}</td>${C?`<td>${v(e)}</td>`:''}${D?`<td class="neg">${v(s_)}</td>`:''}<td class="${ng(e+s_)}"><b>${v(e+s_)}</b></td></tr>`).join('')}</tbody></table></div></div></div>`}
document.addEventListener('click',ev=>{const t=ev.target.closest('[data-fxstab]');if(t){P.tab=t.dataset.fxstab;render(true);return}
  const a=ev.target.closest('[data-fxsab]');if(a){const key=a.dataset.fxsab;P.ab[key]=key.includes('|')?!P.ab[key]:P.ab[key]===false;render(true);return}
  const m=ev.target.closest('[data-fxsm]');if(m){P.abM[m.dataset.fxsm]=!P.abM[m.dataset.fxsm];render(true)}});
document.addEventListener('change',ev=>{const t=ev.target,map={fxsEmp:'emp',fxsAno:'ano',fxsTri:'tri',fxsMes:'mes',fxsUn:'un',fxsReg:'reg',fxsBco:'bco',fxsCd:'cd',fxsFs:'fs'};if(!map[t.id])return;P[map[t.id]]=t.value;
  if(t.id==='fxsTri')P.mes='';if(t.id==='fxsMes'&&t.value!=='')P.tri='';if(t.id==='fxsEmp'){P.un='';P.bco='';P.reg=''}if(t.id==='fxsReg')P.un='';render(true)});

if(!ROTAS.some(x=>x[0]==='fluxo-saldos'))ROTAS.push(['fluxo-saldos','Fluxo e saldos']);
TITULOS['fluxo-saldos']='Fluxo e saldos';VIEWS['fluxo-saldos']=vFluxoSaldos;
})();
