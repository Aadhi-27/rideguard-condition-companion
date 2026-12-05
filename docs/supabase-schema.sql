-- RideGuard Condition Companion — Supabase Database Schema & RLS Policies
-- Apply this script in your Supabase SQL Editor (Dashboard -> SQL Editor)
-- or via Lovable database schema migration.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  phone text not null default '',
  vehicle_model text not null default '125cc Scooter',
  vehicle_number text not null default '',
  emergency_contact text not null default '',
  biometric_enabled boolean not null default false,
  face_reference_image text,
  face_verified_at timestamptz,
  nearby_sharing_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles
  for select
  using (auth.uid() = id);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles
  for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles
  for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Registered WebAuthn / Platform Biometric Credentials (Fingerprint, Windows Hello, Face ID)
create table if not exists public.webauthn_credentials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  credential_id text not null unique,
  public_key_spki text not null,
  algorithm integer not null default -7,
  counter bigint not null default 0,
  transports text[] not null default '{}',
  device_name text not null default 'Device biometrics',
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create index if not exists idx_webauthn_credentials_user_id on public.webauthn_credentials(user_id);
create index if not exists idx_webauthn_credentials_email on public.webauthn_credentials(lower(email));

alter table public.webauthn_credentials enable row level security;

drop policy if exists "Users can view own biometric credentials" on public.webauthn_credentials;
create policy "Users can view own biometric credentials"
  on public.webauthn_credentials
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can delete own biometric credentials" on public.webauthn_credentials;
create policy "Users can delete own biometric credentials"
  on public.webauthn_credentials
  for delete
  using (auth.uid() = user_id);

-- Automatic profile provisioning trigger when a new Supabase auth user signs up
create or replace function public.handle_new_rider_profile()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (
    id,
    email,
    full_name,
    phone,
    vehicle_model,
    vehicle_number,
    emergency_contact,
    updated_at
  )
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.raw_user_meta_data->>'vehicle_model', '125cc Scooter'),
    coalesce(new.raw_user_meta_data->>'vehicle_number', ''),
    coalesce(new.raw_user_meta_data->>'emergency_contact', ''),
    now()
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_rider_profile on auth.users;
create trigger on_auth_user_created_rider_profile
  after insert on auth.users
  for each row execute procedure public.handle_new_rider_profile();
