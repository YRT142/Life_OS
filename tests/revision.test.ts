import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { expect, it } from 'vitest';

it('guards unextended and extended rows while preserving owner and access policies', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role fixture;
      create table user_life_os_state(user_id text primary key, state jsonb);
      insert into user_life_os_state values ('old','{}'), ('other','{}');
      alter table user_life_os_state enable row level security;
      create policy fixture_scope on user_life_os_state to fixture
        using (user_id = current_setting('app.owner') and current_setting('app.active') = 'yes');
      grant select, insert, update on user_life_os_state to fixture;
    `);
    await db.exec(readFileSync('supabase/luminous_revision.sql','utf8'));
    await db.exec("set role fixture; set app.owner='old'; set app.active='yes';");
    await expect(db.exec("update user_life_os_state set state='{}'")).rejects.toThrow();
    await db.exec(`update user_life_os_state set revision=1, state='{"luminous":{"version":1}}'`);
    await expect(db.exec("update user_life_os_state set revision=2,state='{}'")).rejects.toThrow();
    await expect(db.exec("update user_life_os_state set revision=1")).rejects.toThrow();
    expect((await db.query("select user_id from user_life_os_state")).rows).toEqual([{user_id:'old'}]);
    await db.exec("set app.owner='new'");
    await expect(db.exec("insert into user_life_os_state(user_id,state) values ('new','{}')")).rejects.toThrow();
    await db.exec("insert into user_life_os_state values ('new','{}',1)");
    await expect(db.exec("insert into user_life_os_state values ('new','{}',1)")).rejects.toThrow();
    await db.exec("set app.active='no'");
    expect((await db.query("update user_life_os_state set revision=2 returning *")).rows).toEqual([]);
    expect((await db.query("select * from user_life_os_state")).rows).toEqual([]);
  } finally { await db.close(); }
}, 30000);
