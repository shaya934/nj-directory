import 'server-only'
import { CATEGORIES, COUNTIES } from './seed-data'
import { slugify } from './util'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>
export type Query = (sql: string, params?: unknown[]) => Promise<Row[]>
type Driver = { query: Query; tx: <T>(fn: (q: Query) => Promise<T>) => Promise<T> }

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS meta (key text PRIMARY KEY, value text)`,
  `CREATE TABLE IF NOT EXISTS users (
    id serial PRIMARY KEY, email text NOT NULL UNIQUE, name text NOT NULL, password_hash text NOT NULL,
    role text NOT NULL DEFAULT 'owner' CHECK (role IN ('owner','admin')), created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash text PRIMARY KEY, user_id int NOT NULL REFERENCES users ON DELETE CASCADE, expires_at timestamptz NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS resets (
    token_hash text PRIMARY KEY, user_id int NOT NULL REFERENCES users ON DELETE CASCADE, expires_at timestamptz NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS categories (
    id serial PRIMARY KEY, slug text NOT NULL UNIQUE, name text NOT NULL, icon text NOT NULL DEFAULT 'store', position int NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS counties (id serial PRIMARY KEY, slug text NOT NULL UNIQUE, name text NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS towns (
    id serial PRIMARY KEY, slug text NOT NULL UNIQUE, name text NOT NULL, county_id int NOT NULL REFERENCES counties)`,
  `CREATE TABLE IF NOT EXISTS businesses (
    id serial PRIMARY KEY, slug text NOT NULL UNIQUE, name text NOT NULL,
    tagline text NOT NULL DEFAULT '', description text NOT NULL DEFAULT '',
    phone text NOT NULL DEFAULT '', email text NOT NULL DEFAULT '', website text NOT NULL DEFAULT '',
    address text NOT NULL DEFAULT '', zip text NOT NULL DEFAULT '', hide_address boolean NOT NULL DEFAULT false,
    town_id int REFERENCES towns,
    services jsonb NOT NULL DEFAULT '[]', service_areas jsonb NOT NULL DEFAULT '[]',
    hours jsonb NOT NULL DEFAULT '{}', socials jsonb NOT NULL DEFAULT '{}',
    accent text NOT NULL DEFAULT 'navy', seo_title text NOT NULL DEFAULT '', seo_description text NOT NULL DEFAULT '',
    published boolean NOT NULL DEFAULT false, featured boolean NOT NULL DEFAULT false, published_at timestamptz,
    claim_status text NOT NULL DEFAULT 'unclaimed' CHECK (claim_status IN ('unclaimed','invited','pending','verified','rejected')),
    claim_code text NOT NULL UNIQUE, contact_confirmed_at timestamptz,
    owner_id int REFERENCES users ON DELETE SET NULL,
    contact_person text NOT NULL DEFAULT '', outreach_status text NOT NULL DEFAULT 'new', follow_up_on date,
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS businesses_town ON businesses (town_id)`,
  `CREATE INDEX IF NOT EXISTS businesses_owner ON businesses (owner_id)`,
  `CREATE TABLE IF NOT EXISTS business_categories (
    business_id int NOT NULL REFERENCES businesses ON DELETE CASCADE, category_id int NOT NULL REFERENCES categories ON DELETE CASCADE,
    PRIMARY KEY (business_id, category_id))`,
  `CREATE INDEX IF NOT EXISTS bc_category ON business_categories (category_id)`,
  `CREATE TABLE IF NOT EXISTS media (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id int NOT NULL REFERENCES businesses ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('logo','cover','photo')), mime text NOT NULL, bytes bytea NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS media_business ON media (business_id, kind)`,
  `CREATE TABLE IF NOT EXISTS claims (
    id serial PRIMARY KEY, business_id int NOT NULL REFERENCES businesses ON DELETE CASCADE, user_id int NOT NULL REFERENCES users ON DELETE CASCADE,
    method text NOT NULL CHECK (method IN ('email','phone','manual')), code text, code_expires timestamptz, attempts int NOT NULL DEFAULT 0,
    corrections text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
    created_at timestamptz NOT NULL DEFAULT now(), decided_at timestamptz, UNIQUE (business_id, user_id))`,
  `CREATE TABLE IF NOT EXISTS activities (
    id serial PRIMARY KEY, business_id int NOT NULL REFERENCES businesses ON DELETE CASCADE, user_id int REFERENCES users ON DELETE SET NULL,
    type text NOT NULL, body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS activities_business ON activities (business_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS service_interests (
    business_id int NOT NULL REFERENCES businesses ON DELETE CASCADE, service text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (business_id, service))`,
  `CREATE TABLE IF NOT EXISTS messages (
    id serial PRIMARY KEY, kind text NOT NULL, business_id int REFERENCES businesses ON DELETE CASCADE,
    name text NOT NULL, email text NOT NULL, phone text NOT NULL DEFAULT '', body text NOT NULL,
    handled boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS stats (
    business_id int NOT NULL REFERENCES businesses ON DELETE CASCADE, day date NOT NULL, event text NOT NULL, n int NOT NULL DEFAULT 0,
    PRIMARY KEY (business_id, day, event))`,
  `CREATE TABLE IF NOT EXISTS rate_limits (key text NOT NULL, at timestamptz NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS rate_limits_key ON rate_limits (key, at)`,
]

async function migrate(d: Driver) {
  await d.tx(async (q) => {
    await q(`SELECT pg_advisory_xact_lock(482113)`)
    for (const s of SCHEMA) await q(s)
    const [seeded] = await q(`SELECT 1 FROM meta WHERE key='seeded'`)
    if (seeded) return
    for (const [i, [name, icon]] of CATEGORIES.entries()) {
      await q(`INSERT INTO categories (slug,name,icon,position) VALUES ($1,$2,$3,$4)`, [slugify(name), name, icon, i + 1])
    }
    const used = new Set<string>()
    for (const [county, towns] of Object.entries(COUNTIES)) {
      const [c] = await q(`INSERT INTO counties (slug,name) VALUES ($1,$2) RETURNING id`, [slugify(county) + '-county', county])
      for (const t of towns) {
        let slug = slugify(t)
        if (used.has(slug)) slug += '-' + slugify(county) // e.g. two towns named Monroe Township
        used.add(slug)
        await q(`INSERT INTO towns (slug,name,county_id) VALUES ($1,$2,$3)`, [slug, t, c.id])
      }
    }
    await q(`INSERT INTO meta (key,value) VALUES ('seeded','1')`)
  })
}

async function connect(): Promise<Driver> {
  let driver: Driver
  if (process.env.DATABASE_URL) {
    const { Pool } = await import('pg')
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 })
    pool.on('error', (e) => console.error('Database pool error', e.message))
    driver = {
      query: async (s, p) => (await pool.query(s, p as unknown[])).rows,
      tx: async (fn) => {
        const c = await pool.connect()
        try {
          await c.query('BEGIN')
          const out = await fn(async (s, p) => (await c.query(s, p as unknown[])).rows)
          await c.query('COMMIT')
          return out
        } catch (e) {
          await c.query('ROLLBACK').catch(() => {})
          throw e
        } finally {
          c.release()
        }
      },
    }
  } else {
    if (process.env.VERCEL) throw new Error('DATABASE_URL is not set. Add a Postgres database to this project; see the README.')
    const { PGlite } = await import('@electric-sql/pglite')
    const { mkdirSync } = await import('node:fs')
    const dir = process.env.LOCAL_DB_DIR || '.data/db'
    mkdirSync(dir, { recursive: true })
    const db = await PGlite.create(dir)
    driver = {
      query: async (s, p) => (await db.query(s, p as unknown[])).rows as Row[],
      tx: (fn) => db.transaction((t) => fn(async (s, p) => (await t.query(s, p as unknown[])).rows as Row[])),
    }
  }
  await migrate(driver)
  return driver
}

const g = globalThis as unknown as { __db?: Promise<Driver> }
function driver() {
  g.__db ??= connect().catch((e) => {
    g.__db = undefined
    throw e
  })
  return g.__db
}

export const q: Query = async (s, p = []) => (await driver()).query(s, p)
export const one = async (s: string, p: unknown[] = []): Promise<Row | undefined> => (await q(s, p))[0]
export const tx = async <T,>(fn: (q: Query) => Promise<T>) => (await driver()).tx(fn)
