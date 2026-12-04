-- 새 투어 알림: 시즌 캘린더 목적지를 구독해 두면, 그 목적지에 맞는 투어가 모집을 시작할 때 앱 알림·이메일을 보낸다.
-- 목적지 맞추기는 화면의 matchDestination 과 같은 규칙(이름·match_keywords 가 "제목 나라 사이트" 안에 들어 있는가).
-- 보내기는 기존 notification_outbox → notify-dispatch(1분마다) 를 그대로 쓴다.

create table if not exists public.destination_alerts (
  profile_id text not null default (auth.uid())::text,
  destination_id uuid not null references public.destinations(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profile_id, destination_id)
);
alter table public.destination_alerts enable row level security;
create policy destination_alerts_own on public.destination_alerts
  for all using (profile_id = (auth.uid())::text) with check (profile_id = (auth.uid())::text);
grant select, insert, delete on public.destination_alerts to authenticated;

alter table public.notification_outbox drop constraint if exists notification_outbox_kind_check;
alter table public.notification_outbox add constraint notification_outbox_kind_check
  check (kind = any (array['waitlist', 'flight', 'admin', 'tour_alert']));

create or replace function public.notify_destination_alerts()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  txt text := lower(concat_ws(' ', new.title, new.country, new.site));
  r record;
begin
  if new.status <> 'open' or new.admin_status is not null
     or new.title like '%(샘플%' or new.start_date < current_date then
    return new;
  end if;
  -- 같은 투어는 사람당 한 번만(event_key 중복은 enqueue_notification 이 버린다)
  for r in
    select distinct a.profile_id, d.name_ko
    from public.destination_alerts a
    join public.destinations d on d.id = a.destination_id and d.is_active
    where exists (
      select 1 from unnest(array[d.name_ko] || coalesce(d.match_keywords, '{}')) k
      where coalesce(k, '') <> '' and position(lower(k) in txt) > 0
    )
  loop
    perform public.enqueue_notification(
      r.profile_id, 'tour_alert', 'new_tour:' || new.id,
      '새 ' || r.name_ko || ' 투어가 열렸어요',
      new.title || ' · ' || to_char(new.start_date, 'FMMM"월" FMDD"일"') || ' 출발',
      '/tour/' || new.id, null);
  end loop;
  return new;
end;
$$;
revoke all on function public.notify_destination_alerts() from public, anon, authenticated;

drop trigger if exists notify_destination_alerts_trg on public.tours;
create trigger notify_destination_alerts_trg
  after insert or update of status, admin_status on public.tours
  for each row execute function public.notify_destination_alerts();
