// ===================== Notas da tela (DRE e Fluxo de caixa), embaixo da tabela, em linguagem simples:
//  · De onde vêm os valores: faturamento, custo, despesas... vêm de qual tabela (base) e de quais meses
//  · Pontos de atenção: custo maior que a receita, base desatualizada, contas sem grupo, regras que mudam o número
//  · Lançamentos para conferir: meses de uma conta muito fora do normal dela
//  · Como ler: AV % e AH % (sobre o que é calculado)
(()=>{
if(typeof S==='undefined')return;
const MS=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const mA=k=>MS[+k.slice(5,7)-1]+'/'+k.slice(2,4);
const mil=v=>'R$ '+Math.round(Math.abs(v)/1000).toLocaleString('pt-BR')+' mil';
const CATS=[['Faturamento',['receita_bruta'],'Recebimentos'],['Impostos e deduções sobre vendas',['deducoes'],'Impostos sobre vendas e taxas'],['Custo',['custos'],'Pagamento de custos e compras'],['Despesas',['despesas_operacionais'],'Pagamento de despesas'],
  ['Resultado financeiro',['resultado_financeiro'],'Juros, tarifas e empréstimos'],['IR e CSLL',['ir_csll'],'IR e CSLL'],['Outros',['outras','nao_operacional','_'],'Outros (investimentos, aportes, sem grupo)']];
// junta meses seguidos: jan/26 a jun/26, set/26
function faixas(ks){ks=[...new Set(ks)].sort();const out=[];let i=0;
  const nx=k=>{const a=+k.slice(0,4),m=+k.slice(5,7);return m===12?(a+1)+'-01':a+'-'+String(m+1).padStart(2,'0')};
  while(i<ks.length){let j=i;while(j+1<ks.length&&ks[j+1]===nx(ks[j]))j++;out.push(i===j?mA(ks[i]):mA(ks[i])+' a '+mA(ks[j]));i=j+1}return out.join(', ')}

// rows: {b (id da base), g (grupo da DRE), k (AAAA-MM do mês na tela), v, tipo, nome}
function notas({ctx,rows,bs,ano,extras=[]}){
  const A=String(ano),real=rows.filter(r=>r.tipo==='realizado'&&r.k.startsWith(A));
  const nomeB=id=>{const b=bs.find(x=>x.id===id);return b?b.nome:'base removida'};
  // 1. de onde vêm
  const fontes=CATS.map(([n,gs,nf])=>{const por={};real.filter(r=>gs.includes(r.g||'_')).forEach(r=>{(por[r.b]=por[r.b]||[]).push(r.k)});
    const ids=Object.keys(por);if(!ids.length)return '';
    const txt=ids.sort((a,b)=>por[a].sort()[0]<por[b].sort()[0]?-1:1).map(id=>`tabela <b>${esc(nomeB(id))}</b>${ids.length>1||ctx==='dre'?' ('+faixas(por[id])+')':''}`).join('; ');
    return `<li><b>${ctx==='dre'?n:nf}:</b> ${txt}.</li>`}).join('');
  const umaSo=[...new Set(real.map(r=>r.b))];
  const fontesH=umaSo.length===1?`<p style="margin:0">Todos os valores deste ano vêm da tabela <b>${esc(nomeB(umaSo[0]))}</b>.</p>`:fontes?`<ul>${fontes}</ul>`:'';
  // 2. pontos de atenção
  const at=[...extras];
  if(ctx==='dre'){const G={};real.forEach(r=>{const o=G[r.k]=G[r.k]||{rl:0,c:0};if(['receita_bruta','deducoes'].includes(r.g))o.rl+=r.v;if(r.g==='custos')o.c+=r.v});
    const ruins=Object.keys(G).sort().filter(k=>Math.abs(G[k].c)>Math.abs(G[k].rl)&&Math.abs(G[k].c)>=10000&&Math.abs(G[k].rl)>=10000);
    if(ruins.length)at.push(`O <b>custo ficou maior que a receita líquida</b> em ${ruins.map(k=>`${mA(k)} (custo ${mil(G[k].c)} × receita ${mil(G[k].rl)})`).join(', ')}. Confira o custo dos produtos vendidos nesses meses.`)}
  const sem=real.filter(r=>!r.g||r.g==='_');if(sem.length)at.push(`<b>${sem.length} lançamentos sem grupo da DRE</b> (${mil(sem.reduce((a,r)=>a+r.v,0))}). Ajuste em Cadastros › Plano de contas para eles irem para a linha certa.`);
  const usadas=[...new Set(rows.map(r=>r.b))].map(id=>bs.find(b=>b.id===id)).filter(Boolean);
  const velhas=usadas.filter(b=>b.atualizado_em&&(Date.now()-new Date(b.atualizado_em))/864e5>7);
  if(velhas.length)at.push(`Tabela${velhas.length>1?'s':''} sem atualizar há mais de 7 dias: ${velhas.map(b=>`<b>${esc(b.nome)}</b> (${new Date(b.atualizado_em).toLocaleDateString('pt-BR')})`).join(', ')}.`);
  // 3. lançamentos para conferir: mês de uma conta muito acima do normal dela (comparado com os outros meses)
  const T={};real.forEach(r=>{const c=T[r.nome]=T[r.nome]||{m:{},b:r.b};c.m[r.k]=(c.m[r.k]||0)+r.v});
  const fora=[];for(const [n,c] of Object.entries(T)){const ks=Object.keys(c.m).filter(k=>Math.abs(c.m[k])>=1);if(ks.length<4)continue;
    for(const k of ks){const out=ks.filter(x=>x!==k).map(x=>Math.abs(c.m[x])).sort((a,b)=>a-b);const med=out[Math.floor(out.length/2)];const v=Math.abs(c.m[k]);
      if(v>=20000&&med>0&&v>=2.5*med)fora.push({n,k,v:c.m[k],med,b:c.b,x:v-med})}}
  fora.sort((a,b)=>b.x-a.x);
  const lanc=fora.slice(0,6).map(f=>`<li><b>${esc(f.n)}</b> em ${mA(f.k)}: ${mil(f.v)}, quando o normal é perto de ${mil(f.med)} <span class="hint">(tabela ${esc(nomeB(f.b))})</span></li>`).join('');
  // 4. como ler
  const ler=ctx==='dre'
    ?`Valores em R$ mil, no mês em que a venda, o custo ou a despesa aconteceu (competência), não na data do pagamento. <b>AV %</b> = cada linha dividida pela <b>receita líquida</b> do mesmo mês. <b>AH %</b> = comparação com o mesmo mês de ${ano-1}.`
    :ctx==='fluxo'&&S.v3&&S.v3.regime==='competencia'?`Valores em R$ mil, pagos e recebidos, colocados no mês de competência: recebimentos pelo mês da venda e pagamentos pela data da verba (quando a planilha do mês traz essas datas; antes disso, o mês do caixa). <b>AV %</b> = cada linha dividida pelo <b>total de entradas</b> do mesmo mês.`
    :`Valores em R$ mil, na data em que o dinheiro entrou ou saiu (pagamento e recebimento). <b>AV %</b> = cada linha dividida pelo <b>total de entradas</b> do mesmo mês. <b>AH %</b> = comparação com o mesmo mês de ${ano-1}. Faturamento e custo da mercadoria vendida do sistema da empresa entram só na DRE.`;
  const bloco=(t,h)=>h?`<div class="nt-b"><h3>${t}</h3>${h}</div>`:'';
  return `<section class="panel notas-tela"><h2 style="margin:0 0 6px">Notas desta tela</h2>
    ${bloco('De onde vêm os valores',fontesH)}
    ${bloco('Pontos de atenção',at.length?`<ul>${at.map(x=>`<li>${x}</li>`).join('')}</ul>`:'<p class="hint" style="margin:0">Nada fora do normal neste ano.</p>')}
    ${bloco('Lançamentos para conferir',lanc?`<ul>${lanc}</ul>`:'')}
    ${bloco('Como ler',`<p style="margin:0">${ler}</p>`)}</section>`}

const css=document.createElement('style');css.textContent=`
.notas-tela{margin-top:14px;font-size:13.5px;line-height:1.5}
.notas-tela .nt-b{padding:8px 0;border-top:1px solid var(--line)}
.notas-tela h3{margin:0 0 4px;font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:var(--ink-2)}
.notas-tela ul{margin:0;padding-left:18px}.notas-tela li{margin:2px 0}`;document.head.appendChild(css);

// Fluxo de caixa diário (Gestor): os valores vêm dos lançamentos do próprio app
const gestor=`<section class="panel notas-tela"><h2 style="margin:0 0 6px">Notas desta tela</h2>
  <div class="nt-b"><h3>De onde vêm os valores</h3><ul><li><b>Pago e recebido:</b> contas a pagar e a receber do app já baixadas, na data do pagamento.</li>
  <li><b>Em aberto:</b> contas ainda não pagas, na data de vencimento.</li><li><b>Saldos:</b> saldo inicial de cada banco cadastrado mais o que foi pago e recebido nele.</li></ul></div>
  <div class="nt-b"><h3>Como ler</h3><p style="margin:0">Para ver por grupo de contas, com orçado e forecast, use o Fluxo de caixa – análise.</p></div></section>`;

window.Origem={notas,gestor};
})();
