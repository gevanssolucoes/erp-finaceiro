// ===================== Gevans Dados · Caixa e auditoria: "Subir planilha do mês"
// O cliente escolhe a planilha do mês (abas Banco, Transferências, Tarifas, Recebimento e Pagamentos, como a
// "Completo - Fluxo de Caixa.xlsx") e o app monta sozinho o painel do mês: movimentos classificados no fluxo,
// conferência com o extrato conta a conta, auditoria linha a linha e divergências. Mesmas regras usadas até aqui:
//  · transferência na mesma empresa = entre contas; de outra empresa = aporte; para outra = distribuição
//  · tarifas: EntSai 0 = entrada, 1 = saída; aplicação: entrada = receita, saída = imposto sobre aplicação
//  · Taxa ADM 4% da receita de quem não é Matriz nem Independente, como receita da empresa 3
//  · classificação no fluxo pela chave Empresa-Obra-Produto-Serviço-Insumo do painel anterior (de-para vale por cima)
// Subir o mesmo mês de novo troca o painel daquele mês (não duplica).
(()=>{
const S_=v=>v==null?'None':String(v);
const cod=x=>S_(x==null?'':x).split(' - ')[0].trim();
const num=v=>typeof v==='number'&&isFinite(v)?v:0;
const r2=v=>Math.round(v*100)/100;
const z2=n=>String(n).padStart(2,'0');
const dia=v=>{if(v==null||v==='')return null;if(v instanceof Date)return v.getFullYear()+'-'+z2(v.getMonth()+1)+'-'+z2(v.getDate());
  if(typeof v==='number'){const d=new Date(Date.UTC(1899,11,30)+Math.round(v)*864e5);return d.getUTCFullYear()+'-'+z2(d.getUTCMonth()+1)+'-'+z2(d.getUTCDate())}
  const m=String(v).match(/^(\d{4})-(\d{2})-(\d{2})/)||String(v).match(/^(\d{2})\/(\d{2})\/(\d{4})/);if(!m)return null;return m[1].length===4?`${m[1]}-${m[2]}-${m[3]}`:`${m[3]}-${m[2]}-${m[1]}`};
const K=(b,c)=>S_(b)+'|'+S_(c);
// "código - descrição" para os filtros (Serviço, Insumo, Item)
const cd=(c,d)=>{c=c==null?'':String(c).trim();d=d==null?'':String(d).trim();return c&&d?(d.startsWith(c+' ')?d:c+' - '+d):c||d};
const nz=t=>String(t||'').normalize('NFD').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,14);
const nrm=t=>String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const mais=cnt=>{let b=null,n=-Infinity;for(const [k,v] of cnt)if(v>n){n=v;b=k}return b};
const inc=(map,k,sub,d=1)=>{let c=map.get(k);if(!c)map.set(k,c=new Map());c.set(sub,(c.get(sub)||0)+d)};
const MN=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'],MNL=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const AZ=['base_apresentacao','resumo_servico','servico_resumo','fluxo_tipo','fluxo_conta','fluxo_subconta','fluxo_descricao'];

// ---------- abas: acha cada uma pelo nome (com ou sem número na frente) e confere as colunas
const ABAS={banco:/banco/,transf:/transfer/,tarifas:/tarifa/,receb:/receb|receita/,pagos:/pagament|contas pagas/};
const COLS={banco:['Empresa','Crédito','Débito','Banco','Conta','Saldo Anterior','Data da Movimentação','Histórico'],transf:['Empresa_tb','Data_tb','BcoDeb_tb','ContaDeb_tb','BcoCred_tb','ContaCred_tb','Valor_tb'],
  tarifas:['Empresa_es','Banco_es','Conta_es','EntSai_es','Data_es','Valor_es'],receb:['Empresa','Obra','Produto','Tipo de Parcela','Mês da Conciliação','Banco','Conta','Valor da Parcela'],pagos:['Empresa','Obra','Produto','CompPl_Des','InsumoPl_Des','Data Pagamento','Total Líquido','Banco_des','ContaCorr_Des']};
function lerAbas(wb){const T={};
  for(const [k,rx] of Object.entries(ABAS)){const nome=wb.SheetNames.find(n=>rx.test(nrm(n).replace(/^[\d\s.-]+/,'')));if(!nome)throw new Error(`Não achei a aba de ${({banco:'Banco (extrato)',transf:'Transferências',tarifas:'Tarifas',receb:'Recebimento',pagos:'Pagamentos'})[k]} na planilha.`);
    const m=XLSX.utils.sheet_to_json(wb.Sheets[nome],{header:1,raw:true,defval:null,blankrows:false});const h=(m[0]||[]).map(x=>x==null?null:String(x).trim());
    const falta=COLS[k].filter(c=>!h.includes(c));if(falta.length)throw new Error(`Na aba "${nome}" faltam as colunas: ${falta.join(', ')}.`);
    T[k]=m.slice(1).filter(r=>r.some(v=>v!=null&&v!=='')).map(r=>{const o={};h.forEach((c,i)=>{if(c)o[c]=r[i]});return o})}
  return T}

// ---------- referência: o painel anterior da empresa (classificação no fluxo, nomes, regionais, forecast)
function untab(t){if(!t||!t.rows)return [];const {cols,dic,rows}=t;return rows.map(a=>{const o={};cols.forEach((c,i)=>{o[c]=dic[c]?dic[c][a[i]]:a[i]});return o})}
function referencia(ant,ch){const R={porchave:new Map(),porsi:new Map(),porrec:new Map(),porprod:new Map(),reg:new Map(),nome:new Map(),resumo:ant?.resumo||{}};
  // chaves do FLUXO (V07) da empresa, quando existem: valem primeiro
  if(ch){const ob=i=>Object.fromEntries(ch.az.map((k,j)=>[k,ch.cl[i][j]]));for(const [m,t] of [[R.porchave,ch.chave],[R.porsi,ch.si],[R.porrec,ch.rec],[R.porprod,ch.prod]])for(const [k,i] of Object.entries(t||{}))m.set(k,ob(i))}
  if(!ant)return R;
  for(const m of untab(ant.movimentos)){const az={};AZ.forEach(k=>az[k]=m[k]||'');if(m.classificacao!=='V07')continue;
    if(m.origem==='Contas Pagas'&&m.chave){if(!R.porchave.has(m.chave))R.porchave.set(m.chave,az);const p=m.chave.split('-');if(p.length>=5&&!R.porsi.has(p[3]+'|'+p[4]))R.porsi.set(p[3]+'|'+p[4],az)}
    else if(m.origem==='Receitas'&&m.chave){const kr=m.chave+'|'+String(m.fluxo_descricao||'').slice(0,7);if(!R.porrec.has(kr))R.porrec.set(kr,az);const pc=cod(m.produto||m.descricao);if(pc&&!R.porprod.has(pc))R.porprod.set(pc,az)}}
  for(const c of R.resumo.conciliacao||[]){const e=cod(c.empresa);if(c.regional)inc(R.reg,e,c.regional,0.5);const n=String(c.empresa||'').split(' - ').slice(1).join(' - ').trim();if(n&&!R.nome.has(e))R.nome.set(e,n)}
  for(const s of R.resumo.empresas||[]){const e=cod(s),n=String(s).split(' - ').slice(1).join(' - ').trim();if(n&&!R.nome.has(e))R.nome.set(e,n)}
  return R}

// período: o mês que mais aparece nos pagamentos e no extrato
function periodo(T){const cm=new Map();for(const r of T.pagos)inc(cm,'m',(dia(r['Data Pagamento'])||'').slice(0,7));for(const r of T.banco)inc(cm,'m',(dia(r['Data da Movimentação'])||'').slice(0,7));cm.get('m')?.delete('');return mais(cm.get('m')||new Map())}
function montar(T,ant,opt={}){const R=referencia(ant,opt.chaves);
  const PER=opt.periodo||periodo(T);if(!/^\d{4}-\d{2}$/.test(PER||''))throw new Error('Não consegui achar o mês da planilha (datas de pagamento e do extrato).');
  const FIM=PER+'-'+z2(new Date(+PER.slice(0,4),+PER.slice(5),0).getDate()),mn=+PER.slice(5)-1;
  // ---------- cadastro das empresas: nome, regional, cidade
  const NOME=new Map(),REG=new Map(),CID=new Map(),OBCID=new Map();
  for(const r of [...T.pagos,...T.receb]){const e=cod(r.Empresa);NOME.set(e,S_(r.Empresa).split(' - ').slice(1).join(' - ').trim()||S_(r.Empresa));inc(REG,e,S_(r.Regional));inc(CID,e,S_(r.Cidade));OBCID.set(e+'|'+cod(r.Obra),S_(r.Cidade))}
  for(const r of T.banco){const e=cod(r.Empresa);if(!NOME.has(e))NOME.set(e,S_(r.Empresa).split(' - ').slice(1).join(' - ').trim())}
  for(const [e,c] of R.reg)for(const [k,v] of c)inc(REG,e,k,v);for(const [e,n] of R.nome)if(!NOME.has(e))NOME.set(e,n);
  const reg=e=>REG.get(e)?.size?mais(REG.get(e)):'Sem regional';const cid=(e,o)=>OBCID.get(e+'|'+cod(o))||(CID.get(e)?.size?mais(CID.get(e)):'Sem cidade');
  const base=(e,o)=>({empresa:e,regional:reg(e),cidade:cid(e,o)});
  const nomeE=e=>`${e} - ${NOME.get(String(e))||'empresa '+e}`;
  const M=[];
  // ---------- Recebimentos: agrupados por empresa/obra/produto/tipo/conta/mês
  const ag=new Map();
  for(const r of T.receb){const e=cod(r.Empresa),t=S_(r['Tipo de Parcela']??'').trim(),dt=dia(r['Mês da Conciliação']),cv=(dia(r['Mês do Vencimento'])||dia(r['Mês da Venda'])||'').slice(0,7),k=[e,S_(r.Obra),S_(r.Produto),t,K(r.Banco,r.Conta),dt,cv].join('\u0001');let a=ag.get(k);
    if(!a){a={data:dt,comp:cv,produto:r.Produto,conta:K(r.Banco,r.Conta),valor:0,grupo:'Receitas',categoria:'Recebimento de clientes · '+t.split(' - ').pop(),centro:r.Obra,origem:'Receitas',desc:r.Produto,juros:0,correcao:0,tipo:t.split(' - ')[0].trim(),n:0,...base(e,r.Obra)};
      a.regional=r.Regional||a.regional;a.cidade=r.Cidade||a.cidade;ag.set(k,a)}
    a.valor+=num(r['Valor da Parcela']);a.juros+=num(r['Valor de Juros e Multa de Atraso']);a.correcao+=num(r['Valor da Correção']);a.n++}
  M.push(...ag.values());
  // ---------- Contas pagas
  for(const r of T.pagos){const e=cod(r.Empresa);const m={data:dia(r['Data Pagamento']),comp:(dia(r['Data Verba'])||'').slice(0,7),conta:K(r.Banco_des,r.ContaCorr_Des),valor:-num(r['Total Líquido']),grupo:'Pagamentos',categoria:r.DescCompPl_Des,insumo:r.DescInsPl_Des,centro:r.Obra,origem:'Contas Pagas',desc:r.DescForn_Des,
    chave:`${e}-${cod(r.Obra)}-${cod(r.Produto)}-${S_(r.CompPl_Des)}-${S_(r.InsumoPl_Des)}`,produto:r.Produto,servico:cd(r.CompPl_Des,r.DescCompPl_Des),insumoCD:cd(r.InsumoPl_Des,r.DescInsPl_Des),item:cd(r.ItemProc_Des,r.DescItemProc_Des),si:S_(r.CompPl_Des)+'|'+S_(r.InsumoPl_Des),...base(e,r.Obra)};
    m.regional=r.Regional||m.regional;m.cidade=r.Cidade||m.cidade;M.push(m)}
  // ---------- Transferências (só o mês): mesma empresa = entre contas; outra empresa = aporte/distribuição
  for(const t of T.transf){const dt=dia(t.Data_tb);if(!dt||dt.slice(0,7)!==PER)continue;
    const de=S_(t.Empresa_tb),para=S_(t.EmpresaCred_tb!=null?t.EmpresaCred_tb:t.Empresa_tb),v=num(t.Valor_tb),obs=String(t.Obs_tb||t.HistLanc_tb||'').trim(),cd=K(t.BcoDeb_tb,t.ContaDeb_tb),cc=K(t.BcoCred_tb,t.ContaCred_tb);
    if(de===para){M.push({data:dt,conta:cd,valor:-v,grupo:'Transferências entre contas',categoria:'Saída para outra conta',centro:null,origem:'Transferencias',desc:obs,par:cc,...base(de,t.ObraDeb_tb)});
      M.push({data:dt,conta:cc,valor:v,grupo:'Transferências entre contas',categoria:'Entrada de outra conta',centro:null,origem:'Transferencias',desc:obs,par:cd,...base(de,t.ObraCred_tb)})}
    else{M.push({data:dt,conta:cd,valor:-v,grupo:'Distribuições',categoria:'Distribuição para '+nomeE(para),centro:null,origem:'Transferencias',desc:obs,contraparte:para,...base(de,t.ObraDeb_tb)});
      M.push({data:dt,conta:cc,valor:v,grupo:'Aportes',categoria:'Aporte de '+nomeE(de),centro:null,origem:'Transferencias',desc:obs,contraparte:de,...base(para,t.ObraCred_tb)})}}
  // ---------- Tarifas
  const catTar=(h,ent)=>{const u=h.toUpperCase();if(u.includes('APLIC')||u.includes('RENDIMENTO'))return ent?'Receitas sobre aplicação':'Impostos sobre aplicação';if(u.includes('IOF')||u.includes('IMPOSTO'))return 'Impostos sobre aplicação';
    if(u.includes('TARIFA')||u.startsWith('TAR')||u.includes('TAR/')||u.startsWith('DEB TARIFA')||u.startsWith('COB '))return 'Tarifas bancárias';return 'Outros ajustes bancários'};
  for(const t of T.tarifas){const e=S_(t.Empresa_es),ent=t.EntSai_es===0||t.EntSai_es==='0',h=String(t.HistLanc_es||'').split(/\s+/).filter(Boolean).join(' ');
    M.push({data:dia(t.Data_es),comp:(dia(t.MesPL_es)||'').slice(0,7),conta:K(t.Banco_es,t.Conta_es),valor:(ent?1:-1)*num(t.Valor_es),grupo:'Tarifas e ajustes bancários',categoria:catTar(h,ent),centro:t.Obra_es,origem:'Tarifas',desc:h,...base(e,t.Obra_es)})}
  // ---------- Taxa ADM 4%
  const recObra=new Map();for(const m of M)if(m.origem==='Receitas'){const k=[m.empresa,S_(m.centro),m.regional,m.cidade].join('\u0001');const x=recObra.get(k)||{e:m.empresa,o:m.centro,rg:m.regional,cd:m.cidade,v:0};x.v+=m.valor;recObra.set(k,x)}
  const isento=r=>{const u=String(r||'').toUpperCase();return u.startsWith('MATRIZ')||u.includes('INDEPENDENTE')};let totAdm=0;
  for(const x of recObra.values()){if(isento(x.rg)||x.e==='3'||Math.abs(x.v)<0.005)continue;const a=r2(x.v*0.04);totAdm+=a;
    M.push({data:FIM,conta:'calculado',valor:-a,grupo:'Taxa ADM',categoria:'Taxa ADM 4% para a empresa 3',centro:x.o,origem:'Taxa ADM (calculada)',desc:'4% de R$ '+x.v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' recebidos',empresa:x.e,regional:x.rg,cidade:x.cd,ok:null})}
  M.push({data:FIM,conta:'calculado',valor:r2(totAdm),grupo:'Taxa ADM',categoria:'Taxa ADM recebida das empresas do grupo',centro:null,origem:'Taxa ADM (calculada)',desc:'4% das receitas das regionais',ok:null,...base('3')});
  // ---------- Extrato (aba Banco)
  const X=[],SI=new Map(),SIH=new Map(),SIM=new Map(),CEMP=new Map(),CNOME=new Map();
  for(const r of T.banco){const k=K(r.Banco,r.Conta),e=cod(r.Empresa);inc(CEMP,k,e);CNOME.set(k,[r['Nome Banco']||'',r['Descrição Conta']||'']);
    const dt=dia(r['Data da Movimentação']);if(!dt){SIH.set(k,(SIH.get(k)||0)+num(r['Saldo Anterior']));continue}
    inc(SIM,k,num(r['Saldo Anterior']));X.push({data:dt,conta:k,valor:r2(num(r['Crédito'])-num(r['Débito'])),hist:String(r['Histórico']||'').trim(),doc:r.DocFiscal,empresa:e})}
  for(const k of new Set([...SIH.keys(),...SIM.keys()]))SI.set(k,SIM.get(k)?.size?mais(SIM.get(k)):SIH.get(k));
  const dono=k=>CEMP.get(k)?.size?mais(CEMP.get(k)):'';
  // ---------- conferência com o extrato
  for(const m of M)if(m.ok===undefined)m.ok=m.origem==='Taxa ADM (calculada)'?null:false;
  const usados=new Set(),PE=new Map(),kk=(...a)=>a.join('\u0001');X.forEach((x,i)=>{const k=kk(x.conta,x.data,r2(x.valor));(PE.get(k)||PE.set(k,[]).get(k)).push(i)});
  const pega=k=>{for(const i of PE.get(k)||[])if(!usados.has(i)){usados.add(i);return i}return null};
  const nrec=M.filter(m=>m.origem!=='Receitas'&&m.origem!=='Taxa ADM (calculada)');
  for(const m of nrec){const i=pega(kk(m.conta,m.data,r2(m.valor)));if(i!=null){m.ok=true;m.ext=[i]}}
  let falta=nrec.filter(m=>!m.ok);let g=new Map();
  for(const m of falta)if(m.origem==='Contas Pagas'){const k=kk(m.conta,m.data,nz(m.desc));(g.get(k)||g.set(k,[]).get(k)).push(m)}
  for(const [k,ms] of g){if(ms.length<2)continue;const [ct,dt]=k.split('\u0001');const i=pega(kk(ct,dt,r2(ms.reduce((a,m)=>a+m.valor,0))));if(i!=null)for(const m of ms){m.ok=true;m.agrupado=true;m.ext=[i]}}
  falta=falta.filter(m=>!m.ok);const XD=new Map();X.forEach((x,i)=>{if(x.valor<0){const k=kk(x.conta,x.data);(XD.get(k)||XD.set(k,[]).get(k)).push(i)}});
  g=new Map();for(const m of falta)if(m.valor<0){const k=kk(m.conta,m.data);(g.get(k)||g.set(k,[]).get(k)).push(m)}
  for(const [k,ms] of g){const cand=(XD.get(k)||[]).filter(i=>!usados.has(i));if(cand.length&&Math.abs(r2(cand.reduce((a,i)=>a+X[i].valor,0))-r2(ms.reduce((a,m)=>a+m.valor,0)))<0.02){cand.forEach(i=>usados.add(i));for(const m of ms){m.ok=true;m.agrupado=true;m.ext=cand}}}
  falta=falta.filter(m=>!m.ok);const PV=new Map();X.forEach((x,i)=>{if(!usados.has(i)){const k=kk(x.conta,r2(x.valor));(PV.get(k)||PV.set(k,[]).get(k)).push(i)}});
  for(const m of falta)for(const i of PV.get(kk(m.conta,r2(m.valor)))||[])if(!usados.has(i)){usados.add(i);m.ok=true;m.outra_data=true;m.ext=[i];break}
  falta=falta.filter(m=>!m.ok);
  const dep=new Map(),rec=new Map();X.forEach((x,i)=>{if(usados.has(i)||x.valor<=0)return;const u=x.hist.toUpperCase();if(u.includes('DEP')||u.includes('PROPOSTA')){dep.set(x.conta,(dep.get(x.conta)||0)+x.valor);usados.add(i);x.dep=true}});
  for(const m of M)if(m.origem==='Receitas'){rec.set(m.conta,(rec.get(m.conta)||0)+m.valor);m.ok=true}
  const vist=new Map(),rep=new Set();X.forEach((x,i)=>{const k=kk(x.conta,x.data,x.valor,x.hist,S_(x.doc));vist.set(k,(vist.get(k)||0)+1);if(vist.get(k)>1&&!usados.has(i)&&x.valor<0)rep.add(i)});
  const sobra=[];X.forEach((x,i)=>{if(!usados.has(i)&&!rep.has(i)&&Math.abs(x.valor)>0.004)sobra.push(i)});
  // ---------- classificação no fluxo (chave do painel anterior; sem chave: pré-classificado pelo Serviço-Insumo)
  const TP={P:'1.1.1.1',S:'1.1.1.1',CC:'1.1.1.2','1':'1.1.1.5'};
  const fixo=(conta,sub)=>({base_apresentacao:'',resumo_servico:'',servico_resumo:'',fluxo_tipo:conta[0]==='1'?'1. ENTRADAS (+)':conta[0]==='2'?'2. SAÍDAS (-)':'3. SALDO (+)',fluxo_conta:conta,fluxo_subconta:sub,fluxo_descricao:sub});
  let semcl=0;
  for(const m of M){let b=null;m.classif='V07';
    if(m.origem==='Contas Pagas'){b=R.porchave.get(m.chave);if(!b&&R.porsi.has(m.si)){b=R.porsi.get(m.si);m.classif='pré-classificado'}}
    else if(m.origem==='Receitas'){m.chave=`${m.empresa}-${cod(m.centro)}`;b=R.porprod.get(cod(m.desc))||R.porrec.get(m.chave+'|'+(TP[m.tipo]||'1.1.1.1'))||null;
      if(!b){b=fixo('1.01 (+) RECEITA DE VENDAS',{CC:'1.1.1.2 COMISSÕES SOBRE VENDAS','1':'1.1.1.5 REEMBOLSO DE CUSTAS'}[m.tipo]||'1.1.1.1 RECEITA DE VENDAS');b.fluxo_subconta='1.1.1. VENDAS REALIZADAS';m.classif='pré-classificado'}}
    if(!b){const gr=m.grupo;
      if(gr==='Aportes')b=fixo('1.03 (+) AFAC/APORTES/AQUISIÇÃO DE QUOTAS','1.3.2. APORTE');
      else if(gr==='Distribuições')b=fixo('2.12 ANTECIPAÇÃO E DISTRIBUIÇÃO DE DIVIDENDOS','2.12 '+String(m.categoria).toUpperCase());
      else if(gr==='Transferências entre contas')b=fixo('3.4 TRANSFERENCIAS ENTRE EMPRESAS','Entre contas da própria empresa (não muda o saldo)');
      else if(gr==='Taxa ADM')b=m.valor>0?fixo('1.02 (+) TAXA ADM','1.02 (+) TAXA ADM'):fixo('2.12 ANTECIPAÇÃO E DISTRIBUIÇÃO DE DIVIDENDOS','2.12.4 TAXA ADMINISTRATIVA');
      else if(gr==='Tarifas e ajustes bancários')b=m.categoria.includes('aplicação')?fixo('3.3 ATUALIZAÇÃO S/  APLICAÇÃO FINANCEIRAS','3.3 '+m.categoria.toUpperCase()):fixo('3.4 TRANSFERENCIAS ENTRE EMPRESAS',m.categoria==='Tarifas bancárias'?'3.4.3 TARIFA BANCARIA':'3.4.3 OUTROS AJUSTES BANCARIOS');
      else{b=Object.fromEntries(AZ.map(k=>[k,'']));m.classif='sem classificação';semcl++}}
    Object.assign(m,b)}
  // ---------- movimentos (tabela compacta)
  const OBN=new Map();for(const m of M)if((m.origem==='Contas Pagas'||m.origem==='Receitas')&&m.centro)OBN.set(m.empresa+'|'+cod(m.centro),m.centro);
  const obraTar=m=>{const c=cod(m.centro);return OBN.get(m.empresa+'|'+c)||(c&&c!=='None'?`${c} - obra ${c}`:'Sem obra')};
  const s0=v=>v==null?'':String(v);
  const mov=M.map(m=>({data:m.data,conta_bancaria:m.conta,grupo:m.grupo,categoria:m.categoria??'',centro_custo:['Receitas','Pagamentos','Taxa ADM'].includes(m.grupo)?(m.centro||'Sem centro de custo'):m.origem==='Tarifas'?obraTar(m):['Aportes','Distribuições'].includes(m.grupo)?m.categoria:'—',
    origem:m.origem,descricao:s0(m.desc).trim(),valor:r2(m.valor),juros_multa:r2(m.juros||0),correcao:r2(m.correcao||0),conferido_no_banco:m.ok==null?'calculado':m.ok?'sim':'não',chave:m.chave||'',regional:m.regional||'Sem regional',cidade:m.cidade||'Sem cidade',empresa:nomeE(m.empresa),
    produto:s0(m.produto),insumo:s0(m.insumo),classificacao:m.classif,qtd:m.n||1,...Object.fromEntries(AZ.map(k=>[k,m[k]||'']))}));
  const tab=(rows,cols,nums)=>{const ds={},ix={};cols.forEach(c=>{if(!nums.has(c)){ds[c]=[];ix[c]=new Map()}});
    return {cols,dic:ds,rows:rows.map(r=>cols.map(c=>{let v=r[c];if(!(c in ds))return v;v=v==null?'':v;let j=ix[c].get(v);if(j==null){j=ds[c].length;ds[c].push(v);ix[c].set(v,j)}return j}))}};
  const MOV=tab(mov,Object.keys(mov[0]),new Set(['valor','juros_multa','correcao','qtd']));
  // ---------- competência (para o Fluxo – análise e o Fluxo e saldos do grupo): por empresa, regional, conta do fluxo, dia do caixa e mês de competência
  // vínculo PL: receitas pelo Mês do Vencimento da parcela; pagamentos pela Data Verba; tarifas pelo MesPL; o resto (aportes, Taxa ADM) fica no próprio mês do caixa. Transferência entre contas não entra.
  const cpm=new Map();for(const m of M){if(m.grupo==='Transferências entre contas'||!/^[12]\./.test(m.fluxo_conta||''))continue;
    const ob=['Receitas','Pagamentos','Taxa ADM'].includes(m.grupo)?s0(m.centro):m.origem==='Tarifas'?obraTar(m):'';
    const kk=[nomeE(m.empresa),m.regional||'Sem regional',m.cidade||'',ob==='None'?'':ob,s0(m.produto),m.servico||'',m.insumoCD||'',m.item||'',m.fluxo_conta,m.fluxo_descricao||'',m.data,m.comp||m.data.slice(0,7)].join('\u0001');cpm.set(kk,(cpm.get(kk)||0)+m.valor)}
  // + filtros do Fluxo – análise: cidade, obra, produto, serviço, insumo e item (código - descrição)
  const CC=['empresa','regional','cidade','obra','produto','servico','insumo','item','conta','descricao','caixa','comp'];
  const CMP=tab([...cpm].map(([kk,v])=>{const p=kk.split('\u0001'),o={v:r2(v)};CC.forEach((c,i)=>o[c]=p[i]);return o}).filter(x=>Math.abs(x.v)>0.004),[...CC,'v'],new Set(['v']));
  // ---------- conciliação por conta
  const ext=new Map(),bas=new Map();X.forEach((x,i)=>{if(rep.has(i))return;const a=ext.get(x.conta)||[0,0];a[x.valor>0?0:1]+=Math.abs(x.valor);ext.set(x.conta,a)});
  for(const m of M){if(m.conta==='calculado')continue;const a=bas.get(m.conta)||[0,0];a[m.valor>0?0:1]+=Math.abs(m.valor);bas.set(m.conta,a)}
  const conc=[];for(const k of [...new Set([...ext.keys(),...bas.keys(),...SI.keys()])].sort()){const si=SI.get(k)||0,e=ext.get(k)||[0,0],b=bas.get(k)||[0,0];if(!(Math.abs(si)>0.004||e[0]||e[1]||b[0]||b[1]))continue;const de=dono(k);
    conc.push({conta_bancaria:k,empresa:nomeE(de),regional:reg(de),cidade:cid(de),banco_nome:(CNOME.get(k)||['',''])[0],descricao_conta:(CNOME.get(k)||['',''])[1],saldo_inicial:r2(si),entradas_extrato:r2(e[0]),saidas_extrato:r2(e[1]),saldo_final_extrato:r2(si+e[0]-e[1]),entradas_base:r2(b[0]),saidas_base:r2(b[1]),diferenca:r2((e[0]-e[1])-(b[0]-b[1]))})}
  // ---------- auditoria linha a linha
  const lig=new Map();for(const m of M)for(const i of m.ext||[])(lig.get(i)||lig.set(i,[]).get(i)).push(m);
  const st=ms=>ms.some(m=>m.outra_data)?'Conferido em outra data':ms.length>1||ms.some(m=>m.agrupado)?'Conferido (vários lançamentos)':'Conferido';
  const aud=[];X.forEach((x,i)=>{if(Math.abs(x.valor)<0.005)return;const ms=lig.get(i)||[];let vb=null,s,txt='',grp='—',n=0;
    if(ms.length){const first=Math.min(...ms.map(m=>m.ext[0]))===i;vb=first?r2(ms.reduce((a,m)=>a+m.valor,0)):null;s=st(ms);txt=[...new Set(ms.map(m=>s0(m.desc||m.categoria).trim().slice(0,40)))].sort().join(' + ').slice(0,160);grp=ms[0].grupo;n=ms.length}
    else if(x.dep){s='Depósito de cliente (conferido no total da conta)';txt='Aba Recebimento, total do mês na conta';grp='Receitas'}
    else if(rep.has(i))s='Repetido no extrato (contado uma vez)',txt='Mesmo débito já contado';else s='Só no extrato';
    aud.push({conta_bancaria:x.conta,empresa:nomeE(x.empresa),data:x.data,documento:s0(x.doc),historico_extrato:x.hist.slice(0,90),valor_extrato:x.valor,lancamentos_base:txt,qtd_lancamentos:n,valor_base:vb,grupo:grp,status:s})});
  for(const m of falta)aud.push({conta_bancaria:m.conta,empresa:nomeE(m.empresa),data:m.data,documento:'',historico_extrato:'',valor_extrato:null,lancamentos_base:s0(m.desc||m.categoria).slice(0,90),qtd_lancamentos:1,valor_base:r2(m.valor),grupo:m.grupo,status:'Só nas abas'});
  const br=v=>'R$ '+v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});const recn=new Map();for(const m of M)if(m.origem==='Receitas')recn.set(m.conta,(recn.get(m.conta)||0)+(m.n||1));
  for(const [ct,v] of rec)aud.push({conta_bancaria:ct,empresa:nomeE(dono(ct)),data:FIM,documento:'',historico_extrato:'Depósitos no extrato: '+br(dep.get(ct)||0),valor_extrato:null,lancamentos_base:'Total da aba Recebimento (Valor da Parcela)',qtd_lancamentos:recn.get(ct)||0,valor_base:r2(v),grupo:'Receitas',status:'Total de recebimentos da conta'});
  aud.sort((a,b)=>a.conta_bancaria<b.conta_bancaria?-1:a.conta_bancaria>b.conta_bancaria?1:a.data<b.data?-1:a.data>b.data?1:(a.valor_extrato==null)-(b.valor_extrato==null));
  const AUD=tab(aud,['conta_bancaria','empresa','data','documento','historico_extrato','valor_extrato','lancamentos_base','qtd_lancamentos','valor_base','grupo','status'],new Set(['valor_extrato','qtd_lancamentos','valor_base','data','documento']));
  // ---------- divergências
  const dv=[];for(const i of [...sobra].sort((a,b)=>X[a].valor-X[b].valor)){const x=X[i];dv.push({tipo:'No extrato e fora das abas',empresa:nomeE(x.empresa),conta_bancaria:x.conta,data:x.data,valor:x.valor,detalhe:x.hist.slice(0,90)})}
  for(const m of [...falta].sort((a,b)=>a.valor-b.valor))dv.push({tipo:'Nas abas e fora do extrato',empresa:nomeE(m.empresa),conta_bancaria:m.conta,data:m.data,valor:r2(m.valor),detalhe:s0(m.desc||m.categoria).slice(0,90)});
  for(const i of rep){const x=X[i];dv.push({tipo:'Linha repetida no extrato',empresa:nomeE(x.empresa),conta_bancaria:x.conta,data:x.data,valor:x.valor,detalhe:x.hist.slice(0,60)+': mesmo débito duas vezes sem lançamento. Contamos uma vez.'})}
  for(const m of M){if(m.classif==='pré-classificado'&&m.origem==='Contas Pagas')dv.push({tipo:'Pré-classificado (validar no de-para)',empresa:nomeE(m.empresa),conta_bancaria:m.conta,data:m.data,valor:r2(m.valor),detalhe:`${m.chave} · ${s0(m.categoria)} / ${s0(m.insumo)} → ${m.fluxo_descricao}`.slice(0,140)});
    if(m.classif==='sem classificação')dv.push({tipo:'Sem classificação no fluxo',empresa:nomeE(m.empresa),conta_bancaria:m.conta,data:m.data,valor:r2(m.valor),detalhe:`${m.chave||''} · ${s0(m.categoria)}`.slice(0,140)})}
  // ---------- confronto planilha × FLUXO (o real do FLUXO fica com o que veio no painel anterior do mesmo mês, se houver)
  const tot=new Map();for(const m of M)if(m.origem!=='Tarifas'&&m.origem!=='Transferencias'){const k=[nomeE(m.empresa),m.fluxo_conta,m.fluxo_descricao].join('\u0001');tot.set(k,(tot.get(k)||0)+m.valor)}
  const fv=[...tot.keys()].sort().map(k=>{const [e,c,d]=k.split('\u0001');return {empresa:e,fluxo_conta:c,fluxo_descricao:d,base_teste:r2(tot.get(k)),real_out26_v07:0,diferenca:r2(tot.get(k))}}).filter(x=>Math.abs(x.base_teste)>0.004);
  // ---------- abas por empresa
  const ab=new Map();for(const m of M){const k=nomeE(m.empresa)+'\u0001'+m.origem;const a=ab.get(k)||{linhas:0,no_extrato:0,total:0,sem_par:0};a.linhas+=m.n||1;a.total+=m.valor;if(m.ok)a.no_extrato+=m.n||1;else if(m.ok===false)a.sem_par+=m.valor;ab.set(k,a)}
  const OBS={'Contas Pagas':'Cada pagamento casado com o débito do extrato (sozinho, somado por fornecedor no dia ou pela soma do dia na conta). Classificação pela chave Empresa-Obra-Produto-Serviço-Insumo; quando a chave não existe, pré-classificado pelo Serviço-Insumo.',
    Receitas:'Conferidas pelo total de depósitos de cada conta. Juros e correção ficam só como informação.',Transferencias:`Mesma empresa = entre contas; outra empresa do grupo = aporte de um lado e distribuição do outro (no grupo somam zero). Só ${MNL[mn]}; os outros meses ficaram fora.`,
    Tarifas:'Coluna EntSai_es: 0 entrada, 1 saída. Aplicação: entrada = receita sobre aplicação, saída = imposto sobre aplicação.','Taxa ADM (calculada)':'4% da receita de quem não é Matriz nem Independente. Sai de cada empresa e entra como receita na empresa 3 (no grupo soma zero).'};
  const NM={Receitas:'Contas Recebidas',Transferencias:'Transferências'};
  const abas=[...ab.keys()].sort().map(k=>{const [e,o]=k.split('\u0001'),a=ab.get(k);return {empresa:e,aba:NM[o]||o,linhas:a.linhas,no_extrato:a.no_extrato,sem_par:r2(a.sem_par),total:r2(a.total),base_real:['Receitas','Contas Pagas'].includes(o)?0:null,obs:OBS[o]||''}});
  const prods={};for(const m of M)if(m.produto)prods[cod(m.produto)]=m.produto;
  const fonte=`${opt.arquivo||'Planilha do mês'} (${MN[mn]}/${PER.slice(2,4)})`;
  const res={empresa:'Grupo (todas as empresas da planilha do mês)',grupo:true,competencia:CMP,codigo_origem:R.resumo.codigo_origem??7,periodo:PER,fonte,conciliacao:conc,divergencias:dv,fluxo_v07:fv,abas,subcontas:R.resumo.subcontas||{},produtos:prods,
    forecast:R.resumo.forecast||{ano:+PER.slice(0,4),mes_real:0,linhas:[]},empresas:[...NOME.keys()].map(nomeE).sort(),
    regras:['Transferência na mesma empresa = entre contas; de outra empresa = aporte; para outra = distribuição (nome da empresa do FLUXO).','Tarifas: 0 entrada, 1 saída; aplicação: entrada = receita sobre aplicação, saída = imposto sobre aplicação.','Taxa ADM 4% sobre a receita de quem não é Matriz nem Independente, como receita da empresa 3.']};
  const totais={lancamentos:M.length,extrato:X.length,falta:falta.length,falta_v:r2(falta.reduce((a,m)=>a+m.valor,0)),sobra:sobra.length,sobra_v:r2(sobra.reduce((a,i)=>a+X[i].valor,0)),semcl,precl:M.filter(m=>m.classif==='pré-classificado').length,
    rec:r2([...rec.values()].reduce((a,b)=>a+b,0)),pag:r2(M.filter(m=>m.origem==='Contas Pagas').reduce((a,m)=>a+m.valor,0))};
  return {periodo:PER,fonte,resumo:res,movimentos:MOV,auditoria:AUD,totais}}

// ---------- tela: botão e envio
async function subirMes(f,X,ctx){const {toast,render,MES,sb}=ctx;
  if(!window.XLSX)return toast('O leitor de Excel não carregou. Recarregue a página e tente de novo.');
  try{toast('Lendo a planilha… (pode levar até 1 minuto)');await new Promise(r=>setTimeout(r,50));
    const wb=XLSX.read(new Uint8Array(await f.arrayBuffer()),{type:'array',cellDates:true,dense:true});const T=lerAbas(wb);
    const pers=Object.keys(X.p||{}).filter(k=>k[0]!=='_').sort();
    // referência = o painel mais recente que não seja o próprio mês (para classificar igual)
    const per=periodo(T);let ref=[...pers].reverse().find(p=>p!==per)||[...pers].reverse()[0];
    // mês já carregado antes, sem competência (painéis antigos): oferece só acrescentar a competência, mantendo o resto e a classificação daquele mês
    let soCp=false;if(per&&pers.includes(per)){const {data:rx}=await sb.from('dados_paineis').select('conteudo->competencia').eq('empresa_id',X.emp).eq('periodo',per).eq('parte','resumo').maybeSingle();
      if(rx&&!rx.competencia&&confirm(`${MES(per)} já está carregado, mas sem a competência (mês da venda / data da verba).\n\nOK = só acrescentar a competência de ${MES(per)}, mantendo movimentos, auditoria e conferência como estão.\nCancelar = trocar o mês inteiro.`)){soCp=true;ref=per}}
    let ant=null;if(ref){const {data}=await sb.from('dados_paineis').select('parte,conteudo').eq('empresa_id',X.emp).eq('periodo',ref).in('parte',['resumo','movimentos']);ant={};for(const r of data||[])ant[r.parte]=r.conteudo}
    const P=montar(T,ant,{arquivo:f.name});const t=P.totais,f0=v=>Math.round(v).toLocaleString('pt-BR');
    if(soCp){toast('Guardando a competência de '+MES(per)+'…');const r={...ant.resumo,competencia:P.resumo.competencia};
      const {error}=await sb.from('dados_paineis').update({conteudo:r,atualizado_em:new Date().toISOString()}).eq('empresa_id',X.emp).eq('periodo',per).eq('parte','resumo');if(error)throw error;
      if(window.GrupoDados)GrupoDados.limpar(X.emp);if(S.fxs&&S.fxs.cache)S.fxs.cache={};delete X.cache[X.emp];X.per=per;toast('Competência de '+MES(per)+' acrescentada.');render(true);return}
    const existe=pers.includes(P.periodo);
    if(!confirm(`Subir o caixa de ${MES(P.periodo)}?\n\n${f0(t.lancamentos)} lançamentos e ${f0(t.extrato)} linhas de extrato.\nRecebimentos R$ ${f0(t.rec)} · Pagamentos R$ ${f0(-t.pag)}.\nFora do extrato: ${f0(t.falta)} lançamentos (R$ ${f0(t.falta_v)}). Só no extrato: ${f0(t.sobra)} (R$ ${f0(t.sobra_v)}).\nClassificação igual a ${ref?MES(ref):'—'}; ${f0(t.precl)} pré-classificados e ${f0(t.semcl)} sem classificação (aparecem nas divergências).${existe?`\n\n${MES(P.periodo)} já existe e será trocado (não duplica).`:''}`))return;
    const rows=[['resumo','Resumo, conferência e fluxo'],['movimentos','Movimentos com as colunas do fluxo'],['auditoria','Auditoria do extrato por conta']].map(([pt,ti])=>({empresa_id:X.emp,periodo:P.periodo,parte:pt,titulo:ti,fonte:P.fonte,conteudo:P[pt],atualizado_em:new Date().toISOString()}));
    for(const r of rows){toast('Guardando '+r.titulo.toLowerCase()+'…');const {error}=await sb.from('dados_paineis').upsert([r],{onConflict:'empresa_id,periodo,parte'});if(error)throw error}
    if(window.GrupoDados)GrupoDados.limpar(X.emp);if(S.fxs&&S.fxs.cache)S.fxs.cache={};
    delete X.cache[X.emp];X.per=P.periodo;toast('Caixa de '+MES(P.periodo)+' carregado.');render(true)}
  catch(e){console.warn(e);toast(e.message||String(e))}}

window.CaixaMes={montar,lerAbas,subirMes,referencia,periodo};
})();
