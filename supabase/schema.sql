create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null,
  role text not null check (role in ('elder','caregiver','admin')),
  phone_number text unique,
  line_user_id text,                       -- ใช้ส่งแจ้งเตือนผ่าน LINE
  created_at timestamptz default now()
);
create table caregiver_links (
  id uuid primary key default gen_random_uuid(),
  elder_id uuid not null references profiles on delete cascade,
  caregiver_id uuid not null references profiles on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  unique (elder_id, caregiver_id)
);
create table health_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  systolic int, diastolic int, blood_sugar numeric, weight numeric, notes text,
  is_abnormal boolean default false,
  recorded_at timestamptz default now()
);
create table medications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  medicine_name text not null, dosage text, times text[] default '{}', is_active boolean default true
);
create table appointments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  hospital_name text, doctor_name text, appointment_date timestamptz not null, notes text
);
create table ai_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  summary_text text not null, generated_at timestamptz default now()
);

-- สร้าง profile อัตโนมัติเมื่อสมัครสมาชิก
create function handle_new_user() returns trigger language plpgsql security definer as $$
begin
  insert into profiles (id, full_name, role, phone_number)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'role', new.raw_user_meta_data->>'phone');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- ผู้ดูแลที่ได้รับอนุมัติแล้วดูข้อมูลผู้สูงอายุได้
create function can_view(target uuid) returns boolean language sql stable security definer as $$
  select auth.uid() = target or exists (
    select 1 from caregiver_links where elder_id = target and caregiver_id = auth.uid() and status = 'accepted');
$$;
-- ผู้สูงอายุเห็นโปรไฟล์ผู้ดูแลที่ผูกกัน (เพื่อส่ง LINE)
create function linked_caregiver(target uuid) returns boolean language sql stable security definer as $$
  select exists (select 1 from caregiver_links where caregiver_id = target and elder_id = auth.uid() and status = 'accepted');
$$;
-- ผู้ดูแลขอเชื่อมต่อด้วยเบอร์โทรผู้สูงอายุ
create function request_link(elder_phone text) returns void language plpgsql security definer as $$
declare eid uuid;
begin
  select id into eid from profiles where phone_number = elder_phone and role = 'elder';
  if eid is null then raise exception 'ไม่พบผู้สูงอายุที่ใช้เบอร์นี้'; end if;
  insert into caregiver_links (elder_id, caregiver_id) values (eid, auth.uid()) on conflict do nothing;
end $$;

alter table profiles enable row level security;
alter table caregiver_links enable row level security;
alter table health_records enable row level security;
alter table medications enable row level security;
alter table appointments enable row level security;
alter table ai_reports enable row level security;

create policy "profile read" on profiles for select using (can_view(id) or linked_caregiver(id));
create policy "profile update own" on profiles for update using (auth.uid() = id);
create policy "link read" on caregiver_links for select using (auth.uid() in (elder_id, caregiver_id));
create policy "elder accepts" on caregiver_links for update using (auth.uid() = elder_id);
create policy "records read" on health_records for select using (can_view(user_id));
create policy "records write" on health_records for insert with check (auth.uid() = user_id);
create policy "meds read" on medications for select using (can_view(user_id));
create policy "meds write" on medications for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "appt read" on appointments for select using (can_view(user_id));
create policy "appt write" on appointments for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "ai read" on ai_reports for select using (can_view(user_id));
