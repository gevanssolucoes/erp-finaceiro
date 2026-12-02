// Administração de usuários em dois níveis (primeiro acesso por senha temporária de 48 horas):
//  * conta master: vê e administra todos os usuários de todas as empresas;
//  * administrador da empresa (papel "admin"): convida e gerencia só os usuários das empresas que administra,
//    organizados por departamento. Não enxerga nem altera a equipe master nem o acesso a outras empresas.
//  * grupos de empresas (migração 0018): o banco impede que uma pessoa fora da equipe master seja ligada a
//    empresas de dois grupos. Aqui, o administrador de um grupo nunca fica sabendo se um e-mail já é usado
//    em outro grupo (a mensagem é a mesma para qualquer recusa).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const PAPEIS = ["admin", "financeiro", "rh", "leitura"];
type AcessoEmp = { empresa_id: string; papel?: string; departamento_id?: string | null; predios?: string[] };
type Corpo = { acessos?: AcessoEmp[]; empresas?: string[]; predios?: string[]; papel?: string };

// aceita o formato novo (acessos por empresa) e o antigo (lista de empresas com um papel só)
function lerAcessos(b: Corpo): AcessoEmp[] {
  if (Array.isArray(b.acessos)) return b.acessos;
  return (b.empresas ?? []).map((e) => ({ empresa_id: e, papel: b.papel, predios: b.predios ?? [] }));
}

// Primeiro acesso por senha temporária: o sistema sorteia a senha, quem administra repassa (ex.: WhatsApp)
// junto com o link do app, e no primeiro login o app obriga a pessoa a criar a própria senha.
// A senha temporária vale 48 horas; depois disso o app não deixa entrar com ela.
const VALIDADE_H = 48;
function gerarSenha() {
  const grupos = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghjkmnpqrstuvwxyz", "23456789"];
  const todos = grupos.join("");
  const r = crypto.getRandomValues(new Uint32Array(12));
  const c = [...r].map((n, i) => (i < 3 ? grupos[i] : todos)[n % (i < 3 ? grupos[i] : todos).length]);
  // embaralha para os três primeiros (maiúscula, minúscula, número) não ficarem sempre no começo
  const m = crypto.getRandomValues(new Uint32Array(12));
  for (let i = c.length - 1; i > 0; i--) { const j = m[i] % (i + 1); [c[i], c[j]] = [c[j], c[i]]; }
  return `${c.slice(0, 4).join("")}-${c.slice(4, 8).join("")}-${c.slice(8).join("")}`;
}
function acessoTemporario() {
  const agora = new Date();
  const ate = new Date(agora.getTime() + VALIDADE_H * 3600_000);
  return { senha: gerarSenha(), meta: { senha_temp_id: crypto.randomUUID(), senha_temp_em: agora.toISOString(), senha_temp_ate: ate.toISOString() }, expira: ate.toISOString() };
}
const linkApp = (redirectTo?: string) => { try { const u = new URL(String(redirectTo)); u.hash = ""; u.search = ""; return u.toString(); } catch { return null; } };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const quem = createClient(url, anonKey, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: { user } } = await quem.auth.getUser();
    if (!user) return json({ erro: "Faça login novamente." }, 401);

    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    const { data: eu } = await admin.from("perfis").select("master, ativo").eq("usuario_id", user.id).single();
    if (!eu?.ativo) return json({ erro: "Seu acesso está desativado." }, 403);
    const master = !!eu.master;

    // empresas que esta pessoa administra
    let escopo: string[];
    if (master) {
      const { data } = await admin.from("empresas").select("id");
      escopo = (data ?? []).map((e) => e.id);
    } else {
      const { data } = await admin.from("usuarios_empresas").select("empresa_id").eq("usuario_id", user.id).eq("papel", "admin");
      escopo = (data ?? []).map((e) => e.empresa_id);
      if (!escopo.length) return json({ erro: "Somente a conta master ou o administrador da empresa gerencia usuários." }, 403);
    }
    const noEscopo = new Set(escopo);

    const [{ data: preds }, { data: deps }] = await Promise.all([
      admin.from("predios").select("id, empresa_id").in("empresa_id", escopo),
      admin.from("departamentos").select("id, empresa_id").in("empresa_id", escopo),
    ]);
    const predioEmp = new Map((preds ?? []).map((p) => [p.id, p.empresa_id]));
    const deptoEmp = new Map((deps ?? []).map((d) => [d.id, d.empresa_id]));

    const body = await req.json();

    // vínculos de uma pessoa com empresas do escopo
    const vinculos = async (usuarioId: string) => {
      const { data } = await admin.from("usuarios_empresas").select("empresa_id").eq("usuario_id", usuarioId);
      return (data ?? []).map((x) => x.empresa_id as string);
    };
    // o administrador da empresa só mexe em quem já está numa empresa dele e não é master
    const podeMexer = async (usuarioId: string) => {
      if (master) return true;
      const { data: p } = await admin.from("perfis").select("master").eq("usuario_id", usuarioId).maybeSingle();
      if (!p || p.master) return false;
      return (await vinculos(usuarioId)).some((e) => noEscopo.has(e));
    };

    // regrava os acessos só nas empresas do escopo; acessos a outras empresas ficam como estão
    const gravarAcessos = async (usuarioId: string, lista: AcessoEmp[]) => {
      const validos = lista.filter((a) => noEscopo.has(a.empresa_id));
      for (const a of validos) {
        if (a.papel && !PAPEIS.includes(a.papel)) throw new Error("Papel inválido.");
        if (a.departamento_id && deptoEmp.get(a.departamento_id) !== a.empresa_id) throw new Error("Departamento não pertence à empresa.");
        for (const p of a.predios ?? []) if (predioEmp.get(p) !== a.empresa_id) throw new Error("Unidade não pertence à empresa.");
      }
      const { error: e1 } = await admin.from("usuarios_empresas").delete().eq("usuario_id", usuarioId).in("empresa_id", escopo);
      if (e1) throw e1;
      const idsPred = [...predioEmp.keys()];
      if (idsPred.length) {
        const { error: e2 } = await admin.from("usuarios_predios").delete().eq("usuario_id", usuarioId).in("predio_id", idsPred);
        if (e2) throw e2;
      }
      if (validos.length) {
        const { error } = await admin.from("usuarios_empresas").insert(validos.map((a) => ({
          usuario_id: usuarioId, empresa_id: a.empresa_id, papel: a.papel ?? "leitura", departamento_id: a.departamento_id || null,
        })));
        if (error) throw error;
      }
      const up = validos.flatMap((a) => (a.predios ?? []).map((p) => ({ usuario_id: usuarioId, predio_id: p })));
      if (up.length) {
        const { error } = await admin.from("usuarios_predios").insert(up);
        if (error) throw error;
      }
    };

    switch (body.acao) {
      case "listar": {
        const [{ data: perfis }, { data: ue }, { data: up }, lista] = await Promise.all([
          admin.from("perfis").select("*").order("criado_em"),
          admin.from("usuarios_empresas").select("*"),
          admin.from("usuarios_predios").select("*"),
          admin.auth.admin.listUsers({ perPage: 1000 }),
        ]);
        const auth = new Map(lista.data.users.map((u) => [u.id, u]));
        // senha temporária vencida (48 h) e não trocada: troca por uma senha sorteada que ninguém conhece
        for (const u of lista.data.users) {
          const am = u.app_metadata ?? {};
          if (am.senha_temp_id && u.user_metadata?.senha_temp_ok !== am.senha_temp_id && am.senha_temp_ate && Date.parse(am.senha_temp_ate) < Date.now() && !am.senha_temp_vencida)
            await admin.auth.admin.updateUserById(u.id, { password: crypto.randomUUID() + "Aa1", app_metadata: { ...am, senha_temp_vencida: true } });
        }
        const usuarios = (perfis ?? [])
          .map((p) => {
            const meus = (ue ?? []).filter((x) => x.usuario_id === p.usuario_id && noEscopo.has(x.empresa_id));
            const u = auth.get(p.usuario_id);
            const acessos = meus.map((x) => ({
              empresa_id: x.empresa_id,
              papel: x.papel,
              departamento_id: x.departamento_id ?? null,
              predios: (up ?? []).filter((y) => y.usuario_id === p.usuario_id && predioEmp.get(y.predio_id) === x.empresa_id).map((y) => y.predio_id),
            }));
            // fora do escopo: só a conta master vê a quantidade (o administrador do cliente não sabe de outros grupos)
            const todas = master ? (ue ?? []).filter((x) => x.usuario_id === p.usuario_id).length : 0;
            return {
              ...p,
              ultimo_acesso: u?.last_sign_in_at ?? null,
              convite_aceito: !!u?.email_confirmed_at || !!u?.last_sign_in_at,
              senha_temporaria: !!u?.app_metadata?.senha_temp_id && u?.user_metadata?.senha_temp_ok !== u?.app_metadata?.senha_temp_id
                ? { ate: u?.app_metadata?.senha_temp_ate ?? null } : null,
              acessos,
              outras_empresas: master ? todas - meus.length : 0, // acessos fora do seu escopo (só a quantidade, só para o master)
              // formato antigo, mantido para compatibilidade
              empresas: acessos.map((a) => a.empresa_id),
              papel: acessos[0]?.papel ?? "leitura",
              predios: acessos.flatMap((a) => a.predios),
            };
          })
          .filter((u) => master || (!u.master && u.acessos.length));
        return json({ usuarios, master, escopo });
      }
      case "convidar": {
        const email = String(body.email ?? "").trim().toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ erro: "E-mail inválido." }, 400);
        const acessos = lerAcessos(body).filter((a) => noEscopo.has(a.empresa_id));
        if (!acessos.length) return json({ erro: "Escolha pelo menos uma empresa que você administra." }, 400);

        // já tem cadastro (ex.: usa o app em outra empresa): só acrescenta o acesso
        const { data: existente } = await admin.from("perfis").select("usuario_id, master").eq("email", email).maybeSingle();
        if (existente) {
          const recusa = "Não foi possível convidar este e-mail. Use outro e-mail ou fale com o suporte.";
          if (existente.master) return json({ erro: master ? "Este e-mail é da equipe master." : recusa }, 400);
          const atuais = await vinculos(existente.usuario_id);
          const outros = atuais.filter((e) => !noEscopo.has(e));
          if (atuais.some((e) => noEscopo.has(e))) return json({ erro: "Esta pessoa já tem acesso. Use Editar." }, 400);
          try {
            await gravarAcessos(existente.usuario_id, acessos);
          } catch (e) {
            const msg = (e as { message?: string })?.message ?? String(e);
            return json({ erro: master ? msg : recusa }, 400);
          }
          return json({ ok: true, usuario_id: existente.usuario_id, existente: true, outras_empresas: master ? outros.length : 0 });
        }

        // libera o e-mail no gatilho "somente por convite" antes de criar o usuário
        const { error: eConv } = await admin.from("convites_pendentes").upsert({ email });
        if (eConv) return json({ erro: eConv.message }, 500);
        const t = acessoTemporario();
        const novo = await admin.auth.admin.createUser({
          email, password: t.senha, email_confirm: true, user_metadata: { nome: body.nome }, app_metadata: t.meta,
        });
        if (novo.error && /already|registered|exists/i.test(novo.error.message)) return json({ erro: "Este e-mail já tem cadastro." }, 400);
        if (novo.error) return json({ erro: novo.error.message }, 400);
        const uid = novo.data.user!.id;
        if (body.nome) await admin.from("perfis").update({ nome: body.nome }).eq("usuario_id", uid);
        await gravarAcessos(uid, acessos);
        return json({ ok: true, usuario_id: uid, email, senha: t.senha, expira: t.expira, link: linkApp(body.redirectTo) });
      }
      case "atualizar": {
        const id = String(body.usuario_id);
        if (!(await podeMexer(id))) return json({ erro: "Você não administra este usuário." }, 403);
        if (id === user.id && body.ativo === false) return json({ erro: "Você não pode desativar a própria conta." }, 400);
        if (body.ativo === false && !master) {
          const fora = (await vinculos(id)).filter((e) => !noEscopo.has(e));
          if (fora.length) return json({ erro: "Esta pessoa também usa o app em outra empresa. Para tirar o acesso só da sua, desmarque a empresa." }, 400);
        }
        const mud: Record<string, unknown> = {};
        if (body.nome) mud.nome = body.nome;
        if (typeof body.ativo === "boolean") mud.ativo = body.ativo;
        if (Object.keys(mud).length) await admin.from("perfis").update(mud).eq("usuario_id", id);
        if (typeof body.ativo === "boolean") await admin.auth.admin.updateUserById(id, { ban_duration: body.ativo === false ? "876000h" : "none" });
        // ninguém altera o próprio acesso (evita o administrador tirar o próprio papel sem querer)
        if (id !== user.id) await gravarAcessos(id, lerAcessos(body));
        return json({ ok: true });
      }
      case "link": {
        // Novo acesso temporário (ex.: a pessoa não conseguiu entrar): troca a senha por uma temporária de 48 horas
        const email = String(body.email ?? "").trim().toLowerCase();
        const { data: p } = await admin.from("perfis").select("usuario_id, master").eq("email", email).maybeSingle();
        if (!p || !(await podeMexer(p.usuario_id))) return json({ erro: "Você não administra este usuário." }, 403);
        const { data: atual } = await admin.auth.admin.getUserById(p.usuario_id);
        const t = acessoTemporario();
        const { error } = await admin.auth.admin.updateUserById(p.usuario_id, {
          password: t.senha, email_confirm: true, app_metadata: { ...(atual?.user?.app_metadata ?? {}), ...t.meta, senha_temp_vencida: false },
        });
        if (error) return json({ erro: error.message }, 400);
        return json({ ok: true, email, senha: t.senha, expira: t.expira, link: linkApp(body.redirectTo) });
      }
      case "reenviar": {
        const email = String(body.email ?? "").trim().toLowerCase();
        const { data: p } = await admin.from("perfis").select("usuario_id").eq("email", email).maybeSingle();
        if (!p || !(await podeMexer(p.usuario_id))) return json({ erro: "Você não administra este usuário." }, 403);
        const { error } = await admin.auth.resetPasswordForEmail(email, { redirectTo: body.redirectTo });
        if (error) return json({ erro: error.message }, 400);
        return json({ ok: true });
      }
      default:
        return json({ erro: "Ação desconhecida." }, 400);
    }
  } catch (e) {
    return json({ erro: e instanceof Error ? e.message : String(e) }, 500);
  }
});
