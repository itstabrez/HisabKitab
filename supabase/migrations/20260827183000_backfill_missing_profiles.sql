insert into public.profiles (id, display_name)
select
  users.id,
  coalesce(
    nullif(trim(users.raw_user_meta_data->>'display_name'), ''),
    split_part(users.email, '@', 1),
    'New user'
  )
from auth.users
where not exists (
  select 1
  from public.profiles profiles
  where profiles.id = users.id
);
