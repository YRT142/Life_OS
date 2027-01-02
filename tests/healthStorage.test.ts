import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { expect, it } from 'vitest';

it('keeps the body lock and scopes private meal photos to active owners', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role authenticated;
      create schema storage;
      create schema auth;
      create function auth.uid() returns text language sql as $$ select current_setting('app.owner') $$;
      create function public.has_active_license() returns boolean language sql as $$
        select current_setting('app.active')='yes'
      $$;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(bucket_id text,name text);
      alter table storage.objects enable row level security;
      grant usage on schema auth,storage to authenticated;
      grant select,insert,delete on storage.objects to authenticated;
      create table user_life_os_state(user_id text primary key,state jsonb);
      insert into user_life_os_state values ('one','{}');
    `);
    const sql = readFileSync('supabase/health_studio.sql','utf8');
    await db.exec(sql);
    await db.exec(sql);
    await db.exec(`update user_life_os_state set state='{"health":{"bodySex":"female","bodySexLocked":true}}'`);
    await db.exec(`update user_life_os_state set state=state || '{"other":true}'`);
    for (const state of [{},{health:{bodySex:'male',bodySexLocked:true}},{health:{bodySex:'female'}}]) {
      await expect(db.query('update user_life_os_state set state=$1::jsonb',[JSON.stringify(state)]))
        .rejects.toThrow('Body choice is permanent');
    }
    await db.exec("set role authenticated; set app.owner='one'; set app.active='yes'");
    const add = (name:string)=>db.query("insert into storage.objects values ('lifeos-meals',$1)",[name]);
    await add('one/meals/bowl.jpg');
    await expect(add('two/meals/bowl.jpg')).rejects.toThrow();
    await expect(add('one/meals/../bowl.jpg')).rejects.toThrow();
    for (const change of ["set app.owner='two'","set app.owner='one';set app.active='no'"]) {
      await db.exec(change);
      expect((await db.query('select * from storage.objects')).rows).toEqual([]);
      expect((await db.query('delete from storage.objects returning *')).rows).toEqual([]);
    }
    await expect(add('one/meals/other.jpg')).rejects.toThrow();
    await db.exec("set app.active='yes'");
    expect((await db.query('delete from storage.objects returning name')).rows).toEqual([{name:'one/meals/bowl.jpg'}]);
  } finally { await db.close(); }
}, 30000);
