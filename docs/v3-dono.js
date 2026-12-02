// ===================== 5 perguntas do dono (Gevans Dados)
// 1 Estamos tendo lucro? (DRE)  2 Por que falta dinheiro? (ciclo de caixa e ponte lucro → caixa)
// 3 Posso dar esse desconto? (margem de contribuição)  4 Dá para contratar? (ponto de equilíbrio + orçamento)
// 5 Vale pegar o empréstimo? (retorno x juro)
// Números da base da empresa (dados_linhas: DRE por competência + data de pagamento). Quando a base não separa
// regional/empresa (ex.: Grupo Brasil Terrenos), o recorte vem do painel de perguntas (fluxo de caixa por regional › cidade › empresa).
(()=>{
if(typeof S==='undefined'||typeof VIEWS==='undefined')return;
const F=window.FontesDados;
const D=S.dono=Object.assign({emp:null,ver:'',per:'u3',d:5,sal:3000,enc:80,val:100000,tx:2,pz:12,ret:3},S.dono||{});
const css=document.createElement('style');css.textContent=`
.dn{display:grid;gap:14px}.dn-top{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-end}
.dn-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:14px}
.dn-q{display:flex;flex-direction:column;gap:10px;margin:0}.dn-h{display:flex;gap:10px;align-items:baseline}
.dn-h span{font:700 22px/1 var(--mono,monospace);color:var(--accent,#0f766e)}.dn-h h3{margin:0;font-size:16px}
.dn-a{font-size:14.5px;line-height:1.45}.dn-a b.g{color:var(--good,#15803d)}.dn-a b.r{color:var(--bad,#b91c1c)}.dn-a b.w{color:var(--warn,#b45309)}
.dn-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px}
.dn-k div{background:var(--surface-2);border-radius:8px;padding:8px 10px}.dn-k small{display:block;color:var(--ink-3);font-size:11.5px}.dn-k b{font-size:15px}
.dn-t{width:100%;border-collapse:collapse;font-size:13px}.dn-t td{padding:4px 6px;border-bottom:1px solid var(--line)}.dn-t td:last-child{text-align:right;white-space:nowrap}
.dn-t tr.tot td{font-weight:700;border-top:2px solid var(--line)}
.dn-sim{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;background:var(--surface-2);border-radius:8px;padding:8px 10px}
.dn-sim label{display:flex;flex-direction:column;font-size:11.5px;color:var(--ink-3);gap:2px}.dn-sim input{width:110px}
.dn-src{font-size:11.5px;color:var(--ink-3)}
@media (max-width:640px){.dn-g{grid-template-columns:1fr}}`;document.head.appendChild(css);

const RX_FORA=/amortiza|principal|empr[eé]stimo|financiamento|compra (de )?ativo|imobilizado|transfer[eê]ncia entre|aplica[cç][aã]o financeira|resgate de aplica/i;
const mil=v=>{const a=Math.abs(v);const s=a>=1e6?(a/1e6).toLocaleString('pt-BR',{maximumFractionDigits:2})+' mi':Math.round(a/1000).toLocaleString('pt-BR')+' mil';return (v<0?'−':'')+'R$ '+s};
const pc=(x,d=1)=>x==null||!isFinite(x)?'—':(x*100).toLocaleString('pt-BR',{maximumFractionDigits:d})+'%';
const dias=x=>x==null||!isFinite(x)?'—':Math.round(x)+' dias';
const nomeMes=m=>MESES[+m.slice(5,7)-1]+'/'+m.slice(2,4);
const nomeEmp_=e=>String(e).replace(/^\d+-/,'').toLowerCase().replace(/(^|\s)\S/g,x=>x.toUpperCase()).replace(/\b(Ltda|Spe|Eireli|S\/a)\b/gi,x=>x.toUpperCase());

async function linhas(emp){const ck=emp+':';const I=S.indic=S.indic||{cache:{}};I.cache=I.cache||{};
  if(!I.cache[ck])I.cache[ck]=await todos(()=>sb.from('dados_linhas').select('empresa_id,tipo,competencia,data_caixa,conta_codigo,conta_nome,grupo_dre,valor,unidade').eq('empresa_id',emp).order('id'));return I.cache[ck]}
const PAIN={};
async function painel(emp){if(PAIN[emp]!==undefined)return PAIN[emp];
  const {data}=await sb.from('dados_paineis').select('periodo,conteudo').eq('empresa_id',emp).eq('parte','perguntas').order('periodo',{ascending:false}).limit(1);
  const c=data?.[0]?.conteudo;PAIN[emp]=c&&Array.isArray(c.linhas)&&c.linhas.some(l=>l[0]&&l[2])?c:null;return PAIN[emp]}

async function vDono(aba){const emps=S.empresas;if(!emps.length)return semEmpresa();
  if(!emps.some(e=>e.id===D.emp))D.emp=(selEmp()[0]||emps[0]).id;const emp=D.emp;
  const [ls,pn]=await Promise.all([linhas(emp),painel(emp)]);
  if(!ls.length&&!pn)return `<div class="panel"><p>Esta empresa ainda não tem base. Traga os dados em <a href="#conexoes">Conexões de dados</a>.</p></div>`;
  const temUn=ls.some(l=>l.unidade),usaPn=!temUn&&!!pn;
  // ---------- recortes: grupo inteiro, regional (painel), empresa (unidade da base ou painel)
  const regs=usaPn?[...new Set(pn.linhas.map(l=>l[0]))].sort():[];
  const ems=temUn?[...new Set(ls.map(l=>l.unidade).filter(Boolean))].sort():usaPn?[...new Set(pn.linhas.map(l=>l[2]))].sort((a,b)=>nomeEmp_(a).localeCompare(nomeEmp_(b),'pt-BR')):[];
  if(D.ver&&!(D.ver.startsWith('r:')&&regs.includes(D.ver.slice(2)))&&!(D.ver.startsWith('e:')&&ems.includes(D.ver.slice(2))))D.ver='';
  const vt=D.ver.slice(0,1),vv=D.ver.slice(2),nomeVer=!D.ver?'grupo inteiro':vt==='r'?'regional '+vv:nomeEmp_(vv);
  // ---------- meses com realizado (sem o mês corrente, que ainda está aberto)
  const hoje=new Date(),mAtual=hoje.getFullYear()+'-'+String(hoje.getMonth()+1).padStart(2,'0');
  const {rows}=F.deLinhasSalvas(ls);const R=window.regrasDRE?window.regrasDRE(rows):rows;
  const mesesR=[...new Set(R.filter(r=>r.tipo==='realizado'&&r.c.grupo_dre==='receita_bruta').map(r=>r.comp.slice(0,7)))].filter(m=>m<mAtual).sort();
  const mesesP=usaPn?[...Array(10).keys()].map(i=>'2026-'+String(i+1).padStart(2,'0')):[];
  const todosM=mesesR.length?mesesR:mesesP;if(!todosM.length)return `<div class="panel"><p>Ainda não há meses realizados na base desta empresa.</p></div>`;
  const ult=todosM[todosM.length-1],PER={u1:['Último mês',[ult]],u3:['Últimos 3 meses',todosM.slice(-3)],ano:['Ano até agora',todosM.filter(m=>m.slice(0,4)===ult.slice(0,4))]};
  if(!PER[D.per])D.per='u3';const [perNome,M]=PER[D.per],nM=M.length,MS=new Set(M);
  const perTxt=`${perNome.toLowerCase()} (${nM>1?nomeMes(M[0])+' a '+nomeMes(M[nM-1]):nomeMes(M[0])})`;
  // ---------- DRE por competência no período e no recorte
  const unOk=r=>!(D.ver&&vt==='e'&&temUn)||r.emp===vv;
  const dreAgg=tipo=>{const g={};R.forEach(r=>{if(r.tipo!==tipo||!MS.has(r.comp.slice(0,7))||!unOk(r))return;g[r.c.grupo_dre]=(g[r.c.grupo_dre]||0)+r.v});return g};
  // com painel por regional › empresa (Grupo), tudo vai pelo fluxo do painel: a DRE carregada não cobre todas as empresas do grupo
  const recorteSemDRE=usaPn;
  let G=dreAgg('realizado'),O=dreAgg('orcado');
  // painel (caixa) no recorte: rec, cus, obra, fin (+sub)
  const FINK=new Set(['adm','afac','emp','div','fin']);
  const pnSum=()=>{const t={rec:0,cus:0,obra:0,fin:0,emp:0,div:0,orec:0,ocus:0,oobra:0};if(!usaPn)return t;
    for(const l of pn.linhas){if(D.ver&&(vt==='r'?l[0]!==vv:l[2]!==vv))continue;const k=FINK.has(l[3])?'fin':l[3];
      for(const m of M){if(m.slice(0,4)!=='2026')continue;const i=+m.slice(5,7)-1;const v=((l[6]||[])[i]||0)*1000,o=((l[5]||[])[i]||0)*1000;/* painel em R$ mil */t[k]=(t[k]||0)+v;if('o'+k in t)t['o'+k]+=o;if(l[3]==='emp')t.emp+=v;if(l[3]==='div')t.div+=v}}return t};
  const P=pnSum();
  const g=k=>G[k]||0,o=k=>O[k]||0;
  let rb,ded,cus,desp,fin,out,ir,naoOp,fonte;
  if(recorteSemDRE){rb=P.rec;ded=0;cus=P.obra;desp=P.cus;fin=0;out=0;ir=0;naoOp=0;fonte='caixa'}
  else{rb=g('receita_bruta');ded=g('deducoes');cus=g('custos');desp=g('despesas_operacionais');fin=g('resultado_financeiro');out=g('outras');ir=g('ir_csll');naoOp=g('nao_operacional');fonte='dre'}
  const rl=rb+ded,lb=rl+cus,rop=lb+desp,lucro=rop+fin+out+ir;
  const oLucro=recorteSemDRE?P.orec+P.ocus+P.oobra:['receita_bruta','deducoes','custos','despesas_operacionais','resultado_financeiro','outras','ir_csll'].reduce((a,k)=>a+o(k),0);
  const temOrc=Math.abs(oLucro)>1||Math.abs(recorteSemDRE?P.orec:o('receita_bruta'))>1;
  const chipF=fonte==='caixa'?'<span class="chip warn" title="O resultado vem do fluxo de caixa por empresa (recebimentos − custos, despesas e obra), porque a DRE por competência carregada não cobre todas as empresas do grupo">pelo caixa</span>':'<span class="chip info">DRE · competência</span>';
  // ---------- 1. lucro
  const mg=rb?lucro/rb:null,mL=lucro/nM;
  const q1v=lucro>=0?`<b class="g">Sim.</b> Lucro de <b>${mil(lucro)}</b> em ${perTxt}, margem de ${pc(mg)} sobre a receita.`:`<b class="r">Não.</b> Prejuízo de <b>${mil(lucro)}</b> em ${perTxt} (${pc(mg)} da receita).`;
  const lucMes=M.map(m=>{let v=0;R.forEach(r=>{if(r.tipo==='realizado'&&r.comp.slice(0,7)===m&&unOk(r)&&!['nao_operacional'].includes(r.c.grupo_dre))v+=r.v});return [m,v]});
  const q1=card(1,'Estamos tendo lucro?',q1v+(temOrc?` Orçado no período: ${mil(oLucro)}.`:''),
    kpis([['Receita bruta',mil(rb)],['Receita líquida',mil(rl)],['Lucro bruto',mil(lb)+' · '+pc(rb?lb/rb:null)],['Resultado',mil(lucro)]])
    +(fonte==='dre'&&nM>1?`<table class="dn-t">${lucMes.map(([m,v])=>`<tr><td>${nomeMes(m)}</td><td style="color:${v<0?'var(--bad)':'inherit'}">${mil(v)}</td></tr>`).join('')}</table>`:'')
    +`<p class="dn-src">${chipF} ${fonte==='caixa'?'Resultado = recebimentos − custos, despesas e obra, sem empréstimos, aportes e dividendos. A DRE por competência carregada não cobre todas as empresas do grupo; com ela, a resposta passa a ser pela DRE.':'A resposta está na DRE, não no saldo do banco: o banco mostra o dinheiro que entrou e saiu, a DRE mostra o que a operação gerou.'}</p>`);
  // ---------- 2. ciclo de caixa e ponte lucro → caixa
  let ent=0,pagOp=0,fora=0,pmrN=0,pmrD=0,pmpN=0,pmpD=0;
  if(!usaPn){for(const l of ls){if(l.tipo!=='realizado'||!l.data_caixa||F.soDRE(l.conta_codigo))continue;if(D.ver&&vt==='e'&&l.unidade!==vv)continue;
      const v=+l.valor||0,dc=l.data_caixa.slice(0,7);
      if(MS.has(dc)){if(RX_FORA.test(l.conta_nome||'')&&!/juro/i.test(l.conta_nome||''))fora+=v;else if(v>0)ent+=v;else pagOp+=v}
      if(MS.has(String(l.competencia).slice(0,7))){const dd=(new Date(l.data_caixa)-new Date(l.competencia))/864e5;if(!isFinite(dd))continue;
        if(l.grupo_dre==='receita_bruta'&&v>0){pmrN+=v*dd;pmrD+=v}else if(v<0&&['custos','despesas_operacionais'].includes(l.grupo_dre)){pmpN+=-v*dd;pmpD+=-v}}}}
  else{ent=P.rec;pagOp=P.cus+P.obra;fora=P.fin}
  const caixa=ent+pagOp+fora,pmr=pmrD?pmrN/pmrD:null,pmp=pmpD?pmpN/pmpD:null;
  const a=ent-rb,b=pagOp-(ded+cus+desp+fin+out+ir),c=fora;
  const ponte=usaPn?[['Resultado operacional (recebimentos − custos, despesas e obra)',lucro],['Financeiro (empréstimos, aportes, dividendos)',c]]:[['Lucro da DRE',lucro],['Entradas de caixa − vendas da DRE',a],[usaPn?'Pagamentos (custos, despesas e obra) − custos da DRE':'Pagamentos − custos e despesas da DRE (inclui compra para estoque)',b],[usaPn?'Financeiro (empréstimos, aportes, dividendos)':'Empréstimos, imobilizado e aplicações',c]];
  const maior=ponte.slice(1).sort((x,y)=>x[1]-y[1])[0]||ponte[0];
  const q2v=caixa<lucro-1?`O caixa gerou <b>${mil(caixa)}</b>, ${mil(lucro-caixa).replace('−','')} a menos que o lucro. O que mais segurou o dinheiro: <b class="r">${esc(maior[0].toLowerCase())}</b> (${mil(maior[1])}).`
    :`O caixa gerou <b>${mil(caixa)}</b> em ${perTxt}, ${caixa>=lucro?'acima':'perto'} do lucro de ${mil(lucro)}.`;
  const ciclo=pmr!=null&&pmp!=null?pmr-pmp:null;
  const q2=card(2,'Por que falta dinheiro se estamos vendendo?',q2v+(ciclo!=null?` Você recebe em média em <b>${dias(pmr)}</b> e paga em <b>${dias(pmp)}</b>: ${ciclo>0?`<b class="r">financia ${dias(ciclo)} dos clientes</b> com o próprio caixa.`:`<b class="g">recebe ${dias(-ciclo)} antes de pagar</b>.`}`:''),
    (ciclo!=null?kpis([['Prazo médio de recebimento',dias(pmr)],['Prazo médio de pagamento',dias(pmp)],['Ciclo (sem estoque)',dias(ciclo)]]):'')
    +`<table class="dn-t">${ponte.map(([n,v])=>`<tr><td>${esc(n)}</td><td>${mil(v)}</td></tr>`).join('')}<tr class="tot"><td>Caixa gerado no período</td><td>${mil(caixa)}</td></tr></table>`
    +`<p class="dn-src">${usaPn?'<span class="chip warn">pelo caixa</span> Prazos de receber e pagar precisam das datas de venda e de pagamento por lançamento; esta base traz o caixa por mês.':'Prazos pelas datas da base (competência × pagamento). Falta o prazo de estoque: traga a view de estoque para fechar o ciclo completo.'}</p>`);
  // ---------- 3. margem de contribuição e desconto
  const mc=rb+ded+cus,mcp=rb?mc/rb:null,rbM=rb/nM,d=Math.max(0,+D.d||0)/100;
  const extra=mcp!=null&&d<mcp?mcp/(mcp-d)-1:null;
  const q3v=mcp==null?'Sem receita no período para calcular a margem.':d>=mcp?`<b class="r">Não dá.</b> Com ${pc(d,0)} de desconto, cada venda passa a dar prejuízo: a margem de contribuição é ${pc(mcp)}.`
    :`Margem de contribuição de <b>${pc(mcp)}</b>. Com <b>${pc(d,0)}</b> de desconto, precisa vender <b class="${extra>.25?'r':extra>.1?'w':'g'}">${pc(extra,0)} a mais</b> (cerca de ${mil(rbM*extra)} por mês) só para ganhar o mesmo de hoje.`;
  const q3=card(3,'Posso dar esse desconto?',q3v,
    kpis([['Receita média/mês',mil(rbM)],['Custos variáveis',mil(ded+cus)],['Margem de contribuição',mil(mc)+' · '+pc(mcp)]])
    +sim([['d','Desconto (%)',D.d,0.5]])
    +`<p class="dn-src">${chipF} Custos variáveis = ${fonte==='caixa'?'obra (custo dos lotes)':'impostos e taxas sobre venda + CMV e fretes'}. Conta: a margem perdida no desconto precisa voltar em volume.</p>`);
  // ---------- 4. ponto de equilíbrio e orçamento
  const fixos=-(desp+fin+out)/nM,pe=mcp>0?fixos/mcp:null,folga=pe!=null?rbM-pe:null;
  const custoP=(+D.sal||0)*(1+(+D.enc||0)/100),pe2=mcp>0?(fixos+custoP)/mcp:null,lucroM=lucro/nM;
  const oDesp=recorteSemDRE?P.ocus:o('despesas_operacionais'),folgaOrc=temOrc?(desp-oDesp):null;
  const q4v=pe==null?'Sem margem de contribuição positiva: hoje nenhum volume de vendas cobre os custos fixos.'
    :`Ponto de equilíbrio de <b>${mil(pe)}</b> de receita por mês; vocês vendem <b>${mil(rbM)}</b> (${folga>=0?`<b class="g">folga de ${mil(folga)}</b>`:`<b class="r">faltam ${mil(-folga)}</b>`}). Uma pessoa a mais (${mil(custoP)}/mês com encargos) leva o equilíbrio para <b>${mil(pe2)}</b>: ${lucroM>=custoP?'<b class="g">dá, o lucro mensal cobre</b>':rbM>=pe2?'<b class="w">dá no limite</b>':'<b class="r">só se vender mais</b> '+mil(pe2-rbM)+' por mês'}.`;
  const q4=card(4,'Dá para contratar mais uma pessoa?',q4v,
    kpis([['Custos fixos/mês',mil(fixos)],['Ponto de equilíbrio',pe!=null?mil(pe):'—'],['Lucro médio/mês',mil(lucroM)],...(folgaOrc!=null?[['Despesas × orçado',(folgaOrc>=0?'abaixo ':'acima ')+mil(Math.abs(folgaOrc))]]:[])])
    +sim([['sal','Salário (R$)',D.sal,100],['enc','Encargos e benefícios (%)',D.enc,5]])
    +`<p class="dn-src">${chipF} ${fonte==='caixa'?'Fixos = custos e despesas (sem obra).':'Fixos = despesas operacionais + financeiras e outras.'} Equilíbrio = fixos ÷ margem de contribuição.${folgaOrc!=null?' Orçamento: despesas do período comparadas com o orçado.':' Sem orçamento carregado para comparar.'}</p>`);
  // ---------- 5. empréstimo
  const tx=(+D.tx||0)/100,n=Math.max(1,Math.round(+D.pz||1)),V=+D.val||0,ret=(+D.ret||0)/100;
  const parc=tx?V*tx/(1-Math.pow(1+tx,-n)):V/n,jurT=parc*n-V,ganho=V*ret*n;
  let jurPg=0,amort=0;
  if(!usaPn)for(const l of ls){if(l.tipo!=='realizado'||!l.data_caixa||!MS.has(l.data_caixa.slice(0,7)))continue;if(D.ver&&vt==='e'&&l.unidade!==vv)continue;const nm=l.conta_nome||'';if(/juro/i.test(nm))jurPg+=+l.valor||0;else if(/amortiza|empr[eé]stimo|financiamento/i.test(nm))amort+=+l.valor||0}
  else amort=P.emp;
  const cxM=caixa/nM;
  const q5v=`${ret>tx?`<b class="g">Vale</b>, se o dinheiro render ${pc(ret)} ao mês: acima do juro de ${pc(tx)}.`:`<b class="r">Não vale</b>: o retorno de ${pc(ret)} ao mês não paga o juro de ${pc(tx)}.`} Em ${n} meses, ${mil(V)} custam <b>${mil(jurT)}</b> de juros e devem render ${mil(ganho)}. Parcela de <b>${mil(parc)}</b>/mês ${cxM>=parc?'<b class="g">cabe</b>':'<b class="r">não cabe</b>'} no caixa gerado hoje (${mil(cxM)}/mês).`;
  const q5=card(5,'Vale a pena pegar esse empréstimo?',q5v,
    kpis([['Parcela',mil(parc)],['Juros totais',mil(jurT)],['Retorno esperado',mil(ganho)],[usaPn?'Financeiro no período':'Juros pagos no período',usaPn?mil(P.fin):mil(jurPg)],...(!usaPn?[['Amortizações no período',mil(amort)]]:[])])
    +sim([['val','Valor (R$)',D.val,1000],['tx','Juro (% ao mês)',D.tx,0.1],['pz','Prazo (meses)',D.pz,1],['ret','Retorno do uso (% ao mês)',D.ret,0.1]])
    +`<p class="dn-src">Só vale se o retorno do que vai ser feito com o dinheiro (estoque, máquina, obra) for maior que o juro, e a parcela couber no caixa.</p>`);
  // ---------- tela
  const selE=emps.length>1?`<label class="hint">Empresa<br><select id="dnEmp" class="v3-sel">${emps.map(e=>`<option value="${e.id}" ${e.id===emp?'selected':''}>${esc(nomeEmp(e))}</option>`).join('')}</select></label>`:'';
  const selV=`<label class="hint">Ver<br><select id="dnVer" class="v3-sel"><option value="">Grupo inteiro</option>${regs.length?`<optgroup label="Regional">${regs.map(r=>`<option value="r:${esc(r)}" ${D.ver==='r:'+r?'selected':''}>${esc(r)}</option>`).join('')}</optgroup>`:''}${ems.length?`<optgroup label="Empresa">${ems.map(e=>`<option value="e:${esc(e)}" ${D.ver==='e:'+e?'selected':''}>${esc(nomeEmp_(e))}</option>`).join('')}</optgroup>`:''}</select></label>`;
  const selP=`<label class="hint">Período<br><select id="dnPer" class="v3-sel">${Object.entries(PER).map(([k,[n]])=>`<option value="${k}" ${D.per===k?'selected':''}>${n}</option>`).join('')}</select></label>`;
  return `<div class="dn"><div class="dn-top"><p class="hint" style="margin:0;max-width:640px">As cinco perguntas que o dono faz, respondidas com os números da base: <b>${esc(nomeVer)}</b>, ${perTxt}. Nas perguntas 3, 4 e 5, mude os valores para simular.</p><div style="display:flex;gap:10px;flex-wrap:wrap">${selE}${selV}${selP}</div></div>
   <div class="dn-g" style="grid-template-columns:minmax(0,920px)">${[q1,q2,q3,q4,q5][(+aba||1)-1]}</div></div>`}
function card(n,t,resp,corpo){return `<section class="panel dn-q"><div class="dn-h"><span>${String(n).padStart(2,'0')}</span><h3>${t}</h3></div><div class="dn-a">${resp}</div>${corpo}</section>`}
function kpis(xs){return `<div class="dn-k">${xs.map(([t,v])=>`<div><small>${t}</small><b>${v}</b></div>`).join('')}</div>`}
function sim(xs){return `<div class="dn-sim" data-nao-imprime>${xs.map(([k,t,v,st])=>`<label>${t}<input type="number" data-dn="${k}" value="${v}" step="${st}" min="0"></label>`).join('')}</div>`}
document.addEventListener('change',ev=>{const t=ev.target;
  if(t.id==='dnEmp'){D.emp=t.value;D.ver='';render(true)}else if(t.id==='dnVer'){D.ver=t.value;render(true)}else if(t.id==='dnPer'){D.per=t.value;render(true)}
  else if(t.dataset&&t.dataset.dn){D[t.dataset.dn]=+t.value||0;const id=t.dataset.dn;render(true).then?.(()=>document.querySelector(`[data-dn="${id}"]`)?.focus())}});

// as 5 perguntas entram como abas da Visão executiva (uma tela só)
const ABAS=[['geral','Visão geral'],['1','1 · Lucro'],['2','2 · Falta de caixa'],['3','3 · Desconto'],['4','4 · Contratar'],['5','5 · Empréstimo']];
const vExec=VIEWS.perguntas;
VIEWS.perguntas=async()=>{if(!ABAS.some(a=>a[0]===D.aba))D.aba='geral';
  const bar=`<div class="cx-fontes" role="tablist" aria-label="Visão executiva" style="margin:0 0 12px">${ABAS.map(([k,n])=>`<button type="button" role="tab" aria-pressed="${D.aba===k}" data-dnaba="${k}">${n}</button>`).join('')}</div>`;
  return bar+(D.aba==='geral'?await vExec():await vDono(D.aba))};
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-dnaba]');if(b){D.aba=b.dataset.dnaba;render(true)}});
})();
