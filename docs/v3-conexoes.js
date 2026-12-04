// ===================== Gevans Dados no Gestor · Conexões de dados
// Obter dados (como o "Obter dados" do Power BI): arquivo Excel/CSV/PDF/JSON, link de API ou banco SQL do cliente.
// A base fica guardada na empresa (dados_bases/dados_linhas, migração 0030) e entra nas mesmas telas de BI.
// Entregar dados: Excel e PDF (telas de BI), API com chave por empresa e acesso SQL só de leitura, para Power BI e Excel.
(()=>{
if(typeof S==='undefined'||typeof ROTAS==='undefined'||!window.FontesDados)return;
const F=window.FontesDados;
IC.conexoes='<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>';
const API_URL=SUPABASE_URL+'/functions/v1/dados-api';
const DB={host:'db.vovomhtwqfnlidqlmycu.supabase.co',pooler:'aws-0-sa-east-1.pooler.supabase.com',ref:'vovomhtwqfnlidqlmycu',porta:5432,banco:'postgres'};
const RECURSOS=[['fluxo_mensal','Tudo mês a mês: realizado e orçado, por competência e por caixa'],['realizado_competencia','Realizado por competência, linha a linha'],['realizado_caixa','Pagamentos e recebimentos efetivos'],['contas_abertas','Contas a pagar e a receber em aberto'],['orcado_competencia','Orçamento e forecast por competência'],['orcado_caixa','Orçamento e forecast por caixa (com as premissas)'],['contas','Plano de contas'],['empresas','Empresa']];
const C=S.cx=S.cx||{emp:null,fonte:'arquivo',tabelas:[],t:0,mapa:{},n:null,origem:'',detalhe:'',ver:null,ano:null,cache:{}};
const dataBR=t=>t?new Date(t).toLocaleDateString('pt-BR'):'–';
const ehAdmin=id=>S.papeis[id]==='admin';
const ORIG={excel:'Excel',csv:'CSV',pdf:'PDF',web:'Link de API',sql:'Banco SQL',manual:'Manual'};

const css=document.createElement('style');css.textContent=`
.cx-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:14px}
.cx-fontes{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 12px}
.cx-fontes button{font:inherit;font-size:13px;font-weight:600;border:1px solid var(--line);background:var(--surface);color:var(--ink-2);border-radius:8px;padding:8px 12px;cursor:pointer;min-height:38px}
.cx-fontes button[aria-pressed="true"]{background:var(--ink);color:var(--surface);border-color:var(--ink)}
.cx-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
.cx-form label{display:flex;flex-direction:column;gap:3px;font-size:12px;color:var(--ink-2);min-width:0}
.cx-form input,.cx-form select,.cx-form textarea{font:inherit;font-size:13px;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:7px;padding:8px 10px;min-height:38px;min-width:0;width:100%}
.cx-form textarea{font-family:ui-monospace,Menlo,Consolas,monospace;min-height:90px;resize:vertical}
.cx-form .full{grid-column:1/-1}
.cx-map{width:100%;border-collapse:collapse;font-size:13px}.cx-map td{padding:5px 6px;border-bottom:1px solid var(--line)}
.cx-map select{font:inherit;font-size:13px;width:100%;border:1px solid var(--line);border-radius:6px;padding:5px 7px;background:var(--surface);color:var(--ink)}
.cx-seg{word-break:break-all;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12.5px;background:var(--surface-2);border:1px solid var(--line);border-radius:8px;padding:8px 10px;display:block}
.cx-passos{margin:6px 0 0;padding-left:20px;font-size:13px;display:flex;flex-direction:column;gap:4px}
.cx-tab{width:100%;border-collapse:collapse;font-size:13px}.cx-tab th,.cx-tab td{padding:7px 6px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
.cx-tab th{font-size:11.5px;color:var(--ink-2);font-weight:600}
.cx-wrap{overflow-x:auto}
.cx-tab td{white-space:normal;overflow-wrap:anywhere}.cx-tab code{overflow-wrap:anywhere}
`;document.head.appendChild(css);

// ---------- dados
async function bases(emp){const {data,error}=await sb.from('dados_bases').select('*').eq('empresa_id',emp).order('atualizado_em',{ascending:false});if(error)throw error;return data}
async function acessos(emp){const {data,error}=await sb.from('acessos_dados').select('id,tipo,nome,prefixo,papel,criado_em,ultimo_uso,usos,revogado_em').eq('empresa_id',emp).order('criado_em',{ascending:false});if(error)throw error;return data}
const faltaMigracao=e=>/dados_bases|acessos_dados|relation .* does not exist|schema cache/i.test(e?.message||'');

// ---------- telas
function blocoFonte(){const f=C.fonte;let corpo='';
  if(f==='arquivo')corpo=`<label class="drop" for="cxArq" style="border:2px dashed var(--line);border-radius:10px;padding:16px;display:flex;flex-direction:column;align-items:center;gap:6px;background:var(--surface-2);cursor:pointer;text-align:center"><b>Escolher arquivo</b><span class="hint">Excel, CSV, PDF com tabela ou JSON</span><input id="cxArq" type="file" accept=".xlsx,.xls,.csv,.pdf,.json" hidden></label>`;
  else if(f==='web')corpo=`<div class="cx-form"><label class="full">Link da API ou do arquivo (JSON ou CSV)<input id="cxUrl" type="url" placeholder="https://api.seusistema.com/lancamentos"></label><label>Cabeçalho (opcional)<input id="cxHn" placeholder="Authorization"></label><label>Valor do cabeçalho<input id="cxHv" type="password" autocomplete="off" placeholder="Bearer …"></label></div><div style="margin-top:8px"><button class="btn" data-cx="buscar-web">Buscar</button></div>`;
  else corpo=`<div class="cx-form"><label>Banco<select id="cxTipo"><option value="postgres">PostgreSQL</option><option value="mysql">MySQL / MariaDB</option><option value="sqlserver">SQL Server</option></select></label><label>Servidor<input id="cxHost" placeholder="ip\\INSTANCIA,porta ou servidor.com.br"></label><label>Porta<input id="cxPorta" inputmode="numeric" placeholder="padrão"></label><label>Banco de dados<input id="cxBanco"></label><label>Usuário<input id="cxUser" autocomplete="off"></label><label>Senha<input id="cxSenha" type="password" autocomplete="new-password"></label><label class="full">Consulta (só SELECT)<textarea id="cxSql" spellcheck="false" placeholder="select tipo, competencia, conta, valor from vw_orcado_realizado"></textarea></label></div><p class="hint" style="margin:6px 0 0">A senha vale só para esta busca e não fica guardada. Use um usuário só de leitura e o endereço público do servidor.</p><div style="margin-top:8px"><button class="btn" data-cx="buscar-sql">Consultar</button></div>`;
  return corpo}
function blocoMapa(){const t=C.tabelas[C.t];if(!t)return '';const n=C.n;
  const op=i=>`<option value="">— não tem —</option>`+t.cab.map((h,j)=>`<option value="${j}" ${i===j?'selected':''}>${esc(h)}</option>`).join('');
  const nO=n.rows.filter(r=>r.tipo==='orcado').length,nR=n.rows.length-nO;const e=n.erros,fora=e.semConta+e.semData+e.semValor+e.semTipo;
  return `<div class="panel" style="margin-top:14px"><h2 style="font-size:15px;margin:0 0 4px">Confira as colunas</h2><p class="hint" style="margin:0 0 8px">${esc(C.detalhe)} · ${num.format(t.linhas.length)} linhas lidas</p>
   ${C.tabelas.length>1?`<label class="hint">Aba ou tabela <select id="cxTab" class="v3-sel">${C.tabelas.map((x,i)=>`<option value="${i}" ${i===C.t?'selected':''}>${esc(x.nome)}</option>`).join('')}</select></label>`:''}
   <table class="cx-map"><tbody>${F.CAMPOS.map(([c,nm])=>`<tr><td>${nm}</td><td><select data-cxcampo="${c}" aria-label="${esc(nm)}">${op(C.mapa[c])}</select></td></tr>`).join('')}</tbody></table>
   <p style="margin:8px 0"><span class="chip good">${num.format(nR)} realizado</span> <span class="chip info">${num.format(nO)} orçado</span> <span class="chip mute">${Object.keys(n.contas).length} contas</span> ${fora?`<span class="chip bad">${num.format(fora)} linhas fora</span>`:''}</p>
   <div class="cx-form"><label>Nome da base<input id="cxNome" maxlength="120" value="${esc(C.nomeBase||C.detalhe.slice(0,60))}"></label></div>
   <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-cx="salvar" ${n.rows.length?'':'disabled'}>Guardar na empresa</button><button class="btn ghost" data-cx="descartar">Descartar</button></div>
   <p class="hint" style="margin:6px 0 0">Se já existir uma base com o mesmo nome, ela é substituída.</p></div>`}
async function blocoVer(emp){const b=C.cache.bases?.find(x=>x.id===C.ver);if(!b)return '';
  if(C.cache.verId!==b.id){C.cache.linhas=await todos(()=>sb.from('dados_linhas').select('empresa_id,tipo,competencia,data_caixa,conta_codigo,conta_nome,grupo_dre,valor,unidade').eq('base_id',b.id).order('id'));C.cache.verId=b.id;C.ano=null}
  const {rows}=F.deLinhasSalvas(C.cache.linhas);if(!rows.length)return '';
  const anos=[...new Set(rows.map(r=>r.comp.slice(0,4)))].sort();if(!C.ano||!anos.includes(String(C.ano)))C.ano=F.anoPadrao(rows,HOJE);
  const D=F.montarD(rows,C.ano,{});window.V3BI.usar(D);
  return `<section class="panel" style="margin-top:14px" id="cxVer"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:flex-end"><div><h2 style="font-size:15px;margin:0">Base “${esc(b.nome)}” no Fluxo de caixa BI</h2><p class="hint" style="margin:2px 0 0">Mesmo motor e mesmas telas do Gestor. Os botões de Exportar geram PDF e Excel desta base.</p></div><div style="display:flex;gap:8px;align-items:flex-end"><label class="hint">Ano<br><select id="cxAno" class="v3-sel">${anos.map(a=>`<option ${+a===C.ano?'selected':''}>${a}</option>`).join('')}</select></label><button class="btn ghost" data-cx="fechar-ver">Fechar</button></div></div></section>
   <div style="margin-top:12px">${await window.V3BI.telaFluxo(D)}</div>`}
function blocoAcessos(emp,ac){const adm=ehAdmin(emp);const api=ac.filter(a=>a.tipo==='api'),sql=ac.filter(a=>a.tipo==='sql');
  const linha=a=>`<tr${a.revogado_em?' style="opacity:.55"':''}><td><b>${esc(a.nome)}</b><br><span class="hint">${a.tipo==='api'?esc(a.prefixo)+'…':esc(a.papel)}</span></td><td>${dataBR(a.criado_em)}</td><td>${a.ultimo_uso?dataBR(a.ultimo_uso)+' · '+num.format(a.usos)+'×':a.tipo==='api'?'nunca':'–'}</td><td>${a.revogado_em?'<span class="chip mute">revogada</span>':adm?`<button class="linkbtn" data-cxrev="${a.id}">Revogar</button>`:'<span class="chip good">ativa</span>'}</td></tr>`;
  const tab=(ls,vazio)=>ls.length?`<div class="cx-wrap"><table class="cx-tab"><thead><tr><th>Nome</th><th>Criada</th><th>Último uso</th><th></th></tr></thead><tbody>${ls.map(linha).join('')}</tbody></table></div>`:`<p class="hint" style="margin:6px 0">${vazio}</p>`;
  const semAdm=adm?'':'<p class="hint" style="margin:6px 0 0">Só o administrador da empresa cria e revoga acessos.</p>';
  return `<div class="cx-grid" style="margin-top:14px">
   <section class="panel"><h2 style="font-size:15px;margin:0">API com chave</h2><p class="hint" style="margin:2px 0 8px">Para Power BI (Obter dados › Web), Excel (Dados › Da Web) e outros sistemas. A chave só enxerga esta empresa.</p>
    ${tab(api,'Nenhuma chave criada.')}${adm?'<div class="cx-form" style="margin-top:8px;grid-template-columns:1fr auto;align-items:end"><label>Nome da nova chave<input id="cxNomeApi" maxlength="80" placeholder="Power BI do financeiro"></label><button class="btn" data-cx="nova-chave">Criar chave</button></div>':semAdm}</section>
   <section class="panel"><h2 style="font-size:15px;margin:0">Acesso SQL só de leitura</h2><p class="hint" style="margin:2px 0 8px">Conexão direta ao banco (PostgreSQL) para Power BI, Excel, Metabase ou DBeaver. Vê só as tabelas de BI desta empresa.</p>
    ${tab(sql,'Nenhum acesso SQL criado.')}${adm?'<div class="cx-form" style="margin-top:8px;grid-template-columns:1fr auto;align-items:end"><label>Nome do novo acesso<input id="cxNomeSql" maxlength="80" placeholder="Power BI da diretoria"></label><button class="btn" data-cx="novo-sql">Criar acesso</button></div>':semAdm}</section>
   <section class="panel"><h2 style="font-size:15px;margin:0">Excel e PDF</h2><p class="hint" style="margin:2px 0 8px">Cada tela de BI tem Exportar PDF e Exportar Excel.</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" data-v3go="fluxo-bi">Fluxo de caixa – análise</button><button class="btn ghost" data-v3go="gestao">Painel geral</button><button class="btn ghost" data-v3go="dre">DRE</button></div></section>
   <section class="panel"><h2 style="font-size:15px;margin:0">O que sai</h2><div class="cx-wrap"><table class="cx-tab"><tbody>${RECURSOS.map(([r,d])=>`<tr><td><code>${r}</code></td><td class="hint">${d}</td></tr>`).join('')}</tbody></table></div><p class="hint" style="margin:6px 0 0">Junta o que é lançado no app e as bases guardadas acima.</p></section></div>`}

async function vConexoes(){
  const emps=S.empresas;if(!emps.length)return semEmpresa();
  if(!emps.some(e=>e.id===C.emp))C.emp=(selEmp()[0]||emps[0]).id;const emp=C.emp;
  let bs,ac;try{[bs,ac]=await Promise.all([bases(emp),acessos(emp)])}catch(e){if(faltaMigracao(e))return vazio('Conexões de dados ainda não ativadas','<p style="margin:0">Falta aplicar no banco a atualização 0030 (Gevans Dados). Depois disso esta tela funciona.</p>');throw e}
  C.cache.bases=bs;const pode=podeEditar(emp);
  const selE=emps.length>1?`<label class="hint">Empresa<br><select id="cxEmp" class="v3-sel">${emps.map(e=>`<option value="${e.id}" ${e.id===emp?'selected':''}>${esc(nomeEmp(e))}</option>`).join('')}</select></label>`:'';
  const lista=bs.length?`<div class="cx-wrap"><table class="cx-tab"><thead><tr><th>Base</th><th>Origem</th><th>Linhas</th><th>Atualizada</th><th></th></tr></thead><tbody>${bs.map(b=>`<tr><td><b>${esc(b.nome)}</b>${b.detalhe?`<br><span class="hint">${esc(b.detalhe)}</span>`:''}</td><td>${ORIG[b.origem]||b.origem}</td><td>${num.format(b.linhas)}</td><td>${dataBR(b.atualizado_em)}</td><td><span style="display:flex;flex-wrap:wrap;gap:2px 10px"><button class="linkbtn" data-cxver="${b.id}">Ver no BI</button><button class="linkbtn" data-cxxls="${b.id}">Excel</button>${pode&&b.config?.sql?`<button class="linkbtn" data-cxatu="${b.id}">Atualizar</button>`:''}${pode?`<button class="linkbtn" data-cxdel="${b.id}" style="color:var(--bad)">Excluir</button>`:''}</span></td></tr>`).join('')}</tbody></table></div>`:'<p class="hint" style="margin:6px 0">Nenhuma base guardada. Traga uma planilha, PDF, API ou banco SQL ao lado.</p>';
  return `<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-end"><p class="hint" style="margin:0;max-width:720px">Traga dados de onde o cliente já tem (como no Power BI) e entregue para onde ele precisa. Tudo separado por empresa.</p>${selE}</div>
   <div class="cx-grid" style="margin-top:12px">
    <section class="panel"><h2 style="font-size:15px;margin:0">Obter dados</h2>${pode?`<div class="cx-fontes" role="group" aria-label="Fonte">${[['arquivo','Arquivo'],['web','Link de API'],['sql','Banco SQL']].map(([k_,n])=>`<button type="button" aria-pressed="${C.fonte===k_}" data-cxfonte="${k_}">${n}</button>`).join('')}</div>${blocoFonte()}`:'<p class="hint">Seu acesso é só de consulta nesta empresa.</p>'}</section>
    <section class="panel"><h2 style="font-size:15px;margin:0 0 6px">Bases guardadas</h2>${lista}</section>
   </div>
   ${C.atu?blocoAtualizar():''}
   ${C.n?blocoMapa():''}
   ${C.ver?await blocoVer(emp):''}
   <h2 style="font-size:16px;margin:22px 0 0">Entregar dados</h2>
   ${blocoAcessos(emp,ac)}`}

// ---------- atualizar uma base SQL guardada: só quando a pessoa clica; a senha é digitada na hora e não fica guardada
function blocoAtualizar(){const b=C.cache.bases?.find(x=>x.id===C.atu);if(!b||!b.config)return '';const c=b.config;
  return `<div class="panel" id="cxAtu" style="margin-top:14px"><h2 style="font-size:15px;margin:0 0 4px">Atualizar “${esc(b.nome)}”</h2>
   <p class="hint" style="margin:0 0 8px">Busca de novo no banco ${esc(c.banco||'')} (${esc(c.host||'')}) com a mesma consulta e troca as linhas desta base. Última atualização: ${dataBR(b.atualizado_em)}.</p>
   <div class="cx-form"><label>Usuário<input value="${esc(c.usuario||'')}" disabled></label><label>Senha do banco<input id="cxAtuSenha" type="password" autocomplete="new-password"></label></div>
   <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-cx="atualizar-base">Atualizar agora</button><button class="btn ghost" data-cx="fechar-atu">Cancelar</button></div>
   <p class="hint" style="margin:6px 0 0">A senha não fica guardada: ela vai só nesta busca.</p></div>`}
async function atualizarBase(bt){const b=C.cache.bases.find(x=>x.id===C.atu);const c=b.config;const senha=document.getElementById('cxAtuSenha').value;if(!senha)throw new Error('Digite a senha do banco.');
  bt.textContent='Consultando o banco…';const r=await conector({tipo:c.tipo,host:c.host,porta:c.porta,banco:c.banco,usuario:c.usuario,senha,sql:c.sql});
  const t=F.tabelaDeObjetos(r.linhas,'Consulta');if(!t.linhas.length)throw new Error('A consulta não trouxe linhas. Nada foi trocado.');
  const mapa=c.mapa&&Object.keys(c.mapa).length?c.mapa:F.detectar(t.cab);const n=F.normalizar(t,mapa);if(!n.rows.length)throw new Error('As colunas mudaram e nenhuma linha foi reconhecida. Nada foi trocado.');
  // grava a base nova inteira antes de apagar a antiga: se algo falhar no meio, a antiga continua valendo
  const {data:nb,error}=await sb.from('dados_bases').insert({empresa_id:b.empresa_id,nome:b.nome+' (atualizando)',origem:'sql',detalhe:b.detalhe,linhas:n.rows.length,config:{...c,mapa}}).select().single();if(error)throw error;
  const ls=F.paraGravar(n.rows,nb.id,b.empresa_id);
  for(let i=0;i<ls.length;i+=1000){bt.textContent=`Guardando ${Math.min(i+1000,ls.length)} de ${ls.length}…`;const {error:e2}=await sb.from('dados_linhas').insert(ls.slice(i,i+1000));if(e2){await sb.from('dados_bases').delete().eq('id',nb.id);throw e2}}
  const {error:e3}=await sb.from('dados_bases').delete().eq('id',b.id);if(e3){await sb.from('dados_bases').delete().eq('id',nb.id);throw e3}
  await sb.from('dados_bases').update({nome:b.nome}).eq('id',nb.id);
  C.atu=null;I.cache={};if(C.ver===b.id)C.ver=nb.id;C.cache.verId=null;
  toast(`Base “${b.nome}” atualizada: ${num.format(n.rows.length)} linhas (antes ${num.format(b.linhas)}).`);await render(true)}

// ---------- ações
function carregar(tabelas,origem,detalhe){if(origem!=='sql')C.sqlCfg=null;C.tabelas=tabelas.filter(t=>t.linhas.length&&!/premiss/.test(F.norm(t.nome)));if(!C.tabelas.length){toast('Não achei linhas para importar.');return}
  C.t=C.tabelas.reduce((b,t,i)=>Object.keys(F.detectar(t.cab)).length>Object.keys(F.detectar(C.tabelas[b].cab)).length?i:b,0);
  C.mapa=F.detectar(C.tabelas[C.t].cab);C.origem=origem;C.detalhe=detalhe;C.nomeBase='';C.n=F.normalizar(C.tabelas[C.t],C.mapa);render(true)}
async function conector(body){const {data,error}=await sb.functions.invoke('dados-conector',{body:{empresa_id:C.emp,...body}});
  if(error){let m=error.message;try{m=(await error.context.json()).erro||m}catch(e){}throw new Error(m)}if(data?.erro)throw new Error(data.erro);return data}
async function ocupado(bt,txt,fn){const t0=bt.textContent;bt.disabled=true;bt.textContent=txt;try{await fn()}catch(e){toast(traduz(e))}finally{bt.disabled=false;bt.textContent=t0}}
function mostraSegredo(titulo,html){drawer(`<h3>${titulo}</h3><div style="display:flex;flex-direction:column;gap:12px">${html}</div><div class="actions" style="margin-top:14px"><button class="btn" type="button" data-cx="fechar-segredo">Já copiei, fechar</button></div>`)}
const copiar=v=>`<span style="display:flex;gap:6px;align-items:stretch"><code class="cx-seg" style="flex:1">${esc(v)}</code><button class="btn ghost" data-cxcopia="${esc(v)}">Copiar</button></span>`;

document.addEventListener('click',async ev=>{
  const fo=ev.target.closest('[data-cxfonte]');if(fo){C.fonte=fo.dataset.cxfonte;render(true);return}
  const cp=ev.target.closest('[data-cxcopia]');if(cp){try{await navigator.clipboard.writeText(cp.dataset.cxcopia);toast('Copiado.')}catch(e){toast('Selecione e copie manualmente.')}return}
  const vr=ev.target.closest('[data-cxver]');if(vr){C.ver=vr.dataset.cxver;await render(true);document.getElementById('cxVer')?.scrollIntoView({behavior:'smooth'});return}
  const xl=ev.target.closest('[data-cxxls]');if(xl){const b=C.cache.bases.find(x=>x.id===xl.dataset.cxxls);
    const ls=await todos(()=>sb.from('dados_linhas').select('empresa_id,tipo,competencia,data_caixa,conta_codigo,conta_nome,grupo_dre,valor,unidade').eq('base_id',b.id).order('id'));
    const ws=XLSX.utils.json_to_sheet(ls.map(l=>({Tipo:l.tipo==='orcado'?'Orçado':'Realizado','Competência':l.competencia,'Data pagamento':l.data_caixa||'','Código':l.conta_codigo||'',Conta:l.conta_nome,'Grupo DRE':F.GRUPOS[l.grupo_dre]||l.grupo_dre||'',Valor:+l.valor,Empresa:l.unidade||''})));
    const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Lançamentos');XLSX.writeFile(wb,'base-'+F.norm(b.nome).replace(/[^a-z0-9]+/g,'-')+'.xlsx');return}
  const at=ev.target.closest('[data-cxatu]');if(at){C.atu=at.dataset.cxatu;await render(true);document.getElementById('cxAtu')?.scrollIntoView({behavior:'smooth'});document.getElementById('cxAtuSenha')?.focus();return}
  const dl=ev.target.closest('[data-cxdel]');if(dl){if(dl.dataset.ok!=='1'){dl.dataset.ok='1';dl.textContent='Confirmar exclusão';setTimeout(()=>{dl.dataset.ok='';dl.textContent='Excluir'},4000);return}
    const {error}=await sb.from('dados_bases').delete().eq('id',dl.dataset.cxdel);if(error){toast(traduz(error));return}I.cache={};if(C.ver===dl.dataset.cxdel)C.ver=null;toast('Base excluída.');render(true);return}
  const rv=ev.target.closest('[data-cxrev]');if(rv){if(rv.dataset.ok!=='1'){rv.dataset.ok='1';rv.textContent='Confirmar';setTimeout(()=>{rv.dataset.ok='';rv.textContent='Revogar'},4000);return}
    const {error}=await sb.rpc('revogar_acesso_dados',{p_id:rv.dataset.cxrev});if(error){toast(traduz(error));return}toast('Acesso revogado. Quem usava não conecta mais.');render(true);return}
  const b=ev.target.closest('[data-cx]');if(!b)return;const a=b.dataset.cx;
  if(a==='buscar-web')return ocupado(b,'Buscando…',async()=>{const url=document.getElementById('cxUrl').value.trim();if(!/^https?:\/\//.test(url))throw new Error('Cole um link que comece com https://');
    const hn=document.getElementById('cxHn').value.trim(),hv=document.getElementById('cxHv').value;const r=await conector({tipo:'web',url,cabecalhos:hn?{[hn]:hv}:{}});
    let host;try{host=new URL(url).hostname}catch(e){host='API'}carregar([F.tabelaDeTexto(r.conteudo,host)],'web',url.split('?')[0])});
  if(a==='buscar-sql')return ocupado(b,'Consultando…',async()=>{const g=id=>document.getElementById(id).value.trim();
    const r=await conector({tipo:g('cxTipo'),host:g('cxHost'),porta:g('cxPorta'),banco:g('cxBanco'),usuario:g('cxUser'),senha:document.getElementById('cxSenha').value,sql:document.getElementById('cxSql').value});
    if(r.cortado)toast('Vieram as primeiras 100 mil linhas.');C.sqlCfg={tipo:g('cxTipo'),host:g('cxHost'),porta:g('cxPorta'),banco:g('cxBanco'),usuario:g('cxUser'),sql:document.getElementById('cxSql').value};carregar([F.tabelaDeObjetos(r.linhas,'Consulta')],'sql',g('cxTipo')+' · '+g('cxHost')+(g('cxBanco')?' / '+g('cxBanco'):''))});
  if(a==='fechar-segredo'){fecharDrawer();return}
  if(a==='fechar-atu'){C.atu=null;render(true);return}
  if(a==='atualizar-base')return ocupado(b,'Atualizando…',()=>atualizarBase(b));
  if(a==='descartar'){C.n=null;C.tabelas=[];render(true);return}
  if(a==='fechar-ver'){C.ver=null;render(true);return}
  if(a==='salvar')return ocupado(b,'Guardando…',async()=>{const nome=document.getElementById('cxNome').value.trim();if(!nome)throw new Error('Dê um nome para a base.');
    const rows=C.n.rows;const velha=C.cache.bases.find(x=>x.nome.toLowerCase()===nome.toLowerCase());
    if(velha){const {error}=await sb.from('dados_bases').delete().eq('id',velha.id);if(error)throw error}
    const {data:nb,error}=await sb.from('dados_bases').insert({empresa_id:C.emp,nome,origem:C.origem,detalhe:C.detalhe.slice(0,300),linhas:rows.length,...(C.origem==='sql'&&C.sqlCfg?{config:{...C.sqlCfg,mapa:C.mapa}}:{})}).select().single();if(error)throw error;
    const ls=F.paraGravar(rows,nb.id,C.emp);for(let i=0;i<ls.length;i+=1000){b.textContent=`Guardando ${Math.min(i+1000,ls.length)} de ${ls.length}…`;const {error:e2}=await sb.from('dados_linhas').insert(ls.slice(i,i+1000));if(e2){await sb.from('dados_bases').delete().eq('id',nb.id);throw e2}}
    C.n=null;C.tabelas=[];C.ver=nb.id;C.cache.verId=null;I.cache={};toast(`Base “${nome}” guardada com ${num.format(rows.length)} linhas.`);await render(true);document.getElementById('cxVer')?.scrollIntoView({behavior:'smooth'})});
  if(a==='nova-chave')return ocupado(b,'Criando…',async()=>{const nome=prompt_('cxNomeApi','Power BI');const {data,error}=await sb.rpc('criar_chave_api',{p_empresa:C.emp,p_nome:nome});if(error)throw error;const k_=data[0].chave;
    const ex=API_URL+'?recurso=fluxo_mensal&formato=csv';
    mostraSegredo('Chave de API criada',`<div class="effect bad">Copie agora: a chave não aparece de novo. Quem tiver a chave lê os dados desta empresa.</div>
     <div><b>Chave</b>${copiar(k_)}</div><div><b>Endereço</b>${copiar(ex)}</div>
     <div><b>No Power BI</b><ol class="cx-passos"><li>Obter dados › Web › Avançado.</li><li>Partes da URL: cole o endereço acima (troque <code>fluxo_mensal</code> por outro recurso se quiser).</li><li>Cabeçalho: <code>x-api-key</code> com a chave.</li><li>Acesso: Anônimo. O Power BI lê o CSV e atualiza quando você mandar.</li></ol></div>
     <div><b>No Excel</b><ol class="cx-passos"><li>Dados › Obter dados › Da Web › Avançado.</li><li>Mesmo endereço e mesmo cabeçalho. Use <code>formato=csv-br</code> para vírgula decimal.</li></ol></div>
     <p class="hint" style="margin:0">Também aceita <code>formato=json</code> e filtros <code>de=AAAA-MM-DD</code> e <code>ate=AAAA-MM-DD</code>.</p>`);render(true)});
  if(a==='novo-sql')return ocupado(b,'Criando…',async()=>{const nome=prompt_('cxNomeSql','Power BI SQL');const {data,error}=await sb.rpc('criar_acesso_sql',{p_empresa:C.emp,p_nome:nome});if(error)throw error;const u=data[0];
    mostraSegredo('Acesso SQL criado',`<div class="effect bad">Copie a senha agora: ela não aparece de novo.</div>
     <div class="cx-form"><div class="full"><b>Servidor</b>${copiar(DB.pooler)}</div><div><b>Porta</b>${copiar(String(DB.porta))}</div><div><b>Banco</b>${copiar(DB.banco)}</div><div class="full"><b>Usuário</b>${copiar(u.usuario+'.'+DB.ref)}</div><div class="full"><b>Senha</b>${copiar(u.senha)}</div></div>
     <div><b>No Power BI</b><ol class="cx-passos"><li>Obter dados › Banco de dados PostgreSQL.</li><li>Servidor: <code>${esc(DB.pooler)}:${DB.porta}</code>, banco <code>${DB.banco}</code>.</li><li>Usuário e senha acima (aba Banco de dados).</li><li>Abra o esquema <b>bi</b> e marque as tabelas (fluxo_mensal é a mais fácil).</li></ol></div>
     <p class="hint" style="margin:0">Se o seu programa conectar por IPv6, também funciona com o servidor <code>${esc(DB.host)}</code> e o usuário <code>${esc(u.usuario)}</code>. Só leitura, até 60 s por consulta e 5 conexões ao mesmo tempo.</p>`);render(true)});
});
function prompt_(id,padrao){const i=document.getElementById(id);return (i&&i.value.trim())||padrao}
document.addEventListener('change',async ev=>{const t=ev.target;
  if(t.id==='cxEmp'){C.emp=t.value;C.n=null;C.ver=null;render(true)}
  else if(t.id==='cxAno'){C.ano=+t.value;render(true)}
  else if(t.id==='cxTab'){C.t=+t.value;C.mapa=F.detectar(C.tabelas[C.t].cab);C.n=F.normalizar(C.tabelas[C.t],C.mapa);render(true)}
  else if(t.dataset.cxcampo){C.mapa[t.dataset.cxcampo]=t.value===''?undefined:+t.value;C.n=F.normalizar(C.tabelas[C.t],C.mapa);render(true)}
  else if(t.id==='cxArq'&&t.files[0]){const f=t.files[0];try{const ext=(f.name.split('.').pop()||'').toLowerCase();carregar(await F.lerArquivo(f),ext==='pdf'?'pdf':ext==='csv'?'csv':'excel',f.name)}catch(e){console.warn(e);toast(e.message||'Não consegui ler o arquivo.')}}
});

// ---------- Indicadores: as bases da empresa no Painel gerencial e no Fluxo de caixa BI (tela principal do Gevans Dados)
const I=S.indic=Object.assign({emp:null,base:'',tab:'gestao',ano:null,cache:{}},S.indic||{});
async function vIndicadores(forcado){
  const emps=S.empresas;if(!emps.length)return semEmpresa();
  if(!emps.some(e=>e.id===I.emp))I.emp=(selEmp()[0]||emps[0]).id;const emp=I.emp;
  let bs;try{bs=await bases(emp)}catch(e){if(faltaMigracao(e))return vazio('Indicadores ainda não ativados','<p style="margin:0">Falta aplicar no banco a atualização 0030 (Gevans Dados).</p>');throw e}
  const subir=podeEditar(emp)?'<button class="btn" data-v3go="conexoes">Subir dados</button>':'';
  const selEmpI=emps.length>1?`<div style="display:flex;justify-content:flex-end;margin-bottom:12px"><label class="hint">Empresa<br><select id="indEmp" class="v3-sel">${emps.map(e=>`<option value="${e.id}" ${e.id===emp?'selected':''}>${esc(nomeEmp(e))}</option>`).join('')}</select></label></div>`:'';
  // grupo: o fluxo (não a DRE) lê o FLUXO de todas as empresas do grupo, do painel do Caixa e auditoria
  const G=forcado!=='dre'&&window.GrupoDados?await GrupoDados.linhas(emp).catch(e=>{console.warn(e);return null}):null;
  if(!bs.length&&!(G&&G.length))return selEmpI+vazio('Suba a primeira base','<p style="margin:0">Envie sua planilha de orçado e realizado (Excel, CSV ou PDF), um link de API ou conecte o banco de dados. Os indicadores aparecem na hora.</p>',subir);
  if(I.base&&!bs.some(b=>b.id===I.base))I.base='';
  const usaG=!!(G&&G.length&&!I.base);
  const ck=emp+':'+I.base;if(!usaG&&!I.cache[ck])I.cache[ck]=await todos(()=>{let q=sb.from('dados_linhas').select('empresa_id,base_id,tipo,competencia,data_caixa,conta_codigo,conta_nome,grupo_dre,valor,unidade').eq('empresa_id',emp);if(I.base)q=q.eq('base_id',I.base);return q.order('id')});
  // filtros estilo Power BI (Regional, Empresa, Cidade, Obra, Produto, Serviço, Insumo, Item): só no fluxo do grupo
  const FL=usaG&&window.Filtros?window.Filtros:null;
  // "Sem movimentos entre empresas do grupo": aportes e distribuições entre as empresas e a Taxa ADM (no grupo somam zero)
  const intra=l=>/^1\.02/.test(l.conta_nome||'')||/^1\.3\.2\.? *APORTE/i.test(l.descricao||'')||/^2\.12 DISTRIBUI.*PARA/i.test(l.descricao||'')||/^2\.12\.4/.test(l.descricao||'');
  const G2=usaG&&S.v3.intra==='sem'?G.filter(l=>!intra(l)):G;if(G2&&G2!==G){G2.mesesMov=G.mesesMov;G2.mesesDet=G.mesesDet;G2.detalhe=G.detalhe;G2.ano=G.ano;G2.mesReal=G.mesReal}
  let {rows}=F.deLinhasSalvas(usaG?(FL?FL.aplicar(G2):G2):I.cache[ck]);rows=forcado==='dre'?regrasDRE(rows):rows.filter(r=>!F.soDRE(r.c.codigo));const anos=[...new Set(rows.map(r=>r.comp.slice(0,4)))].sort();if(!anos.length&&usaG&&G.ano)anos.push(String(G.ano));
  if(!I.ano||!anos.includes(String(I.ano)))I.ano=usaG&&G.ano&&anos.includes(String(G.ano))?G.ano:F.anoPadrao(rows,HOJE);
  // AH: o ano anterior é montado antes (montarD reinicia os nomes das contas) e guardado só como números
  // filtro de mês (só no fluxo): Caixa = o que entrou e saiu no mês; Competência = o que foi pago ou recebido com competência no mês (mês da venda / data da verba)
  // vários meses ao mesmo tempo (ex.: out e nov): I.mes é a lista dos meses escolhidos (0 = jan)
  const mesesF=forcado==='dre'?[]:[...new Set((Array.isArray(I.mes)?I.mes:I.mes===''||I.mes==null?[]:[I.mes]).map(Number).filter(m=>m>=0&&m<12))].sort((a,b)=>a-b);
  const mesF=mesesF.length?mesesF[mesesF.length-1]:null,rows0=rows;
  const kmes=(a,m)=>a+'-'+String(m+1).padStart(2,'0');
  if(mesF!=null){const kms=mesesF.map(m=>kmes(I.ano,m));rows=rows.filter(r=>{const k=String(r.pag||r.comp||'').slice(0,7);return kms.includes(k)})}
  // competência com mês filtrado: o que foi pago/recebido no mês, aberto pelo mês de competência (vínculo PL)
  // AH: o ano anterior com os mesmos meses (antes o filtro de mês deixava o ano anterior vazio)
  const B_=window.V3BI,temAnt=anos.includes(String(I.ano-1));let ant=null;
  if(temAnt){const kp=mesesF.map(m=>kmes(I.ano-1,m)),rp=mesF==null?rows0:rows0.filter(r=>kp.includes(String(r.pag||r.comp||'').slice(0,7)));const Dp=F.montarD(rp,I.ano-1,{});ant={dre:B_.linhasMatriz(Dp,'realizado','competencia'),fluxo:B_.linhasMatriz(Dp,'realizado',S.v3.regime||'caixa'),a:I.ano-1}}
  const D=F.montarD(rows,I.ano,{});D.ant=ant;D.mesF=mesF;D.meses=mesesF;
  if(usaG){D.grupo={mesesMov:G.mesesMov||[],mesReal:G.mesReal||0,ano:G.ano};D.filtroTxt=FL?FL.texto():''}
  // mês filtrado sem nada realizado (ex.: planilha do mês ainda não subida): aviso em vez de gráfico zerado
  if(usaG&&D.filtroTxt&&!rows.length)D.semDados=true;
  if(mesF!=null){const re=rows.filter(r=>r.tipo==='realizado');D.semReal=mesesF.filter(m=>!re.some(r=>String(r.pag||r.comp||'').startsWith(kmes(I.ano,m))));if(!re.length)D.semRealMes=true;else if(S.v3.regime==='competencia')D.compRows=re}
  // notas da tela (de onde vêm os valores, pontos de atenção): mesmas linhas que a tela usa, já com as regras
  const cx=forcado!=='dre'&&(S.v3.regime||'caixa')==='caixa';I.notas={bs:usaG?[...bs,G.fonte]:bs,rows:rows.map(r=>({b:r.b,g:r.c.grupo_dre,k:String((cx?r.pag||r.comp:r.comp)||'').slice(0,7),v:r.v,tipo:r.tipo,nome:r.c.nome}))};window.V3BI.usar(D);const aba=forcado||I.tab;
  const sel=(id,ops,v,rot)=>`<label class="hint">${rot}<br><select id="${id}" class="v3-sel">${ops.map(([a,b])=>`<option value="${esc(a)}" ${String(a)===String(v)?'selected':''}>${esc(b)}</option>`).join('')}</select></label>`;
  const topo=`<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-end;margin-bottom:12px">
    ${forcado?`<p class="hint" style="margin:0">${forcado==='dre'?'DRE: receitas e despesas no mês em que aconteceram (competência).':'Fluxo de caixa: o que entrou e saiu do caixa, mês a mês, e a projeção.'}</p>`:`<div class="cx-fontes" role="tablist" style="margin:0">${[['gestao','Painel gerencial'],['fluxo-bi','Fluxo de caixa BI']].map(([k_,n])=>`<button type="button" role="tab" aria-pressed="${I.tab===k_}" data-indtab="${k_}">${n}</button>`).join('')}</div>`}
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end">${emps.length>1?sel('indEmp',emps.map(e=>[e.id,nomeEmp(e)]),emp,'Empresa'):''}${sel('indBase',[['',G&&G.length?'Fluxo do grupo (todas as empresas)':'Todas as bases ('+bs.length+')'],...bs.map(b=>[b.id,b.nome])],I.base,'Base')}${sel('indAno',anos.map(a=>[a,a]),I.ano,'Ano')}${forcado!=='dre'?selMeses(mesesF,I.ano):''}${subir}</div></div>`;
  const barraF=FL&&forcado!=='dre'&&aba!=='dre'?FL.barra(G):'';
  return topo+barraF+(aba==='dre'?telaDRE(D):aba==='fluxo-bi'?await window.V3BI.telaFluxo(D):await window.V3BI.telaGestao(D))}
// ---------- regras da DRE (competência dos fatos): receita = faturamento; custo = CMV; empréstimo só os juros;
// compra de mercadoria e de imobilizado não são despesa (o custo entra pelo CMV, o bem pelo ativo)
const RX_FORA=/amortiza|principal|empr[eé]stimo|financiamento|compra (de )?ativo|imobilizado|transfer[eê]ncia entre|aplica[cç][aã]o financeira|resgate de aplica/i,RX_COMPRA=/compra de mercadoria/i;
window.regrasDRE=rows=>regrasDRE(rows);
function regrasDRE(rows){const nome=r=>r.c.nome||'',mes=r=>String(r.comp||'').slice(0,7);
  // faturamento e CMV podem começar no meio da série (ex.: ERP novo): a troca vale só nos meses em que eles existem
  const mFat=new Set(),mCMV=new Set();rows.forEach(r=>{const c=r.c.codigo||'';if(/^FAT/i.test(c))mFat.add(r.tipo+mes(r));if(/^CMV/i.test(c))mCMV.add(r.tipo+mes(r))});
  const temFat=mFat.size>0,temCMV=mCMV.size>0;
  I.dreRegra={temFat,temCMV,fora:0,desde:[...mFat].map(k=>k.replace(/^\D+/,'')).sort()[0]||''};
  return rows.filter(r=>{const n=nome(r),juros=/juro/i.test(n),k=r.tipo+mes(r);
    if(RX_FORA.test(n)&&!juros){I.dreRegra.fora+=r.tipo==='realizado'?r.v:0;return false}
    // compra de mercadoria só sai nos meses com CMV (antes disso ela representa o custo, para o lucro não ficar inflado)
    if(mCMV.has(k)&&RX_COMPRA.test(n)){I.dreRegra.fora+=r.tipo==='realizado'?r.v:0;return false}
    // nos meses com faturamento, os recebimentos (financeiro) saem da receita
    if(mFat.has(k)&&r.c.grupo_dre==='receita_bruta'&&!/^FAT/i.test(r.c.codigo||''))return false;
    return true})}
// ---------- DRE das bases (competência), com subtotais e análise vertical
const DREV={realizado:'Realizado',forecast:'Realizado + previsão',orcado:'Orçado'};
const DRE_LIN=[['receita_bruta','Receita bruta'],['deducoes','(−) Deduções'],['=','Receita líquida','rl'],['custos','(−) Custos'],['=','Lucro bruto'],['despesas_operacionais','(−) Despesas operacionais'],['=','Resultado operacional'],
  ['resultado_financeiro','(±) Resultado financeiro'],['outras','(±) Outras receitas e despesas'],['=','Resultado antes do IR e CSLL'],['ir_csll','(−) IR e CSLL'],['=','Lucro líquido'],['nao_operacional','(±) Não operacional'],['_','(±) Sem grupo da DRE'],['=','Resultado final']];
I.dreV=I.dreV||'realizado';I.dreAb=I.dreAb||{};
function telaDRE(D){const B=window.V3BI,L=B.linhasMatriz(D,I.dreV,'competencia');const z=()=>Array(12).fill(0);
  const soma=v=>v.reduce((a,b)=>a+b,0),vazio=m=>I.dreV==='realizado'&&m>=D.corte;
  const k=v=>{const t=Math.round(v/1000);return t===0?'–':(t<0?'−':'')+Math.abs(t).toLocaleString('pt-BR')};
  // monta as linhas da DRE (grupos + subtotais) de uma lista do motor; serve para o ano e para o ano anterior
  const montar=L=>{const G={},C={};L.forEach(l=>{if(l.tipo==='g')G[l.id]=l.vals;else if(l.tipo==='c')(C[l.g]=C[l.g]||[]).push(l)});
    let acc=z(),rl=z();const rows=[];
    for(const [g,n,tag] of DRE_LIN){if(g==='='){const v=acc.slice();if(tag==='rl')rl=v;rows.push({t:'s',n,v});continue}
      if(g==='_'&&!G._)continue;const v=G[g]||z();acc=acc.map((a,i)=>a+v[i]);rows.push({t:'g',g,n,v,cs:C[g]||[]})}
    return {rows,rl}};
  const {rows,rl}=montar(L),P=D.ant?montar(D.ant.dre):null;
  const antG=P?Object.fromEntries(P.rows.map(r=>[r.t==='s'?'s:'+r.n:r.g,r])):{},antC=P?Object.fromEntries(P.rows.flatMap(r=>(r.cs||[]).map(c=>[c.id,c.vals]))):{};
  const ana=['av','ah'].includes(I.dreAna)&&!(I.dreAna==='ah'&&!P)?I.dreAna:'';
  const meses=MESES.map((_,m)=>m).filter(m=>!vazio(m)),somaM=v=>meses.reduce((a,m)=>a+v[m],0);
  // % só quando o valor aparece na tabela (≥ R$ 500); AH acima de 999% vira ">999%" (base do ano anterior pequena demais)
  const pc=x=>!isFinite(x)?'':Math.abs(x)>9.99?(x>0?'>+999%':'<−999%'):(x*100).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
  const avM=(v,m)=>Math.abs(v)>=500&&Math.abs(rl[m])>=500?pc(v/rl[m]):'',ahM=(v,p)=>Math.abs(p||0)>=500?pc((v-p)/Math.abs(p)):'';
  const cor=(v,p)=>v-p>=0?'var(--v3-in)':'var(--bad)';
  const sub=(v,p,m)=>{if(ana==='av')return `<span class="dv" style="color:var(--ink-3)">${avM(v,m)}</span>`;if(ana==='ah'&&p!=null){const t=ahM(v,p);return t?`<span class="dv" style="color:${cor(v,p)}">${t}</span>`:''}return ''};
  const tds=(v,pv)=>MESES.map((_,m)=>`<td>${vazio(m)?'':k(v[m])+sub(v[m],pv?pv[m]:null,m)}</td>`).join('')
    +`<td><b>${k(somaM(v))}</b>${ana==='av'?`<span class="dv" style="color:var(--ink-3)">${somaM(rl)?pc(somaM(v)/somaM(rl)):''}</span>`:ana==='ah'&&pv?(t=>t?`<span class="dv" style="color:${cor(somaM(v),somaM(pv))}">${t}</span>`:'')(ahM(somaM(v),somaM(pv))):''}</td>`
    +(ana==='ah'?`<td>${pv?k(somaM(pv)):''}</td>`:'');
  const seg=`<div class="v3-seg" role="group" aria-label="Visão">${Object.entries(DREV).map(([a,b])=>`<button type="button" aria-pressed="${I.dreV===a}" data-drev="${a}">${b}</button>`).join('')}</div>`;
  const segA=`<div class="v3-seg" role="group" aria-label="Análise">${[['','Valores'],['av','AV % mensal'],['ah','AH % vs '+(D.a-1)]].map(([a,b])=>`<button type="button" aria-pressed="${ana===a}" data-drea="${a}" ${a==='ah'&&!P?'disabled title="Sem dados do ano anterior"':''}>${b}</button>`).join('')}</div>`;
  const legenda=ana==='av'?' · AV = % da receita líquida do mesmo mês':ana==='ah'?` · AH = variação contra o mesmo mês de ${D.a-1}; o total compara os mesmos meses`:' · escolha AV ou AH para ver as análises';
  return `<div class="v3"><div class="panel"><div class="v3-ph"><div><h2>DRE ${D.a} · ${DREV[I.dreV]}</h2><p class="hint" style="margin:2px 0 0">R$ mil · competência · ${I.dreV==='realizado'&&D.corte<12?'realizado até '+MESES[Math.max(D.corte,1)-1]+'/'+String(D.a).slice(2)+' · ':''}clique no grupo para ver as contas${legenda}</p></div><div style="display:flex;gap:8px;flex-wrap:wrap">${segA}${seg}</div></div>
   ${notaDRE()}
   <div class="v3-mx"><table><thead><tr><th>Conta</th>${MESES.map(m=>`<th>${m}</th>`).join('')}<th>Total</th>${ana==='ah'?`<th>Total ${D.a-1}</th>`:''}</tr></thead><tbody>
   ${rows.map(r_=>r_.t==='s'?`<tr style="font-weight:700"><td style="background:var(--surface-2)">${esc(r_.n)}</td>${tds(r_.v,antG['s:'+r_.n]?.v).replace(/<td>/g,'<td style="background:var(--surface-2)">')}</tr>`
     :`<tr><td><button type="button" data-dreg="${r_.g}" style="all:unset;cursor:pointer">${r_.cs.length?(I.dreAb[r_.g]?'▾ ':'▸ '):''}${esc(r_.n)}</button></td>${tds(r_.v,antG[r_.g]?.v)}</tr>`+(I.dreAb[r_.g]?r_.cs.map(c=>`<tr style="color:var(--ink-2)"><td style="padding-left:28px" title="${esc(c.id)}">${esc(c.nome)}</td>${tds(c.vals,antC[c.id])}</tr>`).join(''):'')).join('')}
   </tbody></table></div></div></div>`}
function notaDRE(){const R=I.dreRegra||{};const it=[];
  it.push('Fora da DRE: amortização de empréstimo (entra só o juro) e compra de imobilizado'+(R.temCMV?' e compra de mercadoria (o custo vem do CMV)':'')+(R.fora?` (R$ ${Math.round(Math.abs(R.fora)/1000).toLocaleString('pt-BR')} mil no ano)`:'')+'.');
  if(R.temFat&&R.desde)it.push(`<b>Receita e custo:</b> a partir de ${R.desde.slice(5)}/${R.desde.slice(2,4)} pelo faturamento e pelo CMV do sistema da empresa; antes disso, pelos recebimentos e pelas compras.`);
  if(!R.temFat)it.push('<b>Receita:</b> ainda pelos recebimentos da base. Falta importar o <b>faturamento</b> (notas emitidas) para a receita ser pela competência.');
  if(!R.temCMV)it.push('<b>Custo:</b> por enquanto pelas compras de mercadoria. Falta importar o <b>CMV</b> (custo da mercadoria vendida) das vendas.');
  return `<div class="effect" style="margin:8px 0 0;font-size:12.5px">${it.join(' ')}</div>`}
document.addEventListener('click',ev=>{const v=ev.target.closest('[data-drev]');if(v){I.dreV=v.dataset.drev;render(true);return}
  const an=ev.target.closest('[data-drea]');if(an&&!an.disabled){I.dreAna=an.dataset.drea;render(true);return}
  const g=ev.target.closest('[data-dreg]');if(g){I.dreAb[g.dataset.dreg]=!I.dreAb[g.dataset.dreg];render(true)}});
document.addEventListener('click',ev=>{const t=ev.target.closest('[data-indtab]');if(t){I.tab=t.dataset.indtab;render(true)}});
// filtro de Mês com vários meses: lista com caixas de marcar, "Todos" e Aplicar
const MN_=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
function selMeses(ms,ano){const a2=String(ano).slice(2),txt=!ms.length?'Todos':ms.length<=3?ms.map(m=>MN_[m]+'/'+a2).join(', '):ms.length+' meses';
  return `<div class="hint" style="position:relative">Mês<br><details class="mes-dd"><summary class="v3-sel" aria-label="Escolher os meses">${txt}</summary><div class="mes-pop" role="group" aria-label="Meses">
    <label class="mes-o"><input type="checkbox" data-mes-todos ${ms.length?'':'checked'}> Todos</label>${MN_.map((m,i)=>`<label class="mes-o"><input type="checkbox" data-mes="${i}" ${ms.includes(i)?'checked':''}> ${m}/${a2}</label>`).join('')}
    <div class="mes-acts"><button type="button" class="btn ghost" data-mes-limpar>Limpar</button><button type="button" class="btn" data-mes-ok>Aplicar</button></div></div></details></div>`}
if(!document.getElementById('mesDdCss')){const st=document.createElement('style');st.id='mesDdCss';st.textContent=`.mes-dd{position:relative}.mes-dd>summary{list-style:none;cursor:pointer;min-width:120px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:200px}.mes-dd>summary::-webkit-details-marker{display:none}
.mes-pop{position:absolute;z-index:40;top:calc(100% + 4px);left:0;background:var(--surface,#fff);border:1px solid var(--line,#ddd);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.14);padding:8px;display:grid;grid-template-columns:1fr 1fr;gap:2px 10px;min-width:220px;color:var(--ink,#222)}
.mes-o{display:flex;gap:6px;align-items:center;padding:4px 2px;font-size:13px;cursor:pointer;white-space:nowrap}.mes-o:first-child{grid-column:1/-1;border-bottom:1px solid var(--line,#ddd);padding-bottom:6px;margin-bottom:2px}
.mes-acts{grid-column:1/-1;display:flex;gap:8px;justify-content:flex-end;margin-top:6px}
@media (max-width:600px){.mes-pop{position:fixed;left:12px;right:12px;top:auto;bottom:12px;min-width:0}}`;document.head.appendChild(st)}
document.addEventListener('change',ev=>{const t=ev.target;if(t.matches?.('[data-mes-todos]')){if(t.checked)t.closest('.mes-pop').querySelectorAll('[data-mes]').forEach(c=>c.checked=false)}else if(t.matches?.('[data-mes]')){const p=t.closest('.mes-pop');p.querySelector('[data-mes-todos]').checked=![...p.querySelectorAll('[data-mes]')].some(c=>c.checked)}});
document.addEventListener('click',ev=>{const t=ev.target.closest?.('[data-mes-ok],[data-mes-limpar]');if(!t){const ab=document.querySelector('.mes-dd[open]');if(ab&&!ab.contains(ev.target))ab.open=false;return}
  const p=t.closest('.mes-pop');I.mes=t.matches('[data-mes-limpar]')?[]:[...p.querySelectorAll('[data-mes]:checked')].map(c=>+c.dataset.mes);render(true)});
document.addEventListener('change',ev=>{const t=ev.target;if(t.id==='indEmp'){I.emp=t.value;I.base='';I.reg='';I.fl={};I.mes='';render(true)}else if(t.id==='indBase'){I.base=t.value;render(true)}else if(t.id==='indAno'){I.ano=+t.value;render(true)}else if(t.id==='indReg'){I.reg=t.value;render(true)}});
// no Gestor, os links "abrir fluxo/comparativo" do painel das bases trocam de aba em vez de sair da tela
document.addEventListener('click',ev=>{const g=ev.target.closest('[data-v3go]');if(!g||location.hash!=='#indicadores')return;const d=g.dataset.v3go;if(d==='fluxo-bi'||d==='gestao'){ev.stopImmediatePropagation();if(g.dataset.visao)S.v3.visao=g.dataset.visao;if(g.dataset.regime)S.v3.regime=g.dataset.regime;I.tab=d;render(true)}},true);

// ---------- registro no app
if(!ROTAS.some(x=>x[0]==='indicadores'))ROTAS.push(['indicadores','Indicadores']);
TITULOS.indicadores='Indicadores';VIEWS.indicadores=()=>vIndicadores();
// Fluxo de caixa e DRE nunca faltam: no Gevans Dados viram itens próprios do menu (no Gestor já existem as telas fluxo e dre)
if(!ROTAS.some(x=>x[0]==='fluxo-dados'))ROTAS.push(['fluxo-dados','Fluxo de caixa – análise']);
if(!ROTAS.some(x=>x[0]==='dre-dados'))ROTAS.push(['dre-dados','DRE']);
TITULOS['fluxo-dados']='Fluxo de caixa – análise';VIEWS['fluxo-dados']=()=>vIndicadores('fluxo-bi');
TITULOS['dre-dados']='DRE';VIEWS['dre-dados']=()=>vIndicadores('dre');
if(!ROTAS.some(x=>x[0]==='conexoes'))ROTAS.push(['conexoes','Conexões de dados']);
TITULOS.conexoes='Conexões de dados';VIEWS.conexoes=vConexoes;
})();
