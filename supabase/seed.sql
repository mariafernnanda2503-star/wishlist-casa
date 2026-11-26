-- Roda só no banco local, a cada `pnpm db:reset`. O Supabase CLI nunca envia
-- este arquivo para o projeto remoto — `db:push` só aplica supabase/migrations/.

-- ─── Usuário de desenvolvimento ───────────────────────────────────────────────
-- email: dev@casa.local
-- senha: wishlist
--
-- O cadastro pela tela é bloqueado, então sem isto todo `db:reset` exigiria
-- criar a conta à mão no Studio antes de conseguir abrir o app.
--
-- As colunas de token abaixo precisam ir como '' em vez de NULL: o GoTrue as lê
-- como string não-nula e o login falha com "Database error querying schema".
--
-- Fica no topo do arquivo porque o vínculo com o workspace, logo abaixo,
-- referencia este usuário.

delete from auth.identities
where provider = 'email'
  and provider_id = 'dev@casa.local'
  and user_id <> '40000000-0000-4000-8000-000000000001';

delete from auth.users
where email = 'dev@casa.local'
  and id <> '40000000-0000-4000-8000-000000000001';

insert into auth.users (
  id,
  instance_id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  confirmation_token,
  recovery_token,
  email_change_token_new,
  email_change,
  email_change_token_current,
  email_change_confirm_status,
  reauthentication_token,
  raw_app_meta_data,
  raw_user_meta_data,
  is_sso_user,
  is_anonymous,
  created_at,
  updated_at
)
values (
  '40000000-0000-4000-8000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated',
  'authenticated',
  'dev@casa.local',
  extensions.crypt('wishlist', extensions.gen_salt('bf')),
  now(),
  '',
  '',
  '',
  '',
  '',
  0,
  '',
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{}'::jsonb,
  false,
  false,
  now(),
  now()
)
on conflict (id) do update set
  aud = excluded.aud,
  role = excluded.role,
  email = excluded.email,
  encrypted_password = excluded.encrypted_password,
  email_confirmed_at = coalesce(auth.users.email_confirmed_at, excluded.email_confirmed_at),
  confirmation_token = excluded.confirmation_token,
  recovery_token = excluded.recovery_token,
  email_change_token_new = excluded.email_change_token_new,
  email_change = excluded.email_change,
  email_change_token_current = excluded.email_change_token_current,
  email_change_confirm_status = excluded.email_change_confirm_status,
  reauthentication_token = excluded.reauthentication_token,
  raw_app_meta_data = excluded.raw_app_meta_data,
  raw_user_meta_data = excluded.raw_user_meta_data,
  is_sso_user = excluded.is_sso_user,
  is_anonymous = excluded.is_anonymous,
  updated_at = excluded.updated_at;

insert into auth.identities (
  id,
  user_id,
  provider_id,
  identity_data,
  provider,
  last_sign_in_at,
  created_at,
  updated_at
)
values (
  '41000000-0000-4000-8000-000000000001',
  '40000000-0000-4000-8000-000000000001',
  'dev@casa.local',
  jsonb_build_object(
    'sub', '40000000-0000-4000-8000-000000000001',
    'email', 'dev@casa.local',
    'email_verified', true,
    'phone_verified', false
  ),
  'email',
  now(),
  now(),
  now()
)
on conflict (provider_id, provider) do update set
  user_id = excluded.user_id,
  identity_data = excluded.identity_data,
  updated_at = excluded.updated_at;

-- ─── Vínculo com o workspace ──────────────────────────────────────────────────
-- A migration de workspaces (20260815000008) já cria um workspace "Casa" com
-- uma lista "Lista de desejos" toda vez que as migrations rodam do zero — mas
-- sem nenhum membro, porque na hora em que ela roda ainda não existe usuário
-- nenhum. Sem este insert, dev@casa.local logaria numa conta sem workspace
-- algum e a tela cairia no aviso de "você não participa de nenhuma lista".

insert into workspace_members (workspace_id, user_id, role)
select id, '40000000-0000-4000-8000-000000000001', 'owner'
from workspaces
where name = 'Casa'
on conflict (workspace_id, user_id) do nothing;

-- ─── Listas fixas ─────────────────────────────────────────────────────────────
-- Grupo e tipo vivem no workspace, não globalmente (ver rename_taxonomies e
-- workspaces_and_lists) — por isso cada linha carrega o id do workspace "Casa"
-- e o conflito é por (workspace_id, name), não só por name.

insert into item_groups (name, sort_order, workspace_id)
select v.name, v.sort_order, w.id
from (values
  ('Cozinha', 1),
  ('Banheiro', 2),
  ('Quarto', 3),
  ('Pet', 4),
  ('Casa (geral)', 5)
) as v(name, sort_order)
cross join (select id from workspaces where name = 'Casa' limit 1) as w(id)
on conflict (workspace_id, name) do nothing;

insert into item_types (name, sort_order, workspace_id)
select v.name, v.sort_order, w.id
from (values
  ('Utensílio', 1),
  ('Eletrodoméstico', 2),
  ('Organização', 3),
  ('Têxtil', 4),
  ('Decoração/Reforma', 5),
  ('Higiene & Saúde', 6),
  ('Acessório Pet', 7)
) as v(name, sort_order)
cross join (select id from workspaces where name = 'Casa' limit 1) as w(id)
on conflict (workspace_id, name) do nothing;

-- ─── Itens de exemplo ─────────────────────────────────────────────────────────
-- Cobrem todos os grupos, tipos e prioridades, mais os casos de borda que a
-- tela precisa saber desenhar: sem preço, quantidade acima de 1, com e sem nota
-- ou link, e itens já comprados (que caem na segunda seção).
--
-- Status usa o vocabulário atual ('wanted'/'purchased' — 'pending' não existe
-- mais desde item_lifecycle_and_authorship).
--
-- `items` não tem chave natural para `on conflict`, então o seed só popula
-- quando a tabela está vazia — reset recria, banco em uso fica intacto.

insert into items (
  name, price, quantity, priority, link, note, status, purchased_at, list_id, group_id, type_id
)
select
  d.name,
  d.price,
  d.quantity,
  d.priority,
  d.link,
  d.note,
  d.status,
  case when d.status = 'purchased' then now() - (d.dias_atras || ' days')::interval end,
  (select l.id from lists l join workspaces w on w.id = l.workspace_id where w.name = 'Casa' limit 1),
  (select ig.id from item_groups ig join workspaces w on w.id = ig.workspace_id where w.name = 'Casa' and ig.name = d.grupo),
  (select it.id from item_types it join workspaces w on w.id = it.workspace_id where w.name = 'Casa' and it.name = d.tipo)
from (values
  -- nome, preço, qtd, prioridade, link, nota, status, dias atrás, grupo, tipo
  ('Air fryer 5L',                499.90::numeric(10,2), 1, 'alta',  'https://www.amazon.com.br/s?k=air+fryer+5l',        'esperar Black Friday',        'wanted',    0, 'Cozinha',      'Eletrodoméstico'),
  ('Aspirador de pó vertical',    899.00,                1, 'alta',  'https://www.amazon.com.br/s?k=aspirador+vertical',  null,                          'wanted',    0, 'Casa (geral)', 'Eletrodoméstico'),
  ('Jogo de panelas antiaderente',389.00,                1, 'alta',  null,                                                'o de 5 peças já serve',       'wanted',    0, 'Cozinha',      'Utensílio'),
  ('Cortina blackout',            149.90,                2, 'media', null,                                                'medir a janela antes',        'wanted',    0, 'Quarto',       'Têxtil'),
  ('Kit toalhas de banho',        119.90,                4, 'media', null,                                                null,                          'wanted',    0, 'Banheiro',     'Têxtil'),
  ('Kit primeiros socorros',       64.90,                1, 'media', null,                                                null,                          'wanted',    0, 'Casa (geral)', 'Higiene & Saúde'),
  ('Comedouro elevado',           null,                  1, 'media', null,                                                'ver o tamanho certo pra ela', 'wanted',    0, 'Pet',          'Acessório Pet'),
  ('Luminária de cabeceira',       89.90,                2, 'baixa', null,                                                null,                          'wanted',    0, 'Quarto',       'Decoração/Reforma'),
  ('Cesto de roupa suja',          79.90,                1, 'baixa', null,                                                null,                          'wanted',    0, 'Banheiro',     'Organização'),
  ('Organizador de temperos',     null,                  1, 'baixa', null,                                                null,                          'wanted',    0, 'Cozinha',      'Organização'),
  ('Micro-ondas 20L',             549.00,                1, 'alta',  null,                                                null,                          'purchased', 12, 'Cozinha',     'Eletrodoméstico'),
  ('Caminha para cachorro',       129.90,                1, 'media', 'https://www.amazon.com.br/s?k=cama+para+cachorro',  null,                          'purchased',  5, 'Pet',         'Acessório Pet'),
  ('Tapete antiderrapante',        39.90,                2, 'media', null,                                                null,                          'purchased',  5, 'Banheiro',    'Têxtil')
) as d(name, price, quantity, priority, link, note, status, dias_atras, grupo, tipo)
where not exists (select 1 from items);
