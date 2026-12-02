-- Botão "Atualizar" das bases vindas de banco SQL: guarda a consulta e o endereço do banco (nunca a senha),
-- para buscar de novo só quando alguém clicar.
alter table public.dados_bases add column if not exists config jsonb;
comment on column public.dados_bases.config is 'Origem SQL: {tipo,host,porta,banco,usuario,sql,mapa}. Sem senha.';
