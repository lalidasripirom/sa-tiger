-- SA-TIGER: โครงสร้างฐานข้อมูล (รันใน Supabase SQL Editor ครั้งเดียว)
create table public.admins (user_id uuid primary key references auth.users(id) on delete cascade);

create table public.store_docs (
  id text primary key check (id in ('public','private')),
  doc jsonb not null default '{}'::jsonb,
  rev integer not null default 0,
  updated timestamptz not null default now()
);
insert into public.store_docs(id) values ('public'),('private');

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  no text not null unique,
  token text not null check (length(token) >= 40),
  idem text not null unique,                      -- กันสั่งซ้ำจากการกดหลายครั้ง
  method text not null check (method in ('promptpay','card','bank')),
  status text not null default 'pending' check (status in ('pending','paid','prepress','printing','packing','shipped','done','cancelled','refunded')),
  pay text not null default 'pending' check (pay in ('pending','successful','failed','expired','refunded')),
  amount integer not null check (amount > 0),      -- สตางค์
  currency text not null default 'THB' check (currency = 'THB'),
  charge_id text unique,
  charge_claimed boolean not null default false,   -- กันเรียกเก็บเงินซ้ำ
  stock_taken boolean not null default false,
  slip_path text,
  data jsonb not null,                             -- ลูกค้า รายการ แบบที่ยืนยัน และยอดเงิน ณ เวลาสั่ง
  created timestamptz not null default now()
);
create index on public.orders (created desc);

create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.admins where user_id = (select auth.uid())) $$;

alter table public.admins enable row level security;
alter table public.store_docs enable row level security;
alter table public.orders enable row level security;
create policy "read public store" on public.store_docs for select using (id = 'public');
create policy "admin read store" on public.store_docs for select to authenticated using (public.is_admin());
create policy "admin update store" on public.store_docs for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin read orders" on public.orders for select to authenticated using (public.is_admin());
-- ไม่มี policy เขียน orders: ทุกการเขียนต้องผ่าน Edge Function เท่านั้น

-- ปรับสถานะชำระเงินแบบ atomic คืน true เฉพาะครั้งแรกที่ชำระสำเร็จ จึงส่งอีเมลและตัดสต็อกครั้งเดียว
create function public.settle_order(p_no text, p_charge text, p_pay text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare o public.orders; d jsonb; it jsonb; k integer; n integer;
begin
  select * into o from public.orders where no = p_no for update;
  if not found then raise exception 'order not found'; end if;
  if p_charge is not null and o.charge_id is not null and o.charge_id <> p_charge then raise exception 'charge mismatch'; end if;
  if o.pay in ('successful','refunded') then return false; end if;
  if p_pay not in ('successful','failed','expired') then return false; end if;
  update public.orders set pay = p_pay, charge_id = coalesce(charge_id, p_charge),
    status = case when p_pay = 'successful' then 'paid' else status end,
    stock_taken = (p_pay = 'successful') where id = o.id;
  if p_pay <> 'successful' then return false; end if;
  select doc into d from public.store_docs where id = 'public' for update;
  if jsonb_typeof(d->'designs') = 'array' then
    for it in select * from jsonb_array_elements(o.data->'items') loop
      for k in 0 .. jsonb_array_length(d->'designs') - 1 loop
        if d->'designs'->k->>'code' = it->>'code' and jsonb_typeof(d->'designs'->k->'stock') = 'number' then
          n := greatest(0, (d->'designs'->k->>'stock')::integer - (it->>'qty')::integer);
          d := jsonb_set(d, array['designs', k::text, 'stock'], to_jsonb(n));
        end if;
      end loop;
    end loop;
    update public.store_docs set doc = d, rev = rev + 1, updated = now() where id = 'public' and doc is distinct from d;
  end if;
  return true;
end $$;
revoke execute on function public.settle_order(text, text, text) from public, anon, authenticated;
grant execute on function public.settle_order(text, text, text) to service_role;
