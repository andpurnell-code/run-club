import { PGlite } from '@electric-sql/pglite'
import fs from 'fs'
const db = new PGlite()
await db.exec(`
 create schema auth;
 create table auth.users(id uuid primary key default gen_random_uuid(), email text);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
 create role authenticated; create role anon;
 grant usage on schema public, auth to authenticated, anon;
`)
await db.exec(fs.readFileSync(new URL('../migrations/0001_core.sql', import.meta.url), 'utf8'))
await db.exec(`grant select,insert,update,delete on all tables in schema public to authenticated; grant execute on all functions in schema public to authenticated;`)
const ids = {}
for (const n of ['a','b','c']) { const r = await db.query(`insert into auth.users(email) values ('${n}@x.com') returning id`); ids[n]=r.rows[0].id }
const as = async (u, sql, params) => { await db.exec(`set role authenticated; select set_config('request.uid','${ids[u]}',false);`); try { const r = await db.query(sql, params); return r.rows } finally { await db.exec('reset role') } }
let fails = 0
const ok = (name, cond) => { console.log(cond ? 'PASS' : 'FAIL', name); if (!cond) fails++ }

const g = (await as('a', `select * from create_group('Sunday Runners')`))[0]
ok('creator is member', (await as('a', 'select * from group_members')).length === 1)
ok('outsider cannot see group', (await as('b', 'select * from groups')).length === 0)
ok('unknown code errors', await as('b', `select * from join_group('NOPE')`).then(()=>false, e=>/unknown code/.test(e.message)))
await as('b', `select * from join_group($1)`, [g.code.toLowerCase()])
ok('joiner sees group', (await as('b', 'select * from groups')).length === 1)
ok('c still sees nothing', (await as('c', 'select * from groups')).length === 0)
const run1 = (await as('a', `insert into runs(run_date,distance_km) values ('2026-11-01',5) returning id`))[0].id
const run2 = (await as('a', `insert into runs(run_date,distance_km) values ('2026-11-02',8) returning id`))[0].id
await as('a', `select set_run_sharing($1, $2)`, [run1, [g.id]])
ok('b sees shared run only', (await as('b', 'select id from runs')).map(r=>r.id).join() === run1)
ok('c sees no runs', (await as('c', 'select id from runs')).length === 0)
ok('a sees both', (await as('a', 'select id from runs')).length === 2)
ok('b cannot see private run via run_groups', (await as('b', 'select * from run_groups')).length === 1)
ok('b cannot edit a run', (await as('b', `update runs set distance_km=99 where id=$1 returning id`, [run1])).length === 0)
ok('b cannot delete a run', (await as('b', `delete from runs where id=$1 returning id`, [run1])).length === 0)
ok("b cannot share another user's run", await as('b', `select set_run_sharing($1, $2)`, [run1, [g.id]]).then(()=>false, e=>/not your run/.test(e.message)))
ok('c cannot insert run as someone else', await as('c', `insert into runs(user_id,run_date,distance_km) values ($1,'2026-11-03',3)`, [ids.a]).then(()=>false, ()=>true))
ok('b can give kudos on shared run', (await as('b', `insert into kudos(run_id) values ($1) returning run_id`, [run1])).length === 1)
ok('b cannot give kudos on private run', await as('b', `insert into kudos(run_id) values ($1)`, [run2]).then(()=>false, ()=>true))
ok('a cannot kudos own run', await as('a', `insert into kudos(run_id) values ($1)`, [run1]).then(()=>false, ()=>true))
ok('c cannot kudos', await as('c', `insert into kudos(run_id) values ($1)`, [run1]).then(()=>false, ()=>true))
ok('a sees b profile (shared group)', (await as('a', 'select id from profiles')).length === 2)
ok('c sees only self profile', (await as('c', 'select id from profiles')).length === 1)
// unsharing hides it
await as('a', `select set_run_sharing($1, $2)`, [run1, []])
ok('unshared run vanishes for b', (await as('b', 'select id from runs')).length === 0)
// sharing to a group you are not in is ignored
const g2 = (await as('c', `select * from create_group('Other')`))[0]
await as('a', `select set_run_sharing($1, $2)`, [run1, [g2.id]])
ok('cannot share into non-member group', (await as('c', 'select id from runs')).length === 0)
// leaving a group removes access
await as('a', `select set_run_sharing($1, $2)`, [run1, [g.id]])
await as('b', `delete from group_members where group_id=$1 and user_id=$2`, [g.id, ids.b])
ok('after leaving, b sees nothing', (await as('b', 'select id from runs')).length === 0)
console.log(fails ? `${fails} FAILED` : 'ALL PASSED')
