import { db } from 'db/client'
import { defineConfig } from 'kysely-ctl'

export default defineConfig({
  kysely: db,
})
