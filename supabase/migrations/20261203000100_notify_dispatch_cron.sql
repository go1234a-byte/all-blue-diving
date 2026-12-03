-- 1분마다 notify-dispatch 서버 함수를 부른다(대기 정리 + 알림 발송). 함수는 공개 호출이라 키를 넣지 않는다.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule('notify-dispatch') where exists (select 1 from cron.job where jobname = 'notify-dispatch');
select cron.schedule('notify-dispatch', '* * * * *',
  $$select net.http_post(url := 'https://fffslvvligcpadkcyzvo.supabase.co/functions/v1/notify-dispatch',
                         headers := '{"Content-Type":"application/json"}'::jsonb, body := '{}'::jsonb)$$);
