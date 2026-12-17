import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const sql = path => readFileSync(new URL("../supabase/" + path, import.meta.url), "utf8");
const migration = sql("migrations/202612170001_insolvency_tracker.sql");
const suite = sql("tests/database/insolvency_tracker.test.sql");
const db = new PGlite();
try {
  // Empty, in-memory PostgreSQL. Reproduce the four test identities and only
  // the Supabase objects the tracker uses. The tracker SQL itself is unchanged.
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create schema private;
    grant usage on schema auth, public to anon, authenticated, service_role;
    create table auth.users(id uuid primary key);
    insert into auth.users select ('a2170000-0000-4000-8000-00000000000'||i)::uuid from generate_series(1,4) as i;
    create type public.staff_role as enum ('admin','operator');
    create table public.profiles as select id, false as account_blocked from auth.users;
    create table public.staff_memberships(user_id uuid, role public.staff_role);
    insert into public.staff_memberships values ('a2170000-0000-4000-8000-000000000001','admin'), ('a2170000-0000-4000-8000-000000000003','operator');
    create function auth.uid() returns uuid language sql stable as $$
      select (current_setting('request.jwt.claims',true)::jsonb->>'sub')::uuid $$;
    create function private.has_authenticated_session() returns boolean language sql stable as $$
      select auth.uid() is not null and (current_setting('request.jwt.claims',true)::jsonb->>'role') = 'authenticated' $$;
    create function private.is_staff(roles public.staff_role[]) returns boolean language sql stable security definer set search_path='' as $$
      select exists(select 1 from public.staff_memberships s join public.profiles p on s.user_id=p.id
        where s.user_id=auth.uid() and s.role=any(roles) and not p.account_blocked) $$;

    -- Execute the suite's assertions with SQL exceptions instead of pgTAP.
    -- These helpers are invokers so the tested statement keeps its real role.
    create function check_is(actual anyelement, expected anyelement, label text) returns text language plpgsql as $$
    begin
      if actual is distinct from expected then raise exception '%: got %, expected %',label,actual,expected; end if;
      return label;
    end; $$;
    create function lives_ok(stmt text, label text) returns text language plpgsql as $$
    begin execute stmt; return label; end; $$;
    create function throws_ok(stmt text, code text, msg text, label text) returns text language plpgsql as $$
    begin
      begin execute stmt;
      exception when others then
        if sqlstate = code and (msg is null or sqlerrm = msg) then return label; end if;
        raise exception '%: unexpected % %', label, sqlstate, sqlerrm;
      end;
      raise exception '%: expected error %',label,code;
    end; $$;
  `);
  await db.exec(migration);
  const tests = suite.slice(suite.indexOf("set local role service_role;"), suite.indexOf("select * from finish()"))
    .replaceAll("select is(", "select check_is(");
  const results = await db.exec("begin;\n" + tests + "\nrollback;");
  const passed = results.filter(r => ["check_is","lives_ok","throws_ok"].some(k => r.rows?.[0]?.[k])).length;
  assert.equal(passed, Number(suite.match(/select plan\((\d+)\)/)[1]));
  console.log(`In-memory PostgreSQL: ${passed} insolvency assertions passed.`);
} finally {
  await db.close();
}

import { stripTypeScriptTypes } from "node:module";
import { readFile as readSource, writeFile, unlink } from "node:fs/promises";
const local = new URL("./temporary-source.mjs", import.meta.url);
const adapter = await readSource("lib/insolvency/geveild.ts", "utf8");
await writeFile(local, stripTypeScriptTypes(adapter.replace('import "server-only";', "")), {flag:"wx"});
try {
  const { loadGeveild } = await import(local);
  const feed = await loadGeveild();
  console.log("Geveild public source OK, Dutch items:", feed.items.length);
} finally {
  await unlink(local);
}
