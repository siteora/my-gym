-- 20_migration_tracking.sql — record which migrations are applied, and make future ones traceable.
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, name text not null, checksum text, applied_at timestamptz not null default now(), note text);
alter table supabase_migrations.schema_migrations enable row level security;
revoke all on supabase_migrations.schema_migrations from anon, authenticated;
insert into supabase_migrations.schema_migrations (version,name,checksum,note) values
('01','core','04d6aa8260c9417b16ecc94a4aac87291cd33b9384076ba37ec31e614ed81533','baseline: applied to production before tracking existed, recorded 2026-12-29'),
('02','fitness','7b7055b14716c19465407ae853c1c4dcc5156d2cd4abea313cc51faeaeb0f603','baseline: applied to production before tracking existed, recorded 2026-12-29'),
('03','engagement','60ddf9c13692f9c5eb137c2dbdbf5483187e5110c8ddddded4c888a03a12b1a3','baseline: applied to production before tracking existed, recorded 2026-12-29'),
('04','admin_ops','be628014e3bb22dced50dff73b6e3f050daf788fe966368b0b50f87056ff0412','baseline: applied to production before tracking existed, recorded 2026-12-29'),
('05','rls','05073a9484967d7178906cfe243b559c508fbb4a3dc30b8b35e0d3caeba05475','baseline: applied to production before tracking existed, recorded 2026-12-29'),
('06','seed','2a867b25e4aff6e7a533e3316f443e34375a94467a3ac0ff3aa541992aab84f4','baseline: applied to production before tracking existed, recorded 2026-12-29'),
('07','functions','7a6aa9f660b0e043bd57aeed92babd7abef6abe5b199886a5697cd180d174258','baseline: applied to production before tracking existed, recorded 2026-12-29'),
('08','storage','92c7e20262370a91222bdebcf81d44142460a49ab1ddc9a24bb6e67e98b04065','baseline: applied to production before tracking existed, recorded 2026-12-29'),
('09','assurance','6c78995b2ba70800a39a6b82c66b10f443a1a60376ba42647d51cf6a86bcf49a','baseline: applied to production before tracking existed, recorded 2026-12-29'),
('10','admin_aal2','36a21fa59a184c340ff4b14bb6ad76fadb12b2f13387b12b6878ed9a205cd83b','baseline: applied to production before tracking existed, recorded 2026-12-29'),
('11','bootstrap','a64ea2451c00b0a6a7b368b047e9af73924b27d46613e0fe7a8f2a7cb762d0cf','baseline: applied to production before tracking existed, recorded 2026-12-29'),
('12','set_mfa_method','e6687c952ac42631d8d81c9b3d84998a2a088b1e2475ff65de7fffb9a2ece4d5','baseline: applied to production before tracking existed, recorded 2026-12-29'),
('13','points_streak','e912897fb409dd08b6ab48e2547e7dc1ad2d968c6f6030b7ac979aa3227d3a06','baseline: applied to production before tracking existed, recorded 2026-12-29'),
('14','repdb','264f1d3af5b4cedadf6d6ddd6c57667c153a9a2b75d0d59e45f80bf35b5482db','baseline: applied to production before tracking existed, recorded 2026-12-29'),
('15','splits','4f1309f10a9f3f81085b14e9c4f77deb4615648d715b48ce9c9b4e53eeddd741','baseline: applied to production before tracking existed, recorded 2026-12-29'),
('16','admin_password','854d99d9282cca4d910fb01a29988f31ba7cc3adc75768a4f1796aa7d6de1a22','baseline: applied to production before tracking existed, recorded 2026-12-29'),
('17','gender_audience','01d61758a8d540db2955d923ac12bc1e5485c324367f046f36423ec3fb60b112','baseline: applied to production before tracking existed, recorded 2026-12-29'),
('18','audit_pro','7d665ae2f0b40213a57096f46d6e12df643009c7dc202c6da725fd6e59995e46','baseline: applied to production before tracking existed, recorded 2026-12-29'),
('19','meal_items_fix','9728ae499c5c269d88365b74f061f778dacd648071c90822083e8aceeab1ef53','baseline: applied to production before tracking existed, recorded 2026-12-29')
on conflict (version) do nothing;
