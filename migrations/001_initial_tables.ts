import { Kysely } from 'kysely'
import { ulid } from 'ulid'

export async function up(db: Kysely<any>): Promise<void> {
  try {
    await db.schema
      .createTable('encrypted_records')
      .ifNotExists()
      .addColumn('id', 'text', (col) => col.primaryKey().defaultTo(ulid()))
      .addColumn('encrypted_data_key', 'text', (col) => col.notNull())
      .addColumn('ciphertext', 'text', (col) => col.notNull())
      .addColumn('iv', 'text', (col) => col.notNull())
      .addColumn('auth_tag', 'text', (col) => col.notNull())
      .execute()
  } catch (e) {
    console.log(e)
  }
}

export async function down(db: Kysely<any>): Promise<void> {
  try {
    await db.schema.dropTable('encrypted_records').cascade().execute()
  } catch (e) {
    console.log(e)
  }
}
