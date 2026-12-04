// ===================== Fluxo do grupo (empresas com painel do Caixa e auditoria de grupo, ex.: Grupo Brasil)
// Quando a empresa do app é um grupo, as telas de fluxo (Fluxo e saldos e Fluxo de caixa – análise) leem o fluxo de TODAS as empresas do grupo
// direto do painel (FLUXO V07: realizado e orçado por empresa, regional e conta), e não só da base que foi subida em Conexões de dados.
//  · meses até o último fechado do FLUXO: realizado mês a mês (data de caixa = dia 1 do mês; competência = o próprio mês, o FLUXO não traz a venda)
//  · meses com "Subir planilha do mês": realizado de cada movimento, com a data do pagamento e a competência (vencimento da parcela /  Data Verba)
// Devolve linhas no mesmo formato de dados_linhas (mais "regional"), para as telas usarem do mesmo jeito.
(()=>{
if(typeof S==='undefined')return;
const GR=c=>{const p=String(c||'').slice(0,4);
  if(['1.01','1.09'].includes(p))return 'receita_bruta';
  if(p==='1.02')return 'outras';
  if(['1.05','2.11'].includes(p))return 'resultado_financeiro';
  if(['1.03','2.08','2.10','2.12'].includes(p))return 'nao_operacional';
  if(['2.07','2.16'].includes(p))return 'custos';
  if(p==='2.13')return 'deducoes';
  return 'despesas_operacionais'};
// "1.01 (+) RECEITA DE VENDAS" → "1.01 Receita de vendas"
const nomeC=c=>{const m=String(c||'').match(/^(\d+\.\d+)\s*(?:\([+-]\)\s*)?(.*)$/);if(!m)return String(c||'Sem conta');const t=m[2].toLowerCase();return m[1]+' '+t.charAt(0).toUpperCase()+t.slice(1)};
const cache={};
// filtros estilo Power BI do Fluxo – análise. Regional e Empresa existem em tudo; os outros só nos meses da planilha do mês (o FLUXO não traz)
const DIMS=[['regional','Regional'],['unidade','Empresa'],['cidade','Cidade'],['obra','Obra'],['produto','Produto'],['servico','Serviço'],['insumo','Insumo'],['item','Item']];
const dims=x=>({cidade:x.cidade||'',obra:x.obra||'',produto:x.produto||'',servico:x.servico||'',insumo:x.insumo||'',item:x.item||''});
const untab=t=>{if(!t||!t.rows)return [];const {cols,dic,rows}=t;return rows.map(r=>Object.fromEntries(cols.map((c,i)=>[c,dic&&dic[c]?dic[c][r[i]]:r[i]])))};
async function linhas(emp){
  if(cache[emp]!==undefined)return cache[emp];
  const {data,error}=await sb.from('dados_paineis').select('periodo,fc:conteudo->forecast,cp:conteudo->competencia,gr:conteudo->grupo').eq('empresa_id',emp).eq('parte','resumo').order('periodo',{ascending:false});
  if(error)throw error;
  const fcR=(data||[]).find(r=>r.fc&&Array.isArray(r.fc.linhas)&&r.fc.linhas.length);
  if(!fcR&&!(data||[]).some(r=>r.cp&&r.cp.rows&&r.cp.rows.length))return cache[emp]=null;
  const out=[],base=(o)=>({empresa_id:emp,base_id:'grupo',...o});
  // meses que vieram da planilha do mês (movimento a movimento, com competência)
  const mesesMov=new Set();
  for(const r of data||[]){const cp=untab(r.cp);if(!cp.length)continue;mesesMov.add(r.periodo);
    for(const x of cp){if(!x.v)continue;out.push(base({tipo:'realizado',data_caixa:x.caixa,competencia:(x.comp||x.caixa.slice(0,7))+'-01',conta_codigo:null,conta_nome:nomeC(x.conta),grupo_dre:GR(x.conta),valor:+x.v,unidade:x.empresa||'',regional:x.regional||'Sem regional',descricao:x.descricao||'',...dims(x)}))}}
  if(fcR){const F=fcR.fc,ano=+F.ano||+fcR.periodo.slice(0,4),mr=+F.mes_real||0;
    for(const l of F.linhas){const c=nomeC(l.conta),g=GR(l.conta);
      for(let m=0;m<12;m++){const km=ano+'-'+String(m+1).padStart(2,'0'),d=km+'-01';
        const r=l.R&&+l.R[m],p=l.P&&+l.P[m];
        if(r&&m<mr&&!mesesMov.has(km))out.push(base({tipo:'realizado',data_caixa:d,competencia:d,conta_codigo:null,conta_nome:c,grupo_dre:g,valor:r,unidade:l.empresa||'',regional:l.regional||'Sem regional',descricao:l.descricao||''}));
        if(p)out.push(base({tipo:'orcado',data_caixa:d,competencia:d,conta_codigo:null,conta_nome:c,grupo_dre:g,valor:p,unidade:l.empresa||'',regional:l.regional||'Sem regional',descricao:l.descricao||''}))}}}
  // meses só do FLUXO que têm os movimentos do Caixa e auditoria (ex.: out/26): o detalhe (cidade, obra, produto, serviço, insumo)
  // entra como linhas "só detalhe". Elas só contam quando há filtro de Cidade/Obra/Produto/Serviço/Insumo/Item; sem esses filtros vale o total do FLUXO.
  const perDet=(data||[]).map(r=>r.periodo).filter(p=>!mesesMov.has(p));let comDet=false;
  if(perDet.length){const {data:mv,error:e2}=await sb.from('dados_paineis').select('periodo,conteudo').eq('empresa_id',emp).eq('parte','movimentos').in('periodo',perDet);
    if(e2)console.warn('movimentos do grupo',e2);
    for(const r of mv||[])for(const m of untab(r.conteudo)){if(m.grupo==='Transferências entre contas'||!/^[12]\./.test(m.fluxo_conta||'')||!m.data||!m.valor)continue;
      const ch=String(m.chave||'').split('-'),pg=m.origem==='Contas Pagas',ob=['Receitas','Pagamentos','Taxa ADM'].includes(m.grupo)||m.origem==='Tarifas'?String(m.centro_custo||''):'';
      const cd=(c,d)=>c&&d?(String(d).startsWith(c+' ')?d:c+' - '+d):c||d||'';
      out.push(base({tipo:'realizado',soDetalhe:true,data_caixa:m.data,competencia:m.data.slice(0,7)+'-01',conta_codigo:null,conta_nome:nomeC(m.fluxo_conta),grupo_dre:GR(m.fluxo_conta),valor:+m.valor,unidade:m.empresa||'',regional:m.regional||'Sem regional',descricao:m.fluxo_descricao||'',
        cidade:m.cidade&&m.cidade!=='Sem cidade'?m.cidade:'',obra:ob==='—'||ob==='Sem centro de custo'||ob==='None'?'':ob,produto:m.produto||(m.origem==='Receitas'?m.descricao||'':''),servico:pg?cd(ch[3],m.categoria):'',insumo:pg?cd(ch[4],m.insumo):'',item:''}));comDet=true}}
  const per=[fcR&&('FLUXO '+(fcR.fc.mes_real?'até '+['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'][fcR.fc.mes_real-1]+'/'+String(fcR.fc.ano).slice(2):'')),...[...mesesMov].sort().map(p=>'planilha de '+p.slice(5)+'/'+p.slice(2,4))].filter(Boolean).join(' + ');
  // ano de trabalho: o do FLUXO (a competência pode trazer vendas de anos passados ou futuros)
  out.ano=fcR?(+fcR.fc.ano||+fcR.periodo.slice(0,4)):+[...mesesMov].sort().pop().slice(0,4);
  out.mesesMov=[...mesesMov].sort();out.mesReal=fcR?+fcR.fc.mes_real||0:0;out.detalhe=comDet||(data||[]).some(r=>r.cp&&Array.isArray(r.cp.cols)&&r.cp.cols.includes('obra'));out.mesesDet=perDet;
  out.fonte={id:'grupo',nome:'Fluxo do grupo ('+per+')',atualizado_em:null};
  return cache[emp]=out}
window.GrupoDados={linhas,DIMS,limpar:emp=>{if(emp)delete cache[emp];else Object.keys(cache).forEach(k=>delete cache[k])},nomeC,GR};
})();
