-- Additive migration. Run only as the project database owner.
-- Existing user, study record and auth tables are not modified.
begin;
create schema studytrack_v4;
revoke all on schema studytrack_v4 from public, anon, authenticated;
create table studytrack_v4.profiles(
  user_id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check(char_length(nickname) between 1 and 24),
  sharing text not null default 'none' check(sharing in ('none','friends','groups','both'))
);
create table studytrack_v4.friends(
  id uuid primary key default gen_random_uuid(),
  requester uuid not null references studytrack_v4.profiles(user_id) on delete cascade,
  recipient uuid not null references studytrack_v4.profiles(user_id) on delete cascade,
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  check(requester<>recipient)
);
create unique index st4_friend_pair on studytrack_v4.friends(least(requester,recipient),greatest(requester,recipient));
create table studytrack_v4.groups(
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references studytrack_v4.profiles(user_id) on delete cascade,
  name text not null check(char_length(name) between 1 and 40),
  target integer not null check(target between 1 and 100000)
);
create table studytrack_v4.members(
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references studytrack_v4.groups(id) on delete cascade,
  user_id uuid not null references studytrack_v4.profiles(user_id) on delete cascade,
  accepted boolean not null default false,
  unique(group_id,user_id)
);
create table studytrack_v4.invites(
  token uuid primary key default gen_random_uuid(),
  owner_id uuid not null references studytrack_v4.profiles(user_id) on delete cascade,
  group_id uuid references studytrack_v4.groups(id) on delete cascade,
  expires_at timestamptz not null default now()+interval '24 hours'
);
create unique index st4_one_friend_invite on studytrack_v4.invites(owner_id) where group_id is null;
create unique index st4_one_group_invite on studytrack_v4.invites(group_id) where group_id is not null;
create table studytrack_v4.cheers(
  friendship_id uuid not null references studytrack_v4.friends(id) on delete cascade,
  sender_id uuid not null references studytrack_v4.profiles(user_id) on delete cascade,
  day date not null,
  primary key(friendship_id,sender_id,day)
);
alter table studytrack_v4.profiles enable row level security;
alter table studytrack_v4.friends enable row level security;
alter table studytrack_v4.groups enable row level security;
alter table studytrack_v4.members enable row level security;
alter table studytrack_v4.invites enable row level security;
alter table studytrack_v4.cheers enable row level security;
-- No direct table policies: RLS denies every client request. Only the narrowly
-- scoped authenticated RPC below may read/write, and it verifies auth.uid().
revoke all on all tables in schema studytrack_v4 from public, anon, authenticated;
create function studytrack_v4.minutes(p_user uuid,p_days integer)
returns bigint language sql stable security invoker set search_path='' as $$
  select coalesce(sum(greatest(0,least(1440,coalesce(s.minutes,0)))::bigint),0)::bigint
  from public.study_records s
  where s.user_id=p_user
    and s.date between (timezone('Asia/Tokyo',now())::date-p_days+1) and timezone('Asia/Tokyo',now())::date
$$;
revoke all on function studytrack_v4.minutes(uuid,integer) from public,anon,authenticated;

create function public.studytrack_v4_action(p_action text,p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  u uuid:=auth.uid();
  d jsonb:=coalesce(p_data,'{}'::jsonb);
  idval uuid;
  tok uuid;
  inv studytrack_v4.invites%rowtype;
  grp studytrack_v4.groups%rowtype;
  fr studytrack_v4.friends%rowtype;
  mem studytrack_v4.members%rowtype;
  prof studytrack_v4.profiles%rowtype;
  nick text;
  gname text;
  mode text;
  goal integer;
  dayval date:=timezone('Asia/Tokyo',now())::date;
  days integer:=7;
  result jsonb;
begin
  if u is null then raise exception 'authentication required' using errcode='42501';end if;
  if jsonb_typeof(d)<>'object' then raise exception 'invalid data';end if;
  if p_action='health' then return jsonb_build_object('version',4);end if;
  if p_action<>'state' then perform pg_advisory_xact_lock(hashtextextended('studytrack_v4_mutation',0));end if;
  select * into prof from studytrack_v4.profiles where user_id=u;
  if p_action='profile' then
    nick:=btrim(d->>'nickname');mode:=d->>'sharing';
    if nick is null or char_length(nick) not between 1 and 24 or mode is null or mode not in ('none','friends','groups','both') then raise exception 'invalid profile';end if;
    insert into studytrack_v4.profiles(user_id,nickname,sharing) values(u,nick,mode)
    on conflict(user_id) do update set nickname=excluded.nickname,sharing=excluded.sharing;
    return jsonb_build_object('ok',true);
  end if;
  if p_action='state' and prof.user_id is null then return jsonb_build_object('profile',null,'friends','[]'::jsonb,'groups','[]'::jsonb);end if;
  if prof.user_id is null then raise exception 'profile required';end if;
  if p_action='state' then
    days:=coalesce((d->>'days')::integer,7);
    if days not in (1,7,30) then raise exception 'invalid period';end if;
    return jsonb_build_object(
      'profile',jsonb_build_object('nickname',prof.nickname,'sharing',prof.sharing),
      'own_minutes',studytrack_v4.minutes(u,days),
      'invite',(select token::text from studytrack_v4.invites where owner_id=u and group_id is null and expires_at>now()),
      'friends',coalesce((
        select jsonb_agg(jsonb_build_object('id',f.id,'nickname',p.nickname,'accepted',f.accepted,'incoming',f.recipient=u,
          'minutes',case when f.accepted and p.sharing in ('friends','both') then studytrack_v4.minutes(p.user_id,days) else null end,
          'cheered',exists(select 1 from studytrack_v4.cheers c where c.friendship_id=f.id and c.sender_id=u and c.day=dayval),
          'received',exists(select 1 from studytrack_v4.cheers c where c.friendship_id=f.id and c.sender_id<>u and c.day=dayval)
          ) order by f.created_at desc)
        from studytrack_v4.friends f join studytrack_v4.profiles p on p.user_id=case when f.requester=u then f.recipient else f.requester end
        where u in (f.requester,f.recipient)
      ),'[]'::jsonb),
      'groups',coalesce((
        select jsonb_agg(jsonb_build_object('id',g.id,'name',g.name,'target',g.target,'owner',g.owner_id=u,'accepted',mine.accepted,
          'invite',case when g.owner_id=u then (select token::text from studytrack_v4.invites where group_id=g.id and expires_at>now()) else null end,
          'member_count',case when mine.accepted then (select count(*) from studytrack_v4.members m where m.group_id=g.id and m.accepted) else null end,
          'total',case when mine.accepted then (select coalesce(sum(studytrack_v4.minutes(m.user_id,7)),0) from studytrack_v4.members m join studytrack_v4.profiles pp on pp.user_id=m.user_id where m.group_id=g.id and m.accepted and pp.sharing in ('groups','both')) else null end,
          'members',case when g.owner_id=u then coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'nickname',pp.nickname,'accepted',m.accepted,'self',m.user_id=u)) from studytrack_v4.members m join studytrack_v4.profiles pp on pp.user_id=m.user_id where m.group_id=g.id),'[]'::jsonb) else '[]'::jsonb end
        ) order by g.name)
        from studytrack_v4.members mine join studytrack_v4.groups g on g.id=mine.group_id where mine.user_id=u
      ),'[]'::jsonb)
    );
  elsif p_action='friend_invite' then
    if (select count(*) from studytrack_v4.friends where u in(requester,recipient))>=50 then raise exception 'friend limit';end if;
    delete from studytrack_v4.invites where owner_id=u and group_id is null;
    insert into studytrack_v4.invites(owner_id) values(u) returning token into tok;
    return jsonb_build_object('token',tok);
  elsif p_action='redeem' then
    tok:=(d->>'token')::uuid;
    select * into inv from studytrack_v4.invites where token=tok and expires_at>now() for update;
    if not found or inv.owner_id=u then raise exception 'invalid or expired invitation';end if;
    if inv.group_id is null then
      if (select count(*) from studytrack_v4.friends where u in(requester,recipient))>=50 or (select count(*) from studytrack_v4.friends where inv.owner_id in(requester,recipient))>=50 then raise exception 'friend limit';end if;
      insert into studytrack_v4.friends(requester,recipient) values(u,inv.owner_id);
    else
      if (select count(*) from studytrack_v4.members where user_id=u)>=10 or (select count(*) from studytrack_v4.members where group_id=inv.group_id)>=20 then raise exception 'group limit';end if;
      insert into studytrack_v4.members(group_id,user_id) values(inv.group_id,u);
    end if;
    delete from studytrack_v4.invites where token=tok;
  elsif p_action in ('friend_accept','friend_remove','cheer') then
    idval:=(d->>'id')::uuid;
    select * into fr from studytrack_v4.friends where id=idval and u in(requester,recipient);
    if not found then raise exception 'friend not found';end if;
    if p_action='friend_accept' then
      if fr.recipient<>u or fr.accepted then raise exception 'not allowed';end if;
      update studytrack_v4.friends set accepted=true where id=idval;
    elsif p_action='friend_remove' then delete from studytrack_v4.friends where id=idval;
    else
      if not fr.accepted then raise exception 'friend not accepted';end if;
      insert into studytrack_v4.cheers(friendship_id,sender_id,day) values(idval,u,dayval) on conflict do nothing;
    end if;
  elsif p_action='group_create' then
    gname:=btrim(d->>'name');goal:=(d->>'target')::integer;
    if gname is null or char_length(gname) not between 1 and 40 or goal is null or goal not between 1 and 100000 then raise exception 'invalid group';end if;
    if (select count(*) from studytrack_v4.members where user_id=u)>=10 then raise exception 'group limit';end if;
    insert into studytrack_v4.groups(owner_id,name,target) values(u,gname,goal) returning id into idval;
    insert into studytrack_v4.members(group_id,user_id,accepted) values(idval,u,true);
  elsif p_action in ('group_invite','group_target','group_leave','group_delete') then
    idval:=(d->>'id')::uuid;
    select * into grp from studytrack_v4.groups where id=idval;
    if not found then raise exception 'group not found';end if;
    if p_action='group_leave' then
      if grp.owner_id=u then raise exception 'owner must delete group';end if;
      delete from studytrack_v4.members where group_id=idval and user_id=u;
      if not found then raise exception 'membership not found';end if;
    else
      if grp.owner_id<>u then raise exception 'not allowed';end if;
      if p_action='group_invite' then
        if (select count(*) from studytrack_v4.members where group_id=idval)>=20 then raise exception 'group limit';end if;
        delete from studytrack_v4.invites where group_id=idval;
        insert into studytrack_v4.invites(owner_id,group_id) values(u,idval) returning token into tok;
        return jsonb_build_object('token',tok);
      elsif p_action='group_target' then
        goal:=(d->>'target')::integer;
        if goal is null or goal not between 1 and 100000 then raise exception 'invalid group target';end if;
        update studytrack_v4.groups set target=goal where id=idval;
      else delete from studytrack_v4.groups where id=idval;end if;
    end if;
  elsif p_action in ('member_accept','member_remove') then
    idval:=(d->>'id')::uuid;
    select m.* into mem from studytrack_v4.members m join studytrack_v4.groups g on g.id=m.group_id where m.id=idval and g.owner_id=u;
    if not found or mem.user_id=u then raise exception 'not allowed';end if;
    if p_action='member_accept' then update studytrack_v4.members set accepted=true where id=idval;
    else delete from studytrack_v4.members where id=idval;end if;
  else raise exception 'unknown action';end if;
  return jsonb_build_object('ok',true);
end;
$$;
revoke all on function public.studytrack_v4_action(text,jsonb) from public,anon;
grant execute on function public.studytrack_v4_action(text,jsonb) to authenticated;
commit;
