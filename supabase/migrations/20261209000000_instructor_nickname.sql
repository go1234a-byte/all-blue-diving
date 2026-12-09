-- 강사 이름 앞에 붙는 닉네임 (예: "ALEX 김진태 강사"). 비워 두면 실명만 보인다.
alter table public.instructors
  add column if not exists nickname text
  check (nickname is null or char_length(nickname) <= 20);
