-- ============================================================================
--  Amigo Invisible · esquema para Supabase
--  Pega este archivo completo en Supabase → SQL Editor y pulsa "Run".
--
--  Es idempotente: puedes volver a ejecutarlo sin borrar los datos.
--  El cliente NUNCA lee las tablas directamente: todo pasa por las funciones
--  RPC del final, que validan el token de administrador o de participante.
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
--  Tablas
-- ---------------------------------------------------------------------------

create table if not exists public.rooms (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  title       text not null default 'Amigo invisible',
  admin_hash  text not null,
  salt        text not null,
  status      text not null default 'open' check (status in ('open', 'drawn')),
  created_at  timestamptz not null default now(),
  drawn_at    timestamptz
);

create table if not exists public.participants (
  id              uuid primary key default gen_random_uuid(),
  room_id         uuid not null references public.rooms(id) on delete cascade,
  name            text not null,
  phone           text not null,
  tail_hash       text not null,
  emoji           text not null default '🎁',
  photo           text,
  joined_at       timestamptz,
  revealed_at     timestamptz,
  notified_at     timestamptz,
  failed_attempts integer not null default 0,
  locked_until    timestamptz,
  created_at      timestamptz not null default now()
);

create unique index if not exists participants_room_name_key
  on public.participants (room_id, lower(name));

create unique index if not exists participants_room_phone_key
  on public.participants (room_id, phone);

create index if not exists participants_room_idx
  on public.participants (room_id);

create table if not exists public.sessions (
  token_hash     text primary key,
  participant_id uuid not null references public.participants(id) on delete cascade,
  created_at     timestamptz not null default now(),
  last_seen_at   timestamptz not null default now()
);

create index if not exists sessions_participant_idx
  on public.sessions (participant_id);

create table if not exists public.assignments (
  room_id     uuid not null references public.rooms(id) on delete cascade,
  giver_id    uuid not null references public.participants(id) on delete cascade,
  target_id   uuid not null references public.participants(id) on delete cascade,
  revealed_at timestamptz,
  created_at  timestamptz not null default now(),
  primary key (room_id, giver_id),
  unique (room_id, target_id),
  check (giver_id <> target_id)
);

-- ---------------------------------------------------------------------------
--  RLS: nadie puede tocar las tablas desde el cliente.
--  Las funciones "security definer" de abajo son la única puerta de entrada.
-- ---------------------------------------------------------------------------

alter table public.rooms        enable row level security;
alter table public.participants enable row level security;
alter table public.sessions     enable row level security;
alter table public.assignments  enable row level security;

revoke all on table public.rooms        from anon, authenticated;
revoke all on table public.participants from anon, authenticated;
revoke all on table public.sessions     from anon, authenticated;
revoke all on table public.assignments  from anon, authenticated;

-- ---------------------------------------------------------------------------
--  Utilidades internas (no ejecutables desde el cliente)
-- ---------------------------------------------------------------------------

create or replace function public.ai_hash(p_value text)
returns text
language sql
immutable
set search_path = public, extensions, pg_temp
as $$
  select encode(digest(coalesce(p_value, ''), 'sha256'), 'hex');
$$;

create or replace function public.ai_code()
returns text
language plpgsql
volatile
set search_path = public, extensions, pg_temp
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea := gen_random_bytes(8);
  v_code text := '';
  i integer;
begin
  for i in 0..7 loop
    v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
  end loop;
  return v_code;
end;
$$;

-- ---------------------------------------------------------------------------
--  Healthcheck para el botón "Probar conexión"
-- ---------------------------------------------------------------------------

create or replace function public.ai_health()
returns jsonb
language sql
stable
set search_path = public, extensions, pg_temp
as $$
  select jsonb_build_object('ok', true, 'version', 1);
$$;

-- ---------------------------------------------------------------------------
--  Crear sala
--  p_participants: [{ "name": "Ana", "phone": "34612345678",
--                     "emoji": "🎁", "photo": "data:image/jpeg;base64,..." }]
-- ---------------------------------------------------------------------------

create or replace function public.create_room(p_title text, p_participants jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_room_id uuid;
  v_code    text;
  v_token   text;
  v_salt    text;
  v_item    jsonb;
  v_name    text;
  v_phone   text;
  v_emoji   text;
  v_photo   text;
  v_count   integer;
begin
  if p_participants is null or jsonb_typeof(p_participants) <> 'array' then
    raise exception 'INVALID_PARTICIPANTS';
  end if;

  v_count := jsonb_array_length(p_participants);
  if v_count < 3 then raise exception 'NOT_ENOUGH'; end if;
  if v_count > 20 then raise exception 'TOO_MANY'; end if;

  v_token := encode(gen_random_bytes(32), 'hex');
  v_salt  := encode(gen_random_bytes(16), 'hex');

  loop
    v_code := public.ai_code();
    exit when not exists (select 1 from public.rooms r where r.code = v_code);
  end loop;

  insert into public.rooms (code, title, admin_hash, salt)
  values (
    v_code,
    left(
      coalesce(
        nullif(regexp_replace(trim(coalesce(p_title, '')), '\s+', ' ', 'g'), ''),
        'Amigo invisible'
      ),
      60
    ),
    public.ai_hash(v_token),
    v_salt
  )
  returning id into v_room_id;

  for v_item in select value from jsonb_array_elements(p_participants) loop
    v_name  := regexp_replace(trim(coalesce(v_item->>'name', '')), '\s+', ' ', 'g');
    v_phone := regexp_replace(coalesce(v_item->>'phone', ''), '\D', '', 'g');
    v_emoji := left(coalesce(nullif(v_item->>'emoji', ''), '🎁'), 16);
    v_photo := nullif(v_item->>'photo', '');

    if length(v_name) < 2 or length(v_name) > 40 then
      raise exception 'INVALID_NAME';
    end if;

    if v_phone !~ '^34[6789][0-9]{8}$' then
      raise exception 'INVALID_PHONE';
    end if;

    if v_photo is not null and length(v_photo) > 900000 then
      raise exception 'PHOTO_TOO_LARGE';
    end if;

    if exists (
      select 1 from public.participants p
      where p.room_id = v_room_id and lower(p.name) = lower(v_name)
    ) then
      raise exception 'DUPLICATE_NAME';
    end if;

    if exists (
      select 1 from public.participants p
      where p.room_id = v_room_id and p.phone = v_phone
    ) then
      raise exception 'DUPLICATE_PHONE';
    end if;

    insert into public.participants (room_id, name, phone, tail_hash, emoji, photo)
    values (
      v_room_id,
      v_name,
      v_phone,
      public.ai_hash(v_salt || ':' || right(v_phone, 4)),
      v_emoji,
      v_photo
    );
  end loop;

  return jsonb_build_object('code', v_code, 'adminToken', v_token);
end;
$$;

-- ---------------------------------------------------------------------------
--  Datos públicos de una sala (sin teléfonos ni fotos)
-- ---------------------------------------------------------------------------

create or replace function public.room_public(p_code text)
returns jsonb
language plpgsql
security definer
stable
set search_path = public, extensions, pg_temp
as $$
declare
  v_room public.rooms%rowtype;
begin
  select * into v_room
  from public.rooms r
  where r.code = upper(trim(coalesce(p_code, '')));

  if not found then raise exception 'ROOM_NOT_FOUND'; end if;

  return jsonb_build_object(
    'code', v_room.code,
    'title', v_room.title,
    'status', v_room.status,
    'totalCount', (
      select count(*) from public.participants p where p.room_id = v_room.id
    ),
    'joinedCount', (
      select count(*) from public.participants p
      where p.room_id = v_room.id and p.joined_at is not null
    ),
    'participants', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', p.id,
          'name', p.name,
          'emoji', p.emoji,
          'joined', p.joined_at is not null
        )
        order by p.created_at
      )
      from public.participants p
      where p.room_id = v_room.id
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------------
--  Entrar a la sala: nombre elegido + últimos 4 dígitos del móvil
-- ---------------------------------------------------------------------------

create or replace function public.join_room(
  p_code text,
  p_participant_id uuid,
  p_tail text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_room     public.rooms%rowtype;
  v_part     public.participants%rowtype;
  v_tail     text;
  v_token    text;
  v_attempts integer;
begin
  -- Bloqueamos la sala para que un sorteo no pueda colarse entre la
  -- validación y el "he entrado".
  select * into v_room
  from public.rooms r
  where r.code = upper(trim(coalesce(p_code, '')))
  for update;

  if not found then raise exception 'ROOM_NOT_FOUND'; end if;

  select * into v_part
  from public.participants p
  where p.id = p_participant_id and p.room_id = v_room.id
  for update;

  if not found then raise exception 'PARTICIPANT_NOT_FOUND'; end if;

  if v_part.locked_until is not null and v_part.locked_until > now() then
    raise exception 'TOO_MANY_ATTEMPTS';
  end if;

  v_tail := regexp_replace(coalesce(p_tail, ''), '\D', '', 'g');
  if length(v_tail) <> 4 then
    raise exception 'INVALID_TAIL';
  end if;

  if public.ai_hash(v_room.salt || ':' || v_tail) <> v_part.tail_hash then
    -- Devolvemos el fallo como JSON en vez de lanzar una excepción: así la
    -- transacción confirma el contador de intentos y el bloqueo funciona.
    update public.participants p
    set failed_attempts = p.failed_attempts + 1,
        locked_until = case
          when p.failed_attempts + 1 >= 8 then now() + interval '10 minutes'
          else p.locked_until
        end
    where p.id = v_part.id
    returning p.failed_attempts into v_attempts;

    return jsonb_build_object(
      'error', 'WRONG_TAIL',
      'attemptsLeft', greatest(0, 8 - v_attempts)
    );
  end if;

  if v_room.status = 'drawn' and v_part.joined_at is null then
    raise exception 'ROOM_DRAWN';
  end if;

  v_token := encode(gen_random_bytes(32), 'hex');

  insert into public.sessions (token_hash, participant_id)
  values (public.ai_hash(v_token), v_part.id);

  update public.participants p
  set joined_at = coalesce(p.joined_at, now()),
      failed_attempts = 0,
      locked_until = null
  where p.id = v_part.id;

  return jsonb_build_object(
    'token', v_token,
    'status', v_room.status,
    'participant', jsonb_build_object(
      'id', v_part.id,
      'name', v_part.name,
      'emoji', v_part.emoji
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------
--  Estado propio (para la sala de espera, sin revelar nada)
-- ---------------------------------------------------------------------------

create or replace function public.my_status(p_code text, p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_room       public.rooms%rowtype;
  v_part       public.participants%rowtype;
  v_has        boolean := false;
  v_revealed   timestamptz;
begin
  select * into v_room
  from public.rooms r
  where r.code = upper(trim(coalesce(p_code, '')));

  if not found then raise exception 'ROOM_NOT_FOUND'; end if;

  select p.* into v_part
  from public.sessions s
  join public.participants p on p.id = s.participant_id
  where s.token_hash = public.ai_hash(coalesce(p_token, ''))
    and p.room_id = v_room.id;

  if not found then raise exception 'INVALID_SESSION'; end if;

  update public.sessions s
  set last_seen_at = now()
  where s.token_hash = public.ai_hash(coalesce(p_token, ''));

  select a.revealed_at into v_revealed
  from public.assignments a
  where a.room_id = v_room.id and a.giver_id = v_part.id;

  v_has := found;

  return jsonb_build_object(
    'status', v_room.status,
    'missed', v_room.status = 'drawn' and not v_has,
    'hasAssignment', v_has,
    'revealed', coalesce(v_revealed, v_part.revealed_at) is not null,
    'participant', jsonb_build_object(
      'id', v_part.id,
      'name', v_part.name,
      'emoji', v_part.emoji
    ),
    'room', jsonb_build_object(
      'code', v_room.code,
      'title', v_room.title,
      'status', v_room.status,
      'totalCount', (
        select count(*) from public.participants p where p.room_id = v_room.id
      ),
      'joinedCount', (
        select count(*) from public.participants p
        where p.room_id = v_room.id and p.joined_at is not null
      ),
      'participants', coalesce((
        select jsonb_agg(
          jsonb_build_object(
            'name', p.name,
            'emoji', p.emoji,
            'joined', p.joined_at is not null
          )
          order by p.created_at
        )
        from public.participants p
        where p.room_id = v_room.id
      ), '[]'::jsonb)
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------
--  Mi tarjeta: solo devuelve el objetivo a quien tiene sesión válida
-- ---------------------------------------------------------------------------

create or replace function public.my_card(p_code text, p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_room       public.rooms%rowtype;
  v_part       public.participants%rowtype;
  v_target     public.participants%rowtype;
  v_assignment public.assignments%rowtype;
begin
  select * into v_room
  from public.rooms r
  where r.code = upper(trim(coalesce(p_code, '')));

  if not found then raise exception 'ROOM_NOT_FOUND'; end if;

  select p.* into v_part
  from public.sessions s
  join public.participants p on p.id = s.participant_id
  where s.token_hash = public.ai_hash(coalesce(p_token, ''))
    and p.room_id = v_room.id;

  if not found then raise exception 'INVALID_SESSION'; end if;

  if v_room.status <> 'drawn' then
    raise exception 'DRAW_NOT_READY';
  end if;

  select * into v_assignment
  from public.assignments a
  where a.room_id = v_room.id and a.giver_id = v_part.id;

  if not found then raise exception 'NOT_IN_DRAW'; end if;

  select * into v_target
  from public.participants p
  where p.id = v_assignment.target_id;

  if not found then raise exception 'TARGET_NOT_FOUND'; end if;

  update public.assignments a
  set revealed_at = coalesce(a.revealed_at, now())
  where a.room_id = v_room.id and a.giver_id = v_part.id;

  update public.participants p
  set revealed_at = coalesce(p.revealed_at, now())
  where p.id = v_part.id;

  return jsonb_build_object(
    'recipient', jsonb_build_object(
      'id', v_part.id,
      'name', v_part.name,
      'emoji', v_part.emoji
    ),
    'target', jsonb_build_object(
      'id', v_target.id,
      'name', v_target.name,
      'emoji', v_target.emoji,
      'photo', v_target.photo
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------
--  Panel del organizador
-- ---------------------------------------------------------------------------

create or replace function public.admin_state(p_code text, p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_room public.rooms%rowtype;
begin
  select * into v_room
  from public.rooms r
  where r.code = upper(trim(coalesce(p_code, '')));

  if not found then raise exception 'ROOM_NOT_FOUND'; end if;
  if v_room.admin_hash <> public.ai_hash(coalesce(p_token, '')) then
    raise exception 'INVALID_ADMIN';
  end if;

  return jsonb_build_object(
    'code', v_room.code,
    'title', v_room.title,
    'status', v_room.status,
    'createdAt', v_room.created_at,
    'drawnAt', v_room.drawn_at,
    'participants', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', p.id,
          'name', p.name,
          'phone', p.phone,
          'emoji', p.emoji,
          'photo', p.photo,
          'joined', p.joined_at is not null,
          'revealed', p.revealed_at is not null,
          'notified', p.notified_at is not null,
          'targetName', (
            select t.name
            from public.assignments a
            join public.participants t on t.id = a.target_id
            where a.room_id = v_room.id and a.giver_id = p.id
          )
        )
        order by p.created_at
      )
      from public.participants p
      where p.room_id = v_room.id
    ), '[]'::jsonb),
    'totalCount', (
      select count(*) from public.participants p where p.room_id = v_room.id
    ),
    'joinedCount', (
      select count(*) from public.participants p
      where p.room_id = v_room.id and p.joined_at is not null
    ),
    'revealedCount', (
      select count(*) from public.participants p
      where p.room_id = v_room.id and p.revealed_at is not null
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------
--  Sortear: un único círculo entre los que han entrado
-- ---------------------------------------------------------------------------

create or replace function public.draw_room(p_code text, p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_room  public.rooms%rowtype;
  v_ids   uuid[];
  v_count integer;
  i       integer;
begin
  -- El bloqueo de la sala serializa sorteo, reinicio y entradas.
  select * into v_room
  from public.rooms r
  where r.code = upper(trim(coalesce(p_code, '')))
  for update;

  if not found then raise exception 'ROOM_NOT_FOUND'; end if;
  if v_room.admin_hash <> public.ai_hash(coalesce(p_token, '')) then
    raise exception 'INVALID_ADMIN';
  end if;
  if v_room.status = 'drawn' then
    raise exception 'ALREADY_DRAWN';
  end if;

  select array_agg(p.id order by random()) into v_ids
  from public.participants p
  where p.room_id = v_room.id and p.joined_at is not null;

  v_count := coalesce(array_length(v_ids, 1), 0);
  if v_count < 3 then
    raise exception 'NOT_ENOUGH_JOINED';
  end if;

  delete from public.assignments a where a.room_id = v_room.id;

  -- Cada persona regala a la siguiente del círculo. Al ser un ciclo único:
  -- nadie se tiene a sí mismo y no existen parejas recíprocas.
  for i in 1..v_count loop
    insert into public.assignments (room_id, giver_id, target_id)
    values (v_room.id, v_ids[i], v_ids[(i % v_count) + 1]);
  end loop;

  update public.rooms r
  set status = 'drawn', drawn_at = now()
  where r.id = v_room.id;

  update public.participants p
  set revealed_at = null
  where p.room_id = v_room.id;

  return jsonb_build_object('status', 'drawn', 'count', v_count);
end;
$$;

-- ---------------------------------------------------------------------------
--  Reiniciar el sorteo (mantiene a quienes ya entraron)
-- ---------------------------------------------------------------------------

create or replace function public.reset_room(p_code text, p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_room public.rooms%rowtype;
begin
  select * into v_room
  from public.rooms r
  where r.code = upper(trim(coalesce(p_code, '')))
  for update;

  if not found then raise exception 'ROOM_NOT_FOUND'; end if;
  if v_room.admin_hash <> public.ai_hash(coalesce(p_token, '')) then
    raise exception 'INVALID_ADMIN';
  end if;

  delete from public.assignments a where a.room_id = v_room.id;

  update public.rooms r
  set status = 'open', drawn_at = null
  where r.id = v_room.id;

  update public.participants p
  set revealed_at = null,
      notified_at = null
  where p.room_id = v_room.id;

  return jsonb_build_object('status', 'open');
end;
$$;

-- ---------------------------------------------------------------------------
--  Quitar a alguien (solo antes del sorteo)
-- ---------------------------------------------------------------------------

create or replace function public.remove_participant(
  p_code text,
  p_token text,
  p_participant_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_room public.rooms%rowtype;
begin
  select * into v_room
  from public.rooms r
  where r.code = upper(trim(coalesce(p_code, '')))
  for update;

  if not found then raise exception 'ROOM_NOT_FOUND'; end if;
  if v_room.admin_hash <> public.ai_hash(coalesce(p_token, '')) then
    raise exception 'INVALID_ADMIN';
  end if;
  if v_room.status = 'drawn' then
    raise exception 'ALREADY_DRAWN';
  end if;

  delete from public.participants p
  where p.id = p_participant_id and p.room_id = v_room.id;

  if not found then raise exception 'PARTICIPANT_NOT_FOUND'; end if;

  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------------
--  Marcar / desmarcar "enviado" en el panel
-- ---------------------------------------------------------------------------

create or replace function public.mark_notified(
  p_code text,
  p_token text,
  p_participant_id uuid,
  p_notified boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_room public.rooms%rowtype;
begin
  select * into v_room
  from public.rooms r
  where r.code = upper(trim(coalesce(p_code, '')));

  if not found then raise exception 'ROOM_NOT_FOUND'; end if;
  if v_room.admin_hash <> public.ai_hash(coalesce(p_token, '')) then
    raise exception 'INVALID_ADMIN';
  end if;

  update public.participants p
  set notified_at = case when p_notified then now() else null end
  where p.id = p_participant_id and p.room_id = v_room.id;

  if not found then raise exception 'PARTICIPANT_NOT_FOUND'; end if;

  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------------
--  Permisos: el cliente solo puede ejecutar estas funciones
-- ---------------------------------------------------------------------------

revoke all on function public.ai_hash(text) from public;
revoke all on function public.ai_code() from public;

revoke all on function public.ai_health() from public;
revoke all on function public.create_room(text, jsonb) from public;
revoke all on function public.room_public(text) from public;
revoke all on function public.join_room(text, uuid, text) from public;
revoke all on function public.my_status(text, text) from public;
revoke all on function public.my_card(text, text) from public;
revoke all on function public.admin_state(text, text) from public;
revoke all on function public.draw_room(text, text) from public;
revoke all on function public.reset_room(text, text) from public;
revoke all on function public.remove_participant(text, text, uuid) from public;
revoke all on function public.mark_notified(text, text, uuid, boolean) from public;

grant execute on function public.ai_health() to anon, authenticated;
grant execute on function public.create_room(text, jsonb) to anon, authenticated;
grant execute on function public.room_public(text) to anon, authenticated;
grant execute on function public.join_room(text, uuid, text) to anon, authenticated;
grant execute on function public.my_status(text, text) to anon, authenticated;
grant execute on function public.my_card(text, text) to anon, authenticated;
grant execute on function public.admin_state(text, text) to anon, authenticated;
grant execute on function public.draw_room(text, text) to anon, authenticated;
grant execute on function public.reset_room(text, text) to anon, authenticated;
grant execute on function public.remove_participant(text, text, uuid) to anon, authenticated;
grant execute on function public.mark_notified(text, text, uuid, boolean) to anon, authenticated;
