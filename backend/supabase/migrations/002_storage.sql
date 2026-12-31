-- ที่เก็บสลิปโอนเงินแบบส่วนตัว เปิดอ่านได้เฉพาะผู้ดูแล
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('slips', 'slips', false, 3145728, array['image/jpeg','image/png']);
create policy "admin read slips" on storage.objects for select to authenticated using (bucket_id = 'slips' and public.is_admin());
