import { PostgresDialect, Kysely, CamelCasePlugin } from 'kysely'
import pg from 'pg'
import { type DB } from './db'

const { Pool } = pg

const dialect = new PostgresDialect({
  pool: new Pool({ connectionString: process.env.DATABASE_URL! }),
})

export const db = new Kysely<DB>({
  dialect,
  plugins: [new CamelCasePlugin()],
})
