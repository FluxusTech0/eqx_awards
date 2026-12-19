// Imitação mínima do que o Supabase já fornece (schemas auth e storage, papéis).
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';

const STUB = `
  create role anon; create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id serial primary key, bucket_id text);
  alter table storage.objects enable row level security;
`;

/** Postgres em memória com todas as migrations aplicadas. */
export async function createDatabase() {
  const db = new PGlite();
  await db.exec(STUB);
  const folder = new URL('../supabase/migrations/', import.meta.url);
  for (const file of readdirSync(folder).sort()) {
    await db.exec(readFileSync(new URL(file, folder), 'utf8'));
  }
  return db;
}
