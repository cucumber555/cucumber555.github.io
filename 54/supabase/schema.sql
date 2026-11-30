-- Run in Supabase SQL editor. Do not expose service-role keys in website files.
create extension if not exists pgcrypto;
create table if not exists public.class_profiles(
 id uuid primary key references auth.users(id) on delete cascade,
 username text unique not null, display_name text not null,
 avatar_url text, role text not null default 'student' check(role in ('student','teacher','owner','test')),
 created_at timestamptz not null default now()
);
create table if not exists public.class_rooms(
 room_code text primary key, name text not null default '김밥반 보드',
 owner_id uuid not null references auth.users(id), description text default '',
 capacity int not null default 30 check(capacity between 2 and 100),
 password_hash text, created_at timestamptz default now()
);
create table if not exists public.class_room_members(
 room_code text references public.class_rooms(room_code) on delete cascade,
 user_id uuid references auth.users(id) on delete cascade,
 joined_at timestamptz default now(), primary key(room_code,user_id)
);
create table if not exists public.class_posts(
 id uuid primary key default gen_random_uuid(), room_code text references public.class_rooms(room_code) on delete cascade,
 user_id uuid references auth.users(id) on delete cascade,
 body text not null default '', attachments jsonb not null default '[]',
 pinned boolean not null default false, created_at timestamptz default now(), updated_at timestamptz default now()
);
create table if not exists public.class_likes(
 post_id uuid references public.class_posts(id) on delete cascade,
 user_id uuid references auth.users(id) on delete cascade, created_at timestamptz default now(),
 primary key(post_id,user_id)
);
create table if not exists public.class_comments(
 id uuid primary key default gen_random_uuid(), post_id uuid references public.class_posts(id) on delete cascade,
 user_id uuid references auth.users(id) on delete cascade, body text not null check(length(body)<=2000), created_at timestamptz default now()
);
create or replace function public.my_username() returns text language sql stable security definer set search_path=public as $$
 select username from class_profiles where id=auth.uid()
$$;
create or replace function public.my_role() returns text language sql stable security definer set search_path=public as $$
 select role from class_profiles where id=auth.uid()
$$;
create or replace function public.create_class_room() returns json language plpgsql security definer set search_path=public as $$
declare u uuid:=auth.uid(); r text; begin
 if u is null or public.my_role() not in ('teacher','owner','test') then raise exception 'not authorized'; end if;
 loop r:='a'||substr(encode(gen_random_bytes(5),'hex'),1,8); exit when not exists(select 1 from class_rooms where room_code=r); end loop;
 insert into class_rooms(room_code,owner_id) values(r,u);
 insert into class_room_members(room_code,user_id) values(r,u);
 return json_build_object('room_code',r);
end $$;
create or replace function public.join_class_room(p_code text,p_password text default '') returns boolean language plpgsql security definer set search_path=public as $$
declare r class_rooms; n int; begin
 if auth.uid() is null then raise exception 'login required'; end if;
 select * into r from class_rooms where room_code=p_code; if not found then raise exception 'room missing'; end if;
 if r.password_hash is not null and r.password_hash<>p_password then raise exception 'wrong password'; end if;
 select count(*) into n from class_room_members where room_code=p_code;
 if n>=r.capacity and not exists(select 1 from class_room_members where room_code=p_code and user_id=auth.uid()) then raise exception 'full'; end if;
 insert into class_room_members(room_code,user_id) values(p_code,auth.uid()) on conflict do nothing; return true;
end $$;
create or replace function public.toggle_class_like(p_post_id uuid) returns boolean language plpgsql security definer set search_path=public as $$
begin if exists(select 1 from class_likes where post_id=p_post_id and user_id=auth.uid()) then delete from class_likes where post_id=p_post_id and user_id=auth.uid(); return false; else insert into class_likes(post_id,user_id) values(p_post_id,auth.uid()); return true; end if; end $$;
create or replace function public.remove_room_member(p_code text,p_user_id uuid) returns void language plpgsql security definer set search_path=public as $$
begin if not exists(select 1 from class_rooms where room_code=p_code and owner_id=auth.uid()) then raise exception 'owner only'; end if; delete from class_room_members where room_code=p_code and user_id=p_user_id and user_id<>auth.uid(); end $$;
alter table class_profiles enable row level security;
alter table class_rooms enable row level security;
alter table class_room_members enable row level security;
alter table class_posts enable row level security;
alter table class_likes enable row level security;
alter table class_comments enable row level security;
create policy profile_read on class_profiles for select to authenticated using(true);
create policy profile_update on class_profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
create policy rooms_read on class_rooms for select to authenticated using(exists(select 1 from class_room_members m where m.room_code=room_code and m.user_id=auth.uid()));
create policy rooms_update_owner on class_rooms for update to authenticated using(owner_id=auth.uid());
create policy rooms_delete_owner on class_rooms for delete to authenticated using(owner_id=auth.uid());
create policy member_read on class_room_members for select to authenticated using(exists(select 1 from class_room_members m where m.room_code=room_code and m.user_id=auth.uid()));
create policy member_insert on class_room_members for insert to authenticated with check(user_id=auth.uid());
create policy posts_read_member on class_posts for select to authenticated using(exists(select 1 from class_room_members m where m.room_code=room_code and m.user_id=auth.uid()));
create policy posts_insert_member on class_posts for insert to authenticated with check(user_id=auth.uid() and exists(select 1 from class_room_members m where m.room_code=room_code and m.user_id=auth.uid()));
create policy posts_update_owner on class_posts for update to authenticated using(user_id=auth.uid() or exists(select 1 from class_rooms r where r.room_code=room_code and r.owner_id=auth.uid()));
create policy posts_delete_owner on class_posts for delete to authenticated using(user_id=auth.uid() or exists(select 1 from class_rooms r where r.room_code=room_code and r.owner_id=auth.uid()));
create policy likes_rw on class_likes for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy comments_read on class_comments for select to authenticated using(exists(select 1 from class_posts p join class_room_members m on m.room_code=p.room_code where p.id=post_id and m.user_id=auth.uid()));
create policy comments_insert on class_comments for insert to authenticated with check(user_id=auth.uid() and exists(select 1 from class_posts p join class_room_members m on m.room_code=p.room_code where p.id=post_id and m.user_id=auth.uid()));
create policy comments_delete on class_comments for delete to authenticated using(user_id=auth.uid());
-- Create public buckets "avatars" and "board-files" via Storage UI. Set uploads private if preferred.
