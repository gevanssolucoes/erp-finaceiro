-- Senha do banco do cliente para o botão "Atualizar" das bases SQL (um clique, sem digitar de novo).
-- Fica cifrada (AES-GCM, chave só no servidor) e só a função dados-conector lê: o app nunca recebe a senha de volta.
create table if not exists public.dados_segredos (
  id            uuid primary key default gen_random_uuid(),
  empresa_id    uuid not null references public.empresas(id) on delete cascade,
  cifrado       text not null,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
alter table public.dados_segredos enable row level security;
-- sem políticas: nenhum usuário do app lê ou grava; só a função (service role)
revoke all on public.dados_segredos from anon, authenticated;
