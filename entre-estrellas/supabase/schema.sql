-- Entre Estrellas · instalación inicial. Ejecutar una sola vez en SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.event_state (
  id integer primary key default 1 check(id = 1),
  stage text not null default 'simulation' check(stage in ('simulation','round1','round2','finished')),
  registration_open boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into public.event_state(id,stage,registration_open) values(1,'simulation',true) on conflict(id) do nothing;

create table if not exists public.players (
  id bigint generated always as identity primary key,
  full_name text not null check(length(trim(full_name))>=3),
  phone text not null unique check(phone ~ '^\+549[0-9]{10}$'),
  created_at timestamptz not null default now()
);
create table if not exists public.prize_units (
  id bigint generated always as identity primary key,
  code text unique,
  name text not null,
  provider text not null default '',
  image_url text,
  status text not null default 'available' check(status in ('available','assigned')),
  created_at timestamptz not null default now()
);
create table if not exists public.awards (
  id bigint generated always as identity primary key,
  player_id bigint not null references public.players(id),
  round_num integer not null check(round_num in (1,2)),
  prize_id bigint unique references public.prize_units(id),
  is_blank boolean not null default false,
  created_at timestamptz not null default now(),
  unique(player_id,round_num),
  check((is_blank and prize_id is null and round_num=2) or (not is_blank and prize_id is not null))
);
create table if not exists public.wheel_slots (
  id bigint generated always as identity primary key,
  prize_id bigint unique references public.prize_units(id),
  is_blank boolean not null default false,
  consumed_by bigint unique references public.awards(id),
  created_at timestamptz not null default now(),
  check(is_blank or prize_id is not null),
  check(not is_blank or prize_id is null)
);
create table if not exists public.simulation_plays (
  id bigint generated always as identity primary key,
  player_id bigint not null references public.players(id),
  label text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.admin_config (
  id integer primary key default 1 check(id=1),
  pin_hash text not null
);
-- IMPORTANT: CAMBIAR PIN antes de ejecutar. Evitar PIN compartido o corto.
insert into public.admin_config(id,pin_hash)
values (1,crypt('CAMBIAR_PIN_ADMIN',gen_salt('bf')))
on conflict (id) do nothing;

-- Nunca exponer tablas internas con acceso directo desde cliente web.
alter table public.event_state enable row level security;
alter table public.players enable row level security;
alter table public.prize_units enable row level security;
alter table public.awards enable row level security;
alter table public.wheel_slots enable row level security;
alter table public.simulation_plays enable row level security;
alter table public.admin_config enable row level security;
revoke all on public.players,public.awards,public.wheel_slots,public.simulation_plays,public.admin_config from anon,authenticated;
revoke all on public.event_state,public.prize_units from anon,authenticated;
grant select on public.event_state to anon,authenticated;
grant select on public.prize_units to anon,authenticated;
create policy "public sees event phase" on public.event_state for select to anon,authenticated using (true);
create policy "public sees prize catalog" on public.prize_units for select to anon,authenticated using (true);

create or replace function public.admin_verify(p_pin text) returns boolean
language sql security definer set search_path = '' as $$
  select exists(select 1 from public.admin_config where id=1 and pin_hash=crypt(p_pin,pin_hash));
$$;

create or replace function public.register_player(p_name text,p_phone text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare existing public.players%rowtype; active public.event_state%rowtype;
begin
  select * into active from public.event_state where id=1;
  if p_phone !~ '^\+549[0-9]{10}$' then raise exception 'Número de celular inválido'; end if;
  if length(trim(p_name))<3 then raise exception 'Ingresá tu nombre y apellido'; end if;
  select * into existing from public.players where phone=p_phone;
  if found then return jsonb_build_object('name',existing.full_name,'phone',existing.phone); end if;
  if not active.registration_open then raise exception 'El registro está cerrado'; end if;
  insert into public.players(full_name,phone) values(trim(p_name),p_phone)
    on conflict(phone) do nothing;
  select * into existing from public.players where phone=p_phone;
  return jsonb_build_object('name',existing.full_name,'phone',existing.phone);
end $$;

-- Esta vista se ofrece solo por una función de recuperación: no dar SELECT público a la vista.
create or replace view public.my_awards with (security_invoker=true) as
select p.phone, a.round_num, a.is_blank as blank, u.name, u.provider, u.code, u.image_url
from public.awards a join public.players p on p.id=a.player_id
left join public.prize_units u on u.id=a.prize_id;

-- Función de consulta por teléfono; esta versión es adecuada para evento interno de confianza.
create or replace function public.get_my_awards(p_phone text) returns table
(phone text,round_num integer,blank boolean,name text,provider text,code text,image_url text)
language sql security definer set search_path='' as $$
select p.phone,a.round_num,a.is_blank,u.name,u.provider,u.code,u.image_url
from public.awards a join public.players p on p.id=a.player_id left join public.prize_units u on a.prize_id=u.id
where p.phone=p_phone order by a.round_num;
$$;

-- Reserva serializada de asignaciones, con integridad adicional por restricciones UNIQUE.
create or replace function public.play_round(p_phone text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare st public.event_state%rowtype; p public.players%rowtype; found_award public.awards%rowtype;
        prize public.prize_units%rowtype; chosen public.wheel_slots%rowtype; result_id bigint;
        rn integer; demo text;
begin
  -- Un único candado de transacción: evita simultaneidad sobre premios y casillas.
  perform pg_advisory_xact_lock(9281601);
  select * into st from public.event_state where id=1;
  select * into p from public.players where phone=p_phone;
  if not found then raise exception 'Primero registrate'; end if;
  if st.stage='simulation' then
    demo := (array['Vino de prueba','Voucher de prueba','Cena de prueba','Estuche de prueba','Regalo sorpresa de prueba'])[1+floor(random()*5)::integer];
    insert into public.simulation_plays(player_id,label) values(p.id,demo);
    return jsonb_build_object('name',demo,'provider','SIMULACRO','code','TEST-'||lpad(currval(pg_get_serial_sequence('public.simulation_plays','id'))::text,4,'0'),'simulation',true);
  end if;
  if st.stage='finished' then raise exception 'El sorteo finalizó'; end if;
  rn := case when st.stage='round1' then 1 else 2 end;
  select * into found_award from public.awards where player_id=p.id and round_num=rn;
  if found then
    select * into prize from public.prize_units where id=found_award.prize_id;
    return jsonb_build_object('name',prize.name,'provider',prize.provider,'code',prize.code,'image_url',prize.image_url,'blank',found_award.is_blank);
  end if;
  if rn=2 then
    if not exists(select 1 from public.awards where player_id=p.id and round_num=1) then
      raise exception 'La ronda 2 es exclusiva para quienes participaron en la ronda 1'; end if;
    select * into chosen from public.wheel_slots where consumed_by is null order by random() limit 1 for update;
    if not found then raise exception 'No quedan lugares disponibles en la ruleta'; end if;
    insert into public.awards(player_id,round_num,prize_id,is_blank)
    values(p.id,2,chosen.prize_id,chosen.is_blank) returning id into result_id;
    update public.wheel_slots set consumed_by=result_id where id=chosen.id;
    if chosen.prize_id is not null then update public.prize_units set status='assigned' where id=chosen.prize_id; end if;
    select * into prize from public.prize_units where id=chosen.prize_id;
    return jsonb_build_object('name',prize.name,'provider',prize.provider,'code',prize.code,'image_url',prize.image_url,'blank',chosen.is_blank);
  else
    select * into prize from public.prize_units where status='available' order by random() limit 1 for update;
    if not found then raise exception 'No quedan premios disponibles'; end if;
    insert into public.awards(player_id,round_num,prize_id) values(p.id,1,prize.id);
    update public.prize_units set status='assigned' where id=prize.id;
    return jsonb_build_object('name',prize.name,'provider',prize.provider,'code',prize.code,'image_url',prize.image_url,'blank',false);
  end if;
end $$;

create or replace function public.admin_people(p_pin text) returns table(name text,phone text)
language plpgsql security definer set search_path='' as $$
begin
 if not public.admin_verify(p_pin) then raise exception 'PIN inválido';end if;
 return query select p.full_name,p.phone from public.players p order by p.full_name;
end $$;

create or replace function public.admin_results(p_pin text) returns table(phone text,round_num integer,name text,code text,blank boolean)
language plpgsql security definer set search_path='' as $$
begin
 if not public.admin_verify(p_pin) then raise exception 'PIN inválido';end if;
 return query select p.phone,a.round_num,u.name,u.code,a.is_blank from public.awards a
 join public.players p on a.player_id=p.id left join public.prize_units u on u.id=a.prize_id order by p.full_name,a.round_num;
end $$;

create or replace function public.admin_toggle_registration(p_pin text,p_open boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.admin_verify(p_pin) then raise exception 'PIN inválido';end if;
 update public.event_state set registration_open=p_open,updated_at=now() where id=1 and stage='simulation';
end $$;

create or replace function public.admin_add_prize(p_pin text,p_name text,p_provider text,p_quantity integer,p_image_url text default null) returns void
language plpgsql security definer set search_path='' as $$
declare start_id bigint; unit_id bigint;
begin
 if not public.admin_verify(p_pin) then raise exception 'PIN inválido';end if;
 if (select stage from public.event_state where id=1)<>'simulation' then raise exception 'Solo se cargan premios en simulacro';end if;
 if length(trim(p_name))<2 or p_quantity not between 1 and 300 then raise exception 'Nombre o cantidad inválidos';end if;
 for i in 1..p_quantity loop
   insert into public.prize_units(name,provider,image_url) values(trim(p_name),coalesce(p_provider,''),nullif(p_image_url,'')) returning id into unit_id;
   update public.prize_units set code='EC-'||lpad(unit_id::text,4,'0') where id=unit_id;
 end loop;
end $$;

create or replace function public.admin_start_round1(p_pin text) returns void
language plpgsql security definer set search_path='' as $$
declare people_count integer; prize_count integer;
begin
 if not public.admin_verify(p_pin) then raise exception 'PIN inválido';end if;
 perform pg_advisory_xact_lock(9281601);
 if (select stage from public.event_state where id=1)<>'simulation' then raise exception 'Etapa inválida';end if;
 select count(*) into people_count from public.players;
 select count(*) into prize_count from public.prize_units where status='available';
 if people_count=0 or prize_count<people_count then raise exception 'No hay premios suficientes para todas las personas registradas';end if;
 delete from public.simulation_plays;
 update public.event_state set stage='round1',registration_open=false,updated_at=now() where id=1;
end $$;

create or replace function public.admin_start_round2(p_pin text) returns void
language plpgsql security definer set search_path='' as $$
declare eligible integer; remaining integer; award_count integer;
begin
 if not public.admin_verify(p_pin) then raise exception 'PIN inválido';end if;
 perform pg_advisory_xact_lock(9281601);
 if (select stage from public.event_state where id=1)<>'round1' then raise exception 'Etapa inválida';end if;
 select count(*) into eligible from public.awards where round_num=1;
 select count(*) into remaining from public.prize_units where status='available';
 if eligible=0 or remaining=0 then raise exception 'No hay participantes habilitados o premios restantes';end if;
 award_count := least(eligible,remaining);
 insert into public.wheel_slots(prize_id,is_blank)
 select id,false from public.prize_units where status='available' order by random() limit award_count;
 insert into public.wheel_slots(is_blank) select true from generate_series(1,eligible-award_count);
 update public.event_state set stage='round2',registration_open=false,updated_at=now() where id=1;
end $$;

create or replace function public.admin_finish(p_pin text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.admin_verify(p_pin) then raise exception 'PIN inválido';end if;
 if (select stage from public.event_state where id=1)<>'round2' then raise exception 'Etapa inválida';end if;
 update public.event_state set stage='finished',updated_at=now() where id=1;
end $$;

-- Las funciones SECURITY DEFINER solo exponen operaciones definidas, no tablas completas.
revoke all on function public.admin_verify(text), public.register_player(text,text),public.get_my_awards(text),public.play_round(text),public.admin_people(text),public.admin_results(text),public.admin_toggle_registration(text,boolean),public.admin_add_prize(text,text,text,integer,text),public.admin_start_round1(text),public.admin_start_round2(text),public.admin_finish(text) from public;
grant execute on function public.admin_verify(text),public.register_player(text,text),public.get_my_awards(text),public.play_round(text),public.admin_people(text),public.admin_results(text),public.admin_toggle_registration(text,boolean),public.admin_add_prize(text,text,text,integer,text),public.admin_start_round1(text),public.admin_start_round2(text),public.admin_finish(text) to anon,authenticated;
