// Teste do Fluxo de caixa – análise do grupo: competência do mês filtrado e filtros estilo Power BI
// Uso: FIX=<fixture.json com {resumo:{forecast,competencia}}> node tests/teste_filtros.js <pasta-das-capturas>
const fs=require('fs');const path=require('path');
const src=fs.readFileSync(path.join(__dirname,'teste_app.js'),'utf8');
const base=src.slice(0,src.indexOf('\n(async()=>{'));
const XLSX_NODE=require(path.join(__dirname,'../docs/vendor/xlsx.full.min.js'));
const FX=JSON.parse(fs.readFileSync(process.env.FIX,'utf8'));
eval(base+`
;(async()=>{
  perfis[0].master=false;
  Object.assign(DB,{dados_bases:[],dados_linhas:[],acessos_dados:[],dados_paineis:[],dados_depara:[],premissas_recebimento:[],atividades:[],atividades_registros:[]});
  empresas.forEach(e=>e.produto='dados');const e0=empresas[0].id;
  const H={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
  const resp=FX.soOut?[{periodo:'2026-10',fc:FX.resumo.forecast,cp:null,gr:true}]:[{periodo:'2026-11',fc:FX.resumo.forecast,cp:FX.resumo.competencia,gr:true},{periodo:'2026-10',fc:FX.resumo.forecast,cp:null,gr:true}];
  const b=await chromium.launch();const errs=[];
  for(const [vp,nome] of [[{width:1440,height:900},'desk'],[{width:390,height:844},'cel']]){
    const ctx=await b.newContext({viewport:vp,deviceScaleFactor:nome==='cel'?2:1.5,acceptDownloads:true});const pg=await ctx.newPage();
    pg.on('pageerror',e=>errs.push(nome+': '+e.message));pg.on('console',m=>{if(m.type()==='error'&&!/fonts.googleapis|ERR_/.test(m.text()))errs.push(nome+' console: '+m.text())});
    await pg.route('https://vovomhtwqfnlidqlmycu.supabase.co/**',rotear);await pg.route('https://fonts.googleapis.com/**',r=>r.abort());
    await pg.route('**/rest/v1/rpc/meu_acesso_suspenso',r=>r.fulfill({status:200,contentType:'application/json',headers:H,body:'null'}));
    await pg.route('**/rest/v1/dados_paineis?*',r=>{const u=new URL(r.request().url());if((u.searchParams.get('select')||'').includes('fc:')&&u.searchParams.get('empresa_id')==='eq.'+e0)return r.fulfill({status:200,contentType:'application/json',headers:H,body:JSON.stringify(resp)});if(u.searchParams.get('parte')==='eq.movimentos'&&FX.movimentos)return r.fulfill({status:200,contentType:'application/json',headers:H,body:JSON.stringify([{periodo:'2026-10',conteudo:FX.movimentos}])});return r.fallback()});
    await pg.goto('http://localhost:8765/?p=dados');await pg.waitForTimeout(500);
    await pg.fill('#aEmail','evaldoalves561@gmail.com');await pg.fill('#aSenha','x12345678');await pg.click('form[data-form=login] button');await pg.waitForTimeout(2000);
    const en=await pg.$('[data-entra="*"]');if(en){await en.click();await pg.waitForTimeout(800)}
    await pg.evaluate(()=>location.hash='fluxo-dados');await pg.waitForTimeout(1200);
    if(await pg.$('#indEmp')){await pg.selectOption('#indEmp',e0);await pg.waitForTimeout(1500)}
    const mes=async (...ms)=>{await pg.click('.mes-dd>summary');await pg.waitForTimeout(150);await pg.click('[data-mes-limpar]');await pg.waitForTimeout(900);if(!ms.length)return;await pg.click('.mes-dd>summary');await pg.waitForTimeout(150);for(const m of ms)await pg.check('[data-mes="'+m+'"]');await pg.click('[data-mes-ok]');await pg.waitForTimeout(1500)};
    const shot=async n=>{await pg.waitForTimeout(500);const ov=await pg.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(ov>0)errs.push(nome+' '+n+': rolagem lateral '+ov+'px');await pg.screenshot({path:OUT+'/'+nome+'-'+n+'.png',fullPage:n!=='popup'})};
    const sl=await pg.$$eval('.fl-b',x=>x.map(b=>b.dataset.fl));if(sl.join()!=='regional,unidade,cidade,obra,produto,servico,insumo,item')errs.push('filtros: '+sl);
    await shot('1-inicio');
    if(FX.soOut){const dis=await pg.$$eval('.fl-b:disabled',x=>x.map(b=>b.dataset.fl));if(dis.join()!=='item')errs.push('desabilitados em out: '+dis);
      const tot0=await pg.textContent('.v3-cards');
      await pg.click('[data-fl=obra]');await pg.waitForTimeout(300);await pg.click('.fl-list .fl-o:nth-child(3) input');await pg.click('[data-fl-ok]');await pg.waitForTimeout(1500);await shot('o1-obra');
      if((await pg.textContent('.v3-cards'))===tot0)errs.push('filtro de obra não mudou os cards');
      await pg.click('[data-fl-limpar]');await pg.waitForTimeout(1200);if((await pg.textContent('.v3-cards'))!==tot0)errs.push('limpar não voltou ao total do FLUXO');
      await pg.click('[data-fl=servico]');await pg.waitForTimeout(300);await pg.fill('.fl-q','folha');await pg.click('.fl-all input');await pg.click('[data-fl-ok]');await pg.waitForTimeout(1200);
      await pg.click('[data-v3set=regime][data-val=competencia]');await pg.waitForTimeout(800);await mes(9);await pg.waitForTimeout(1500);await shot('o2-servico-out');
      await ctx.close();continue}
    // competência de nov/26
    await pg.click('[data-v3set=regime][data-val=competencia]');await pg.waitForTimeout(800);await mes(10);await pg.waitForTimeout(1500);
    const t1=await pg.textContent('#view');if(!/Pago e recebido em nov\\/26/.test(t1))errs.push('competência nov sem título');
    const nb=await pg.$$eval('.v3-chart rect',x=>x.length);if(nb<4)errs.push('gráfico da competência vazio ('+nb+')');
    await shot('2-competencia-nov');
    {const c0=await pg.textContent('.v3-cards');await pg.click('[data-v3set=intra][data-val=sem]');await pg.waitForTimeout(1500);const c1=await pg.textContent('.v3-cards');
     if(c0===c1)errs.push('sem intragrupo não mudou os cards');if(!/Sem movimentos entre empresas/.test(await pg.textContent('.v3-imp')))errs.push('texto sem intragrupo');await shot('2b-sem-intragrupo');
     await pg.click('[data-v3set=intra][data-val=com]');await pg.waitForTimeout(1200)}
    // filtro Regional com pesquisa e dois selecionados
    await pg.click('[data-fl=regional]');await pg.waitForTimeout(300);await pg.fill('.fl-q','norte');await pg.waitForTimeout(200);
    const nr=await pg.$$eval('.fl-list .fl-o',x=>x.length);if(nr<1)errs.push('pesquisa no filtro não achou');
    await pg.click('.fl-all input');await pg.waitForTimeout(200);await shot('popup');await pg.click('[data-fl-ok]');await pg.waitForTimeout(1500);
    const lb=await pg.textContent('[data-fl=regional]');if(/Todos/.test(lb))errs.push('regional não aplicou: '+lb);
    // obra (só da planilha), cruzado com a regional
    await pg.click('[data-fl=obra]');await pg.waitForTimeout(300);const ob=await pg.$$eval('.fl-list .fl-o span',x=>x.slice(0,3).map(s=>s.textContent));
    await pg.click('.fl-list .fl-o:nth-child(2) input');await pg.click('.fl-list .fl-o:nth-child(3) input');await pg.click('[data-fl-ok]');await pg.waitForTimeout(1500);
    const imp=await pg.textContent('.v3-imp');if(!/Filtros: Regional/.test(imp)||!/Obra/.test(imp))errs.push('texto dos filtros: '+imp);
    await shot('3-filtros-regional-obra');
    if(nome==='desk'){const [dl]=await Promise.all([pg.waitForEvent('download',{timeout:8000}).catch(()=>null),pg.click('[data-v3=excel-bi]')]);
      if(!dl)errs.push('Excel não baixou');else{const f=OUT+'/'+dl.suggestedFilename();await dl.saveAs(f);const wb=XLSX_NODE.read(fs.readFileSync(f));const capa=XLSX_NODE.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1});if(!capa.some(r=>r[0]==='Filtros'))errs.push('Excel sem os filtros na capa')}}
    // serviço com item
    await pg.click('[data-fl-limpar]');await pg.waitForTimeout(1500);
    await pg.click('[data-fl=servico]');await pg.waitForTimeout(300);await pg.fill('.fl-q','folha');await pg.waitForTimeout(200);await pg.click('.fl-all input');await pg.click('[data-fl-ok]');await pg.waitForTimeout(1500);await shot('4-servico-folha');
    await pg.click('[data-fl-limpar]');await pg.waitForTimeout(1500);
    // varredura das visões: Visão × Regime × Análise, com e sem mês (não pode dar erro e AV tem de aparecer)
    if(nome==='desk'){for(const ms of [[],[10],[9,10]]){await mes(...ms);
      for(const rg of ['competencia','caixa'])for(const vi of ['orcado','forecast','realizado','comparativo'])for(const an of ['','av','ah']){
        await pg.click('[data-v3set=regime][data-val='+rg+']');await pg.waitForTimeout(250);await pg.click('[data-v3set=visao][data-val='+vi+']');await pg.waitForTimeout(250);
        const b_=await pg.$('[data-v3set=ana][data-val="'+an+'"]');if(b_){await b_.click();await pg.waitForTimeout(350)}
        const nmx=await pg.$$eval('.v3-mx td',x=>x.length);if(!nmx)errs.push('matriz vazia '+[ms,rg,vi,an]);
        if(an==='av'&&b_&&vi!=='comparativo'&&(vi!=='orcado'||!ms.length)){const pcs=await pg.$$eval('.v3-mx .dv',x=>x.filter(e=>/%/.test(e.textContent)).length);if(!pcs&&vi!=='orcado')errs.push('AV sem % '+[ms,rg,vi])}}
      await pg.click('[data-v3set=visao][data-val=forecast]');await pg.click('[data-v3set=ana][data-val=""]');await pg.waitForTimeout(400)}
      // dois meses: out e nov juntos
      await pg.click('[data-v3set=regime][data-val=competencia]');await mes(9,10);const tv=await pg.textContent('#view');if(!/Pago e recebido em out\\/26 e nov\\/26/.test(tv))errs.push('dois meses sem título');
      if(!/out\\/26, nov\\/26/.test(await pg.textContent('.mes-dd>summary')))errs.push('rótulo do mês');await pg.click('[data-v3set=ana][data-val=av]');await pg.waitForTimeout(800);await shot('7-out-nov-av');
      await pg.click('[data-v3set=regime][data-val=caixa]');await pg.waitForTimeout(900);if(await pg.$$eval('.v3-mx thead th',x=>x.length)!==4)errs.push('caixa 2 meses: colunas');await shot('8-out-nov-caixa-av');
      await pg.click('[data-v3set=ana][data-val=""]');await pg.click('[data-v3set=regime][data-val=competencia]');await pg.waitForTimeout(900)}
    // outubro (só FLUXO) e dezembro (sem realizado)
    await mes(9);await pg.waitForTimeout(1500);if(!/veio do FLUXO/.test(await pg.textContent('#view')))errs.push('out sem aviso do FLUXO');await shot('5-competencia-out');
    await mes(11);await pg.waitForTimeout(1500);if(!/ainda não tem realizado/.test(await pg.textContent('#view')))errs.push('dez sem aviso');await shot('6-competencia-dez');
    await ctx.close()}
  await b.close();srv.close();console.log('ERROS',errs.length?errs.join(' || '):'nenhum')})();
`);
