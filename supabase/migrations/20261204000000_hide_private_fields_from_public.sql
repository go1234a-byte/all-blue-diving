-- 보안 점검(2026-12-04): 로그인 없이 보이던 민감 정보 닫기.
-- 1) 쿠폰 목록 전체 → 관리자만. 손님은 입력한 코드 하나만 lookup_coupon 으로 확인.
-- 2) 강사 서명 이미지 → instructors(누구나 조회)에서 instructor_signatures(본인·관리자만)로 옮긴다.
--    이미 깔린 옛 앱은 계속 instructors.signature_data_url 에 쓰므로, 트리거가 받아서 옮기고 원래 칸은 비운다.
--    서류 파일 위치는 그대로 둔다: 보관함(instructor-documents)이 잠겨 있어 위치만으로는 못 열고,
--    DB 안 확인 함수 4곳이 그 칸을 읽어서 옮기면 깨질 위험이 더 크다.
-- 3) 지워진 리뷰 → 작성자·해당 강사·관리자만.

-- 1) 쿠폰
drop policy if exists coupons_select_public on public.coupons;
create policy coupons_select_admin on public.coupons for select using (public.is_admin());

create or replace function public.lookup_coupon(p_code text)
returns setof public.coupons
language sql stable security definer set search_path = public
as $$
  select * from public.coupons where code = upper(btrim(p_code)) limit 1;
$$;
revoke all on function public.lookup_coupon(text) from public;
grant execute on function public.lookup_coupon(text) to anon, authenticated;

-- 2) 강사 서명
create table if not exists public.instructor_signatures (
  instructor_id text primary key
    references public.instructors(id) on delete cascade deferrable initially deferred,
  signature_data_url text not null,
  updated_at timestamptz not null default now()
);
alter table public.instructor_signatures enable row level security;
create policy instructor_signatures_select_own_or_admin on public.instructor_signatures
  for select using (public.is_admin() or public.owns_instructor(instructor_id));
-- 쓰기는 아래 트리거(security definer)만 한다.

create or replace function public.move_instructor_signature()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if coalesce(new.signature_data_url, '') <> '' then
    insert into public.instructor_signatures (instructor_id, signature_data_url)
    values (new.id, new.signature_data_url)
    on conflict (instructor_id) do update
      set signature_data_url = excluded.signature_data_url, updated_at = now();
  end if;
  new.signature_data_url := null;
  return new;
end;
$$;
revoke all on function public.move_instructor_signature() from public, anon, authenticated;

drop trigger if exists move_instructor_signature_trg on public.instructors;
create trigger move_instructor_signature_trg
  before insert or update of signature_data_url on public.instructors
  for each row execute function public.move_instructor_signature();

-- 기존 서명 옮기기 (update 가 트리거를 거치며 옮기고 비운다)
update public.instructors set signature_data_url = signature_data_url
where coalesce(signature_data_url, '') <> '';

-- 3) 지워진 리뷰
drop policy if exists reviews_public_select on public.reviews;
create policy reviews_public_select on public.reviews for select using (
  not coalesce(deleted, false)
  or diver_id = (auth.uid())::text
  or (instructor_id is not null and public.owns_instructor(instructor_id))
  or public.is_admin()
);

-- 4) 투어 서약 서명: 저장만 하고 화면엔 안 쓰므로, 강사 서명과 같은 방식으로 잠긴 표로 옮긴다.
create table if not exists public.tour_pledge_signatures (
  tour_id uuid primary key
    references public.tours(id) on delete cascade deferrable initially deferred,
  signature_data_url text not null,
  updated_at timestamptz not null default now()
);
alter table public.tour_pledge_signatures enable row level security;
create policy tour_pledge_signatures_select_own_or_admin on public.tour_pledge_signatures
  for select using (public.is_admin() or public.owns_tour(tour_id));

create or replace function public.move_tour_pledge_signature()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if coalesce(new.pledge_signature_data_url, '') <> '' then
    insert into public.tour_pledge_signatures (tour_id, signature_data_url)
    values (new.id, new.pledge_signature_data_url)
    on conflict (tour_id) do update
      set signature_data_url = excluded.signature_data_url, updated_at = now();
  end if;
  new.pledge_signature_data_url := null;
  return new;
end;
$$;
revoke all on function public.move_tour_pledge_signature() from public, anon, authenticated;

drop trigger if exists move_tour_pledge_signature_trg on public.tours;
create trigger move_tour_pledge_signature_trg
  before insert or update of pledge_signature_data_url on public.tours
  for each row execute function public.move_tour_pledge_signature();

update public.tours set pledge_signature_data_url = pledge_signature_data_url
where coalesce(pledge_signature_data_url, '') <> '';

-- 5) 회원 목록 묶음: 계좌·통장·신분증은 "예약받은 투어 강사"에게까지 열려 있었다 → 본인·관리자만.
--    연락처·비상연락처·보험은 투어 안전 때문에 강사에게 그대로 보인다.
create or replace view public.profiles_directory as
 SELECT id, role, name, status, created_at,
    CASE WHEN is_tour_companion_of((id)::text) THEN birth_date ELSE NULL::date END AS birth_date,
    CASE WHEN is_tour_companion_of((id)::text) THEN c_card_agency ELSE NULL::text END AS c_card_agency,
    CASE WHEN is_tour_companion_of((id)::text) THEN log_count ELSE NULL::integer END AS log_count,
    CASE WHEN is_profile_staff_for((id)::text) THEN phone ELSE NULL::text END AS phone,
    CASE WHEN is_profile_staff_for((id)::text) THEN gender ELSE NULL::text END AS gender,
    CASE WHEN is_profile_staff_for((id)::text) THEN snoring ELSE NULL::boolean END AS snoring,
    CASE WHEN is_profile_staff_for((id)::text) THEN smoking ELSE NULL::boolean END AS smoking,
    CASE WHEN is_profile_staff_for((id)::text) THEN c_card_number ELSE NULL::text END AS c_card_number,
    CASE WHEN is_profile_staff_for((id)::text) THEN emergency_contact_name ELSE NULL::text END AS emergency_contact_name,
    CASE WHEN is_profile_staff_for((id)::text) THEN emergency_contact_phone ELSE NULL::text END AS emergency_contact_phone,
    CASE WHEN is_profile_staff_for((id)::text) THEN insurance_info ELSE NULL::text END AS insurance_info,
    CASE WHEN (auth.uid() = id OR is_admin()) THEN bank_name ELSE NULL::text END AS bank_name,
    CASE WHEN (auth.uid() = id OR is_admin()) THEN account_holder ELSE NULL::text END AS account_holder,
    CASE WHEN (auth.uid() = id OR is_admin()) THEN account_number ELSE NULL::text END AS account_number,
    CASE WHEN (auth.uid() = id OR is_admin()) THEN bankbook_file_name ELSE NULL::text END AS bankbook_file_name,
    CASE WHEN (auth.uid() = id OR is_admin()) THEN bankbook_path ELSE NULL::text END AS bankbook_path,
    CASE WHEN (auth.uid() = id OR is_admin()) THEN id_document_path ELSE NULL::text END AS id_document_path,
    avatar_url, bio,
    CASE WHEN is_profile_staff_for((id)::text) THEN c_card_photo_path ELSE NULL::text END AS c_card_photo_path
   FROM profiles p
  WHERE (deleted_at IS NULL);
