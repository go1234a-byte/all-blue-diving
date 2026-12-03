-- 설계서(취소 자리 알림 · 시즌 캘린더 · 강사 항공편) M1+M2.
-- 이 서비스에는 "회차"가 따로 없고 투어 한 건이 날짜가 정해진 한 회차다 → 대기·자리는 tour_id 단위.
-- 결제는 이미 서버 주문 → 토스 승인 → 서버 예약 생성(finalize_paid_order) 순서라 claim_mode = 결제.

-- ─────────────────────────────────────────────────────────────
-- 0. 알림 발송함 (세 기능이 같이 쓴다). 서버 함수 notify-dispatch가 1분마다 비운다.
-- ─────────────────────────────────────────────────────────────
create table if not exists public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  profile_id text not null,
  kind text not null check (kind in ('waitlist', 'flight', 'admin')),
  event_key text not null,
  title text not null,
  body text not null,
  url text,
  waitlist_id uuid,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'skipped')),
  attempts smallint not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (profile_id, event_key)
);
create index if not exists notification_outbox_pending_idx on public.notification_outbox (created_at) where status = 'pending';
alter table public.notification_outbox enable row level security;
revoke all on public.notification_outbox from anon, authenticated;
grant select on public.notification_outbox to authenticated;
drop policy if exists notification_outbox_select on public.notification_outbox;
create policy notification_outbox_select on public.notification_outbox for select
  using (public.is_admin() or profile_id = auth.uid()::text);

create or replace function public.enqueue_notification(
  p_profile text, p_kind text, p_event text, p_title text, p_body text, p_url text, p_waitlist uuid default null
) returns void
language sql
security definer
set search_path to 'public'
as $$
  insert into public.notification_outbox (profile_id, kind, event_key, title, body, url, waitlist_id)
  values (p_profile, p_kind, p_event, p_title, p_body, p_url, p_waitlist)
  on conflict (profile_id, event_key) do nothing;
$$;
revoke all on function public.enqueue_notification(text, text, text, text, text, text, uuid) from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- 1. 취소 자리 알림
-- ─────────────────────────────────────────────────────────────
create table if not exists public.waitlists (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references public.tours(id) on delete cascade,
  user_id text not null,
  party_size smallint not null default 1 check (party_size between 1 and 10),
  status text not null default 'waiting'
    check (status in ('waiting', 'notified', 'converted', 'expired', 'cancelled', 'closed')),
  channel text not null default 'push' check (channel in ('push', 'email')),
  contact_phone text,
  consent_at timestamptz not null,
  joined_at timestamptz not null default now(),
  priority_at timestamptz not null default now(),
  notified_at timestamptz,
  expires_at timestamptz,
  notify_count smallint not null default 0,
  booking_id uuid,
  source text not null default 'tour_detail' check (source in ('tour_detail', 'season_calendar', 'admin')),
  note text,
  updated_at timestamptz not null default now()
);
create unique index if not exists waitlists_active_uq on public.waitlists (tour_id, user_id) where status in ('waiting', 'notified');
create index if not exists waitlists_queue_idx on public.waitlists (tour_id, status, priority_at);
alter table public.waitlists enable row level security;
revoke all on public.waitlists from anon, authenticated;
grant select on public.waitlists to authenticated;
drop policy if exists waitlists_select on public.waitlists;
create policy waitlists_select on public.waitlists for select
  using (public.is_admin() or user_id = auth.uid()::text);

-- 좌석 반환: 모든 경로(다이버 취소·관리자 취소·정원 증원·홀드 만료)가 여기 한 곳에 기록된다.
create table if not exists public.seat_releases (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references public.tours(id) on delete cascade,
  seats smallint not null check (seats > 0),
  reason text not null check (reason in ('user_cancel', 'admin_cancel', 'capacity_up', 'hold_expired', 'payment_fail', 'manual')),
  source_booking_id uuid,
  created_at timestamptz not null default now(),
  processed_at timestamptz,
  idempotency_key text not null unique
);
alter table public.seat_releases enable row level security;
revoke all on public.seat_releases from anon, authenticated;
grant select on public.seat_releases to authenticated;
drop policy if exists seat_releases_select on public.seat_releases;
create policy seat_releases_select on public.seat_releases for select using (public.is_admin());

-- 홀드: 알림 받은 사람이 결제하는 동안 잠시 잡아 두는 자리. 정원 계산 = 예약 + 수동 인원 + 남의 활성 홀드.
create table if not exists public.seat_holds (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references public.tours(id) on delete cascade,
  user_id text not null,
  waitlist_id uuid references public.waitlists(id) on delete set null,
  seats smallint not null default 1 check (seats > 0),
  status text not null default 'active' check (status in ('active', 'consumed', 'expired', 'released')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create unique index if not exists seat_holds_active_uq on public.seat_holds (tour_id, user_id) where status = 'active';
alter table public.seat_holds enable row level security;
revoke all on public.seat_holds from anon, authenticated;
grant select on public.seat_holds to authenticated;
drop policy if exists seat_holds_select on public.seat_holds;
create policy seat_holds_select on public.seat_holds for select
  using (public.is_admin() or user_id = auth.uid()::text);

-- 남은 자리. p_exclude_user의 홀드는 빼고 센다(홀드 주인은 자기 홀드로 결제할 수 있어야 하므로).
create or replace function public.tour_free_seats(p_tour uuid, p_exclude_user text default null)
returns integer
language sql
stable
security definer
set search_path to 'public'
as $$
  select t.max_participants
    - coalesce((select sum(b.participant_count) from public.bookings b where b.tour_id = t.id and b.status <> 'cancelled'), 0)::integer
    - coalesce(t.manual_participant_count, 0)
    - coalesce((select sum(h.seats) from public.seat_holds h
                where h.tour_id = t.id and h.status = 'active' and h.expires_at > now()
                  and (p_exclude_user is null or h.user_id <> p_exclude_user)), 0)::integer
  from public.tours t where t.id = p_tour;
$$;
grant execute on function public.tour_free_seats(uuid, text) to anon, authenticated;

-- 정원 검사 트리거: 남의 활성 홀드까지 센다(중복 판매 방지 — 투어 행을 잠근 상태에서 계산).
create or replace function public.enforce_tour_capacity()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_max integer; v_manual integer; v_taken integer; v_held integer;
begin
  select max_participants, manual_participant_count into v_max, v_manual
  from public.tours where id = new.tour_id for update;
  if v_max is null then raise exception 'tour % not found', new.tour_id; end if;
  select coalesce(sum(participant_count), 0) into v_taken
  from public.bookings where tour_id = new.tour_id and status <> 'cancelled';
  select coalesce(sum(seats), 0) into v_held
  from public.seat_holds where tour_id = new.tour_id and status = 'active' and expires_at > now() and user_id <> new.diver_id;
  v_taken := v_taken + coalesce(v_manual, 0) + v_held;
  if v_taken + new.participant_count > v_max then
    raise exception '정원이 초과되어 예약할 수 없습니다 (잔여 %명)', greatest(v_max - v_taken, 0);
  end if;
  return new;
end;
$$;

-- 결제 주문도 같은 기준(남의 홀드 포함)으로 막는다. 본문은 기존과 같고 잔여석 계산만 바뀜.
create or replace function public.create_payment_order(
  p_tour_id uuid, p_participant_count integer, p_selected_options jsonb, p_coupon_code text,
  p_diver_name text, p_gender text, p_snoring boolean, p_smoking boolean, p_drinking boolean,
  p_room_note text, p_companions jsonb, p_companion_names text
) returns table(order_id text, amount numeric)
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_uid text := auth.uid()::text; v_tour record; v_q record; v_n integer; v_oid text; v_free integer;
begin
  if v_uid is null then raise exception '로그인이 필요합니다.'; end if;
  v_n := greatest(coalesce(p_participant_count, 1), 1);
  select t.id, t.status, t.max_participants, t.cancelled_at, t.admin_status into v_tour from public.tours t where t.id = p_tour_id;
  if not found or v_tour.status <> 'open' or v_tour.cancelled_at is not null or v_tour.admin_status is not null then
    raise exception '예약할 수 없는 투어입니다.';
  end if;
  if exists (select 1 from public.bookings b where b.tour_id = p_tour_id and b.diver_id = v_uid and b.status <> 'cancelled') then
    raise exception '이미 이 투어에 예약하셨습니다.';
  end if;
  v_free := public.tour_free_seats(p_tour_id, v_uid);
  if v_n > v_free then
    raise exception '잔여 정원은 %명입니다.', greatest(v_free, 0);
  end if;
  select * into v_q from public.quote_booking(p_tour_id, v_n, p_selected_options, p_coupon_code);
  if v_q.total < 100 then raise exception '결제 금액은 100원 이상이어야 합니다.'; end if;
  v_oid := 'allblue-' || (extract(epoch from clock_timestamp()) * 1000)::bigint || '-' || replace(gen_random_uuid()::text, '-', '');
  v_oid := left(v_oid, 64);
  insert into public.payment_orders (order_id, diver_id, tour_id, amount, payload) values (
    v_oid, v_uid, p_tour_id, v_q.total,
    jsonb_build_object(
      'diver_name', coalesce(nullif(trim(p_diver_name), ''), '다이버'),
      'base_price', v_q.base_price, 'options_cost', v_q.options_cost, 'selected_options', coalesce(p_selected_options, '[]'::jsonb),
      'platform_fee', v_q.platform_fee, 'total_paid', v_q.total, 'on_site_balance', 0,
      'coupon_code', p_coupon_code, 'discount_amount', case when v_q.discount_amount > 0 then v_q.discount_amount else null end,
      'gender', coalesce(p_gender, 'male'), 'snoring', coalesce(p_snoring, false), 'smoking', coalesce(p_smoking, false),
      'drinking', coalesce(p_drinking, false), 'room_note', nullif(trim(coalesce(p_room_note, '')), ''),
      'participant_count', v_n, 'companions', coalesce(p_companions, '[]'::jsonb), 'companion_names', p_companion_names
    )
  );
  return query select v_oid, v_q.total;
end;
$$;

-- 예약이 취소되는 순간(다이버·관리자·강사 취소, 최소 인원 미달 취소 모두 이 UPDATE를 탄다) 좌석 반환 기록.
create or replace function public.record_seat_release_on_cancel()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' and coalesce(new.participant_count, 0) > 0 then
    insert into public.seat_releases (tour_id, seats, reason, source_booking_id, idempotency_key)
    values (new.tour_id, new.participant_count,
            case when public.is_admin() then 'admin_cancel' else 'user_cancel' end,
            new.id, 'cancel:' || new.id)
    on conflict (idempotency_key) do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists record_seat_release_on_cancel_trg on public.bookings;
create trigger record_seat_release_on_cancel_trg
  after update of status on public.bookings
  for each row execute function public.record_seat_release_on_cancel();

-- 예약이 생기면 그 사람의 홀드·대기를 마무리한다(확정 = CONVERTED).
create or replace function public.convert_waitlist_on_booking()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  update public.seat_holds set status = 'consumed'
  where tour_id = new.tour_id and user_id = new.diver_id and status = 'active';
  update public.waitlists set status = 'converted', booking_id = new.id, updated_at = now()
  where tour_id = new.tour_id and user_id = new.diver_id and status in ('waiting', 'notified');
  return new;
end;
$$;
drop trigger if exists convert_waitlist_on_booking_trg on public.bookings;
create trigger convert_waitlist_on_booking_trg
  after insert on public.bookings
  for each row execute function public.convert_waitlist_on_booking();

-- 투어 쪽 변화: 정원 증원·수동 인원 감소 = 좌석 반환 / 모집 마감·출항 취소 = 대기 전원 종료 + 안내 1회.
create or replace function public.waitlist_on_tour_change()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare w record; v_gain integer;
begin
  v_gain := (new.max_participants - old.max_participants) + (coalesce(old.manual_participant_count, 0) - coalesce(new.manual_participant_count, 0));
  if v_gain > 0 then
    insert into public.seat_releases (tour_id, seats, reason, idempotency_key)
    values (new.id, v_gain, 'capacity_up', 'cap:' || new.id || ':' || extract(epoch from clock_timestamp()))
    on conflict (idempotency_key) do nothing;
  end if;
  if (new.status = 'closed' and old.status is distinct from 'closed')
     or (new.cancelled_at is not null and old.cancelled_at is null) then
    for w in select * from public.waitlists where tour_id = new.id and status in ('waiting', 'notified') loop
      update public.waitlists set status = 'closed', updated_at = now() where id = w.id;
      perform public.enqueue_notification(
        w.user_id, 'waitlist', 'close:' || new.id,
        case when new.cancelled_at is not null then '[올블루] 출항이 취소됐어요' else '[올블루] 대기가 마감됐어요' end,
        new.title || ' 회차 대기가 끝났어요. 다른 일정은 투어 목록에서 확인해 주세요.',
        '/search', w.id);
    end loop;
  end if;
  return new;
end;
$$;
drop trigger if exists waitlist_on_tour_change_trg on public.tours;
create trigger waitlist_on_tour_change_trg
  after update of max_participants, manual_participant_count, status, cancelled_at on public.tours
  for each row execute function public.waitlist_on_tour_change();

-- 순번 = 나보다 먼저 줄 선 활성 대기 수 + 1
create or replace function public.waitlist_position(p_id uuid)
returns integer
language sql
stable
security definer
set search_path to 'public'
as $$
  select (select count(*) from public.waitlists o
          where o.tour_id = w.tour_id and o.status in ('waiting', 'notified')
            and (o.priority_at, o.id) < (w.priority_at, w.id))::integer + 1
  from public.waitlists w where w.id = p_id;
$$;

-- 대기 등록
create or replace function public.waitlist_join(p_tour uuid, p_channel text default 'push', p_phone text default null, p_source text default 'tour_detail')
returns table(id uuid, "position" integer, status text)
language plpgsql
security definer
set search_path to 'public'
as $$
declare v_uid text := auth.uid()::text; t record; v_id uuid;
begin
  if v_uid is null then raise exception '로그인이 필요합니다.'; end if;
  select * into t from public.tours where tours.id = p_tour;
  if not found or t.status <> 'open' or t.cancelled_at is not null or t.admin_status is not null then
    raise exception '대기를 받을 수 없는 투어입니다.';
  end if;
  if t.start_date <= current_date + 3 then raise exception '출발 3일 전부터는 대기를 받지 않아요.'; end if;
  if exists (select 1 from public.instructors i where i.id = t.instructor_id and i.profile_id = v_uid) then
    raise exception '본인 투어에는 대기할 수 없어요.';
  end if;
  if exists (select 1 from public.bookings b where b.tour_id = p_tour and b.diver_id = v_uid and b.status <> 'cancelled') then
    raise exception '이미 예약한 투어예요.';
  end if;
  select w.id into v_id from public.waitlists w where w.tour_id = p_tour and w.user_id = v_uid and w.status in ('waiting', 'notified');
  if v_id is null then
    insert into public.waitlists (tour_id, user_id, channel, contact_phone, consent_at, source)
    values (p_tour, v_uid, case when p_channel = 'email' then 'email' else 'push' end, nullif(trim(coalesce(p_phone, '')), ''),
            now(), case when p_source in ('tour_detail', 'season_calendar', 'admin') then p_source else 'tour_detail' end)
    returning waitlists.id into v_id;
    perform public.enqueue_notification(v_uid, 'waitlist', 'joined:' || v_id, '[올블루] 대기 등록 완료',
      t.title || ' — 대기 ' || public.waitlist_position(v_id) || '번째로 등록됐어요. 자리가 나면 바로 알려 드릴게요.',
      '/me/waitlist', v_id);
  end if;
  return query select w.id, public.waitlist_position(w.id), w.status from public.waitlists w where w.id = v_id;
end;
$$;
revoke all on function public.waitlist_join(uuid, text, text, text) from public, anon;
grant execute on function public.waitlist_join(uuid, text, text, text) to authenticated;

create or replace function public.waitlist_cancel(p_id uuid)
returns void
language sql
security definer
set search_path to 'public'
as $$
  update public.waitlists set status = 'cancelled', updated_at = now()
  where id = p_id and user_id = auth.uid()::text and status in ('waiting', 'notified');
  update public.seat_holds set status = 'released'
  where waitlist_id = p_id and user_id = auth.uid()::text and status = 'active';
$$;
revoke all on function public.waitlist_cancel(uuid) from public, anon;
grant execute on function public.waitlist_cancel(uuid) to authenticated;

-- 투어 상세용: 대기 인원(공개) + 내 대기
create or replace function public.waitlist_tour_state(p_tour uuid)
returns table(waiting_count integer, my_id uuid, my_status text, my_position integer, my_expires_at timestamptz)
language sql
stable
security definer
set search_path to 'public'
as $$
  select (select count(*) from public.waitlists w where w.tour_id = p_tour and w.status in ('waiting', 'notified'))::integer,
         m.id, m.status, case when m.id is null then null else public.waitlist_position(m.id) end, m.expires_at
  from (select 1) x
  left join lateral (select * from public.waitlists w where w.tour_id = p_tour and w.user_id = auth.uid()::text
                     and w.status in ('waiting', 'notified') limit 1) m on true;
$$;
grant execute on function public.waitlist_tour_state(uuid) to anon, authenticated;

-- 마이페이지 대기 목록
create or replace function public.my_waitlists()
returns table(id uuid, tour_id uuid, tour_title text, start_date date, base_price numeric, status text,
              "position" integer, expires_at timestamptz, notify_count smallint, joined_at timestamptz)
language sql
stable
security definer
set search_path to 'public'
as $$
  select w.id, w.tour_id, t.title, t.start_date, t.base_price, w.status,
         case when w.status in ('waiting', 'notified') then public.waitlist_position(w.id) end,
         w.expires_at, w.notify_count, w.joined_at
  from public.waitlists w join public.tours t on t.id = w.tour_id
  where w.user_id = auth.uid()::text
  order by (w.status in ('waiting', 'notified')) desc, w.joined_at desc
  limit 50;
$$;
revoke all on function public.my_waitlists() from public, anon;
grant execute on function public.my_waitlists() to authenticated;

-- 확정: 알림 받은 사람이 누르면 좌석을 잡는다(같은 대기로 두 번 불러도 같은 홀드를 돌려줌).
create or replace function public.waitlist_claim(p_id uuid)
returns table(result text, hold_id uuid, expires_at timestamptz, tour_id uuid)
language plpgsql
security definer
set search_path to 'public'
as $$
declare v_uid text := auth.uid()::text; w record; h record; v_free integer;
begin
  select * into w from public.waitlists where waitlists.id = p_id and user_id = v_uid for update;
  if not found then raise exception '대기를 찾을 수 없어요.'; end if;
  select * into h from public.seat_holds s where s.waitlist_id = w.id and s.status = 'active' and s.expires_at > now();
  if found then return query select 'ok'::text, h.id, h.expires_at, w.tour_id; return; end if;
  if w.status <> 'notified' or w.expires_at <= now() then
    return query select 'expired'::text, null::uuid, null::timestamptz, w.tour_id; return;
  end if;
  perform 1 from public.tours where tours.id = w.tour_id for update;
  v_free := public.tour_free_seats(w.tour_id, v_uid);
  if v_free < w.party_size then
    -- 먼저 확정한 사람이 가져갔다 → 순번 그대로 대기 복귀
    update public.waitlists set status = 'waiting', expires_at = null, updated_at = now() where waitlists.id = w.id;
    return query select 'full'::text, null::uuid, null::timestamptz, w.tour_id; return;
  end if;
  insert into public.seat_holds (tour_id, user_id, waitlist_id, seats, expires_at)
  values (w.tour_id, v_uid, w.id, w.party_size, greatest(w.expires_at, now() + interval '10 minutes'))
  returning * into h;
  return query select 'ok'::text, h.id, h.expires_at, w.tour_id;
end;
$$;
revoke all on function public.waitlist_claim(uuid) from public, anon;
grant execute on function public.waitlist_claim(uuid) to authenticated;

-- 한 회차 매칭: 남은 자리가 있으면 상위 K명(= min(잔여×2, 5) − 이미 알림 중인 수)에게 동시에 알린다.
create or replace function public.waitlist_match_tour(p_tour uuid)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare t record; v_free integer; v_k integer; v_quiet boolean; w record; v_sent integer := 0; v_kst timestamp;
begin
  select * into t from public.tours where id = p_tour;
  if not found or t.status <> 'open' or t.cancelled_at is not null or t.admin_status is not null or t.start_date <= current_date + 3 then
    update public.seat_releases set processed_at = now() where tour_id = p_tour and processed_at is null;
    return 0;
  end if;
  v_free := public.tour_free_seats(p_tour, null);
  if v_free <= 0 then
    update public.seat_releases set processed_at = now() where tour_id = p_tour and processed_at is null;
    return 0;
  end if;
  -- 조용한 시간(한국 21:00–08:00)에는 08:00으로 미룬다. 출발 D-2 이내는 예외.
  v_kst := now() at time zone 'Asia/Seoul';
  v_quiet := (v_kst::time >= time '21:00' or v_kst::time < time '08:00') and t.start_date > current_date + 2;
  if v_quiet then return 0; end if;
  v_k := greatest(1, least(v_free * 2, 5))
         - (select count(*) from public.waitlists where tour_id = p_tour and status = 'notified' and expires_at > now())::integer;
  for w in
    select * from public.waitlists x
    where x.tour_id = p_tour and x.status = 'waiting' and x.notify_count < 3 and x.party_size <= v_free
      -- 알림 피로 상한: 사용자당 하루 3건, 주 8건
      and (select count(*) from public.notification_outbox o where o.profile_id = x.user_id and o.kind = 'waitlist'
           and o.event_key like 'release:%' and o.created_at > now() - interval '1 day') < 3
      and (select count(*) from public.notification_outbox o where o.profile_id = x.user_id and o.kind = 'waitlist'
           and o.event_key like 'release:%' and o.created_at > now() - interval '7 days') < 8
    order by x.priority_at, x.id
    limit greatest(v_k, 0)
    for update skip locked
  loop
    update public.waitlists set status = 'notified', notified_at = now(), expires_at = now() + interval '30 minutes',
      notify_count = notify_count + 1, updated_at = now()
    where id = w.id;
    perform public.enqueue_notification(w.user_id, 'waitlist', 'release:' || w.id || ':' || (w.notify_count + 1),
      '[올블루] 자리가 났어요 · 30분 안에 확정',
      t.title || ' (' || to_char(t.start_date, 'MM/DD') || ' 출발) ' || v_free || '자리, '
        || to_char(t.base_price, 'FM999,999,999') || '원. 30분 안에 확정해 주세요.',
      '/waitlist/' || w.id || '/claim', w.id);
    v_sent := v_sent + 1;
  end loop;
  update public.seat_releases set processed_at = now() where tour_id = p_tour and processed_at is null;
  return v_sent;
end;
$$;
revoke all on function public.waitlist_match_tour(uuid) from public, anon, authenticated;

-- 1분마다 도는 정리 작업(서버 함수 notify-dispatch가 부른다): 만료·홀드 만료·D-3 마감·리마인더·매칭·항공편 D-30 확인.
create or replace function public.waitlist_tick()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare r record; v_matched integer := 0;
begin
  -- 동시에 두 번 돌지 않게
  if not pg_try_advisory_xact_lock(hashtext('waitlist_tick')) then return jsonb_build_object('skipped', true); end if;

  -- 30분 안에 확정 안 함 → 순번 유지한 채 대기 복귀(EXPIRED는 실패가 아니다)
  update public.waitlists w set status = 'waiting', expires_at = null, updated_at = now()
  where w.status = 'notified' and w.expires_at <= now()
    and not exists (select 1 from public.seat_holds h where h.waitlist_id = w.id and h.status = 'active' and h.expires_at > now());

  -- 결제 안 된 홀드 만료 → 좌석 반환
  for r in update public.seat_holds set status = 'expired'
           where status = 'active' and expires_at <= now() returning * loop
    insert into public.seat_releases (tour_id, seats, reason, idempotency_key)
    values (r.tour_id, r.seats, 'hold_expired', 'hold:' || r.id) on conflict (idempotency_key) do nothing;
    update public.waitlists set status = 'waiting', expires_at = null, updated_at = now()
    where id = r.waitlist_id and status = 'notified';
  end loop;

  -- 출발 D-3 이내 회차의 대기 일괄 종료 + 안내
  for r in select w.*, t.title from public.waitlists w join public.tours t on t.id = w.tour_id
           where w.status in ('waiting', 'notified') and t.start_date <= current_date + 3 loop
    update public.waitlists set status = 'closed', updated_at = now() where id = r.id;
    perform public.enqueue_notification(r.user_id, 'waitlist', 'close:' || r.tour_id, '[올블루] 이번 회차 대기가 마감됐어요',
      r.title || ' 대기가 마감됐어요. 다음 회차는 투어 목록에서 확인해 주세요.', '/search', r.id);
  end loop;

  -- 만료 5분 전 리마인더 1회
  for r in select w.* from public.waitlists w
           where w.status = 'notified' and w.expires_at > now() and w.expires_at <= now() + interval '5 minutes'
             and not exists (select 1 from public.seat_holds h where h.waitlist_id = w.id and h.status = 'active') loop
    perform public.enqueue_notification(r.user_id, 'waitlist', 'reminder:' || r.id || ':' || r.notify_count,
      '[올블루] 확정까지 5분 남았어요', '지금 확정하지 않으면 다음 대기자에게 넘어가요. 순번은 그대로 유지됩니다.',
      '/waitlist/' || r.id || '/claim', r.id);
  end loop;

  -- 대기자가 있는 회차마다 매칭
  for r in select distinct tour_id from public.waitlists where status = 'waiting' loop
    v_matched := v_matched + public.waitlist_match_tour(r.tour_id);
  end loop;
  update public.seat_releases s set processed_at = now()
  where processed_at is null and not exists (select 1 from public.waitlists w where w.tour_id = s.tour_id and w.status = 'waiting');

  -- 항공편 D-30 확인 요청(관리자 + 담당 강사)
  for r in select t.id, t.title, t.start_date, i.profile_id
           from public.tours t left join public.instructors i on i.id = t.instructor_id
           where t.start_date = current_date + 30 and t.status = 'open'
             and exists (select 1 from public.tour_flights f where f.tour_id = t.id) loop
    if r.profile_id is not null then
      perform public.enqueue_notification(r.profile_id, 'admin', 'verify:' || r.id || ':' || r.start_date,
        '[올블루] 항공편을 확인해 주세요', r.title || ' 출발 30일 전이에요. 항공사에서 시간이 바뀌지 않았는지 확인해 주세요.',
        '/instructor/tours/' || r.id || '/edit', null);
    end if;
  end loop;

  return jsonb_build_object('matched', v_matched);
end;
$$;
revoke all on function public.waitlist_tick() from public, anon, authenticated;
grant execute on function public.waitlist_tick() to service_role;

-- 관리자 도구
create or replace function public.admin_waitlist_notify(p_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare w record; t record;
begin
  if not public.is_admin() then raise exception '관리자만 할 수 있어요.'; end if;
  select * into w from public.waitlists where id = p_id and status in ('waiting', 'notified');
  if not found then raise exception '알림을 보낼 수 없는 대기예요.'; end if;
  select * into t from public.tours where id = w.tour_id;
  update public.waitlists set status = 'notified', notified_at = now(), expires_at = now() + interval '30 minutes',
    notify_count = notify_count + 1, updated_at = now() where id = p_id;
  perform public.enqueue_notification(w.user_id, 'waitlist', 'manual:' || w.id || ':' || extract(epoch from now())::bigint,
    '[올블루] 자리가 났어요 · 30분 안에 확정',
    t.title || ' (' || to_char(t.start_date, 'MM/DD') || ' 출발) 자리가 났어요. 30분 안에 확정해 주세요.',
    '/waitlist/' || w.id || '/claim', w.id);
end;
$$;
grant execute on function public.admin_waitlist_notify(uuid) to authenticated;

create or replace function public.admin_waitlist_close(p_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if not public.is_admin() then raise exception '관리자만 할 수 있어요.'; end if;
  update public.waitlists set status = 'closed', updated_at = now() where id = p_id and status in ('waiting', 'notified');
end;
$$;
grant execute on function public.admin_waitlist_close(uuid) to authenticated;

create or replace function public.admin_release_seats(p_tour uuid, p_seats integer)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if not public.is_admin() then raise exception '관리자만 할 수 있어요.'; end if;
  insert into public.seat_releases (tour_id, seats, reason, idempotency_key)
  values (p_tour, greatest(p_seats, 1), 'manual', 'manual:' || p_tour || ':' || extract(epoch from clock_timestamp()));
  perform public.waitlist_match_tour(p_tour);
end;
$$;
grant execute on function public.admin_release_seats(uuid, integer) to authenticated;

-- 관리자 표: 회차별 대기·전환율·알림 실패
create or replace function public.admin_waitlist_summary()
returns table(tour_id uuid, title text, start_date date, free_seats integer, waiting integer, notified integer,
              converted integer, total integer, failed_notifications integer)
language sql
stable
security definer
set search_path to 'public'
as $$
  select t.id, t.title, t.start_date, public.tour_free_seats(t.id, null),
         count(*) filter (where w.status = 'waiting')::integer,
         count(*) filter (where w.status = 'notified')::integer,
         count(*) filter (where w.status = 'converted')::integer,
         count(*)::integer,
         (select count(*) from public.notification_outbox o join public.waitlists w2 on w2.id = o.waitlist_id
          where w2.tour_id = t.id and o.status = 'failed')::integer
  from public.waitlists w join public.tours t on t.id = w.tour_id
  where public.is_admin()
  group by t.id
  order by count(*) filter (where w.status in ('waiting', 'notified')) desc, t.start_date;
$$;
grant execute on function public.admin_waitlist_summary() to authenticated;

create or replace function public.admin_waitlist_rows(p_tour uuid)
returns table(id uuid, user_id text, name text, status text, "position" integer, joined_at timestamptz,
              notify_count smallint, notified_at timestamptz, expires_at timestamptz, last_result text, last_error text)
language sql
stable
security definer
set search_path to 'public'
as $$
  select w.id, w.user_id, p.name, w.status,
         case when w.status in ('waiting', 'notified') then public.waitlist_position(w.id) end,
         w.joined_at, w.notify_count, w.notified_at, w.expires_at, o.status, o.last_error
  from public.waitlists w
  left join public.profiles p on p.id::text = w.user_id
  left join lateral (select status, last_error from public.notification_outbox o
                     where o.waitlist_id = w.id order by created_at desc limit 1) o on true
  where w.tour_id = p_tour and public.is_admin()
  order by (w.status in ('waiting', 'notified')) desc, w.priority_at, w.id;
$$;
grant execute on function public.admin_waitlist_rows(uuid) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 2. 시즌 캘린더
-- ─────────────────────────────────────────────────────────────
create table if not exists public.destinations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  country_code text not null check (country_code ~ '^[A-Z]{2}$'),
  country_ko text not null,
  region text,
  name_ko text not null,
  name_en text,
  lat numeric(9, 6),
  lng numeric(9, 6),
  timezone text,
  product_type text not null default 'DAYBOAT' check (product_type in ('DAYBOAT', 'LIVEABOARD', 'RESORT')),
  match_keywords text[] not null default '{}',
  is_active boolean not null default true,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now()
);
alter table public.destinations enable row level security;
revoke all on public.destinations from anon, authenticated;
grant select on public.destinations to anon, authenticated;
grant insert, update, delete on public.destinations to authenticated;
drop policy if exists destinations_read on public.destinations;
create policy destinations_read on public.destinations for select using (is_active or public.is_admin());
drop policy if exists destinations_admin on public.destinations;
create policy destinations_admin on public.destinations for all using (public.is_admin()) with check (public.is_admin());

create table if not exists public.season_calendar (
  id uuid primary key default gen_random_uuid(),
  destination_id uuid not null references public.destinations(id) on delete cascade,
  month smallint not null check (month between 1 and 12),
  dive_quality smallint check (dive_quality between 1 and 5),
  water_temp_min numeric(3, 1),
  water_temp_max numeric(3, 1),
  visibility_min smallint,
  visibility_max smallint,
  best_for text,
  headline text check (char_length(headline) <= 80),
  caution text check (char_length(caution) <= 120),
  note text,
  confidence text not null default 'ROUGH' check (confidence in ('OFFICIAL', 'OPERATOR', 'ROUGH')),
  data_source text,
  verified_at date,
  updated_by text,
  updated_at timestamptz not null default now(),
  unique (destination_id, month)
);
alter table public.season_calendar enable row level security;
revoke all on public.season_calendar from anon, authenticated;
grant select on public.season_calendar to anon, authenticated;
drop policy if exists season_calendar_read on public.season_calendar;
-- 검증 2년이 지난 칸은 공개 화면에서 숨긴다(관리자는 보임).
create policy season_calendar_read on public.season_calendar for select
  using (public.is_admin() or (verified_at is not null and verified_at > current_date - interval '2 years'));

-- 12개월 일괄 저장(한 번에). rows = [{month, dive_quality, water_temp_min, ...}]
create or replace function public.admin_season_save(p_destination uuid, p_rows jsonb)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception '관리자만 할 수 있어요.'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    insert into public.season_calendar as s (destination_id, month, dive_quality, water_temp_min, water_temp_max,
      visibility_min, visibility_max, best_for, headline, caution, note, confidence, data_source, verified_at, updated_by, updated_at)
    values (p_destination, (r->>'month')::smallint, nullif(r->>'dive_quality', '')::smallint,
      nullif(r->>'water_temp_min', '')::numeric, nullif(r->>'water_temp_max', '')::numeric,
      nullif(r->>'visibility_min', '')::smallint, nullif(r->>'visibility_max', '')::smallint,
      nullif(trim(r->>'best_for'), ''), nullif(trim(r->>'headline'), ''), nullif(trim(r->>'caution'), ''), nullif(trim(r->>'note'), ''),
      coalesce(nullif(r->>'confidence', ''), 'ROUGH'), nullif(trim(r->>'data_source'), ''),
      coalesce(nullif(r->>'verified_at', '')::date, current_date), auth.uid()::text, now())
    on conflict (destination_id, month) do update set
      dive_quality = excluded.dive_quality, water_temp_min = excluded.water_temp_min, water_temp_max = excluded.water_temp_max,
      visibility_min = excluded.visibility_min, visibility_max = excluded.visibility_max, best_for = excluded.best_for,
      headline = excluded.headline, caution = excluded.caution, note = excluded.note, confidence = excluded.confidence,
      data_source = excluded.data_source, verified_at = excluded.verified_at, updated_by = excluded.updated_by, updated_at = now();
  end loop;
end;
$$;
grant execute on function public.admin_season_save(uuid, jsonb) to authenticated;

-- 검토 완료: 값은 그대로, 검증일만 오늘로
create or replace function public.admin_season_verify(p_destination uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if not public.is_admin() then raise exception '관리자만 할 수 있어요.'; end if;
  update public.season_calendar set verified_at = current_date, updated_by = auth.uid()::text, updated_at = now()
  where destination_id = p_destination and dive_quality is not null;
end;
$$;
grant execute on function public.admin_season_verify(uuid) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 3. 강사 항공편
-- ─────────────────────────────────────────────────────────────
create table if not exists public.tour_flights (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references public.tours(id) on delete cascade,
  instructor_id text,
  direction text not null check (direction in ('OUTBOUND', 'INBOUND')),
  airline_code text not null check (airline_code ~ '^[A-Z0-9]{2}$'),
  airline_name text,
  flight_no text not null check (flight_no ~ '^[A-Z0-9]{2}[0-9]{1,4}$'),
  dep_airport text not null check (dep_airport ~ '^[A-Z]{3}$'),
  arr_airport text not null check (arr_airport ~ '^[A-Z]{3}$'),
  dep_at timestamptz not null,
  dep_tz text not null,
  arr_at timestamptz not null,
  arr_tz text not null,
  cabin text check (cabin in ('ECONOMY', 'PREMIUM', 'BUSINESS')),
  terminal_dep text,
  terminal_arr text,
  pickup_buffer_min smallint not null default 60 check (pickup_buffer_min between 0 and 600),
  status text not null default 'SCHEDULED' check (status in ('SCHEDULED', 'CHANGED', 'CANCELLED')),
  changed_at timestamptz,
  last_verified_at date,
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (arr_at > dep_at)
);
create unique index if not exists tour_flights_uq on public.tour_flights (tour_id, coalesce(instructor_id, ''), direction);
alter table public.tour_flights enable row level security;
revoke all on public.tour_flights from anon, authenticated;
grant select on public.tour_flights to anon, authenticated;
grant insert, update, delete on public.tour_flights to authenticated;
drop policy if exists tour_flights_read on public.tour_flights;
create policy tour_flights_read on public.tour_flights for select using (true);
drop policy if exists tour_flights_write on public.tour_flights;
create policy tour_flights_write on public.tour_flights for all
  using (public.is_admin() or exists (select 1 from public.tours t join public.instructors i on i.id = t.instructor_id
                                      where t.id = tour_flights.tour_id and i.profile_id = auth.uid()::text))
  with check (public.is_admin() or exists (select 1 from public.tours t join public.instructors i on i.id = t.instructor_id
                                           where t.id = tour_flights.tour_id and i.profile_id = auth.uid()::text));

-- 편명·시각이 바뀌면 CHANGED로 표시하고, 취소·변경 시 예약자에게 1회 알린다.
create or replace function public.tour_flights_on_change()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare b record; v_title text; v_cancel boolean;
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    if new.status = 'SCHEDULED' and old.status = 'SCHEDULED'
       and (new.flight_no, new.dep_airport, new.arr_airport, new.dep_at, new.arr_at)
           is distinct from (old.flight_no, old.dep_airport, old.arr_airport, old.dep_at, old.arr_at) then
      new.status := 'CHANGED';
    end if;
    if new.status in ('CHANGED', 'CANCELLED') and
       (new.status is distinct from old.status
        or (new.flight_no, new.dep_at, new.arr_at) is distinct from (old.flight_no, old.dep_at, old.arr_at)) then
      new.changed_at := now();
      v_cancel := new.status = 'CANCELLED';
      select title into v_title from public.tours where id = new.tour_id;
      for b in select distinct diver_id from public.bookings where tour_id = new.tour_id and status <> 'cancelled' loop
        perform public.enqueue_notification(b.diver_id, 'flight',
          'flight_changed:' || new.id || ':' || extract(epoch from new.changed_at)::bigint,
          case when v_cancel then '[올블루] 강사 항공편이 취소됐어요' else '[올블루] 강사 항공편이 바뀌었어요' end,
          v_title || ' — ' || case when v_cancel then '항공편이 취소됐어요. 출발 전에 문의해 주세요.'
                                   else new.flight_no || ' 일정이 바뀌었어요. 출발 전 확인해 주세요.' end,
          '/tour/' || new.tour_id, null);
      end loop;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists tour_flights_on_change_trg on public.tour_flights;
create trigger tour_flights_on_change_trg
  before insert or update on public.tour_flights
  for each row execute function public.tour_flights_on_change();

-- 관리자: 항공편이 없는 예정 투어
create or replace function public.admin_flights_missing()
returns table(tour_id uuid, title text, start_date date, instructor_id text)
language sql
stable
security definer
set search_path to 'public'
as $$
  select t.id, t.title, t.start_date, t.instructor_id from public.tours t
  where public.is_admin() and t.status = 'open' and t.cancelled_at is null and t.start_date >= current_date
    and not exists (select 1 from public.tour_flights f where f.tour_id = t.id)
  order by t.start_date;
$$;
grant execute on function public.admin_flights_missing() to authenticated;
