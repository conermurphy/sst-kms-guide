import { APIGatewayProxyHandlerV2 } from 'aws-lambda'
import { KMSClient, DecryptCommand } from '@aws-sdk/client-kms'
import { createDecipheriv } from 'crypto'
import { Resource } from 'sst'
import { db } from 'db/client'
import z from 'zod'

const kmsClient = new KMSClient({})

const schema = z.object({
  id: z.string(),
})

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  try {
    if (!event.body) {
      return {
        statusCode: 400,
        body: JSON.stringify({
          error: 'Please provide a body',
        }),
      }
    }

    const { id } = schema.parse(JSON.parse(event.body))

    const record = await db
      .selectFrom('encryptedRecords')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst()

    if (!record) {
      return {
        statusCode: 404,
        body: JSON.stringify({
          error: `Record with ID ${id} not found`,
        }),
      }
    }

    const encryptedDEK = Buffer.from(record.encryptedDataKey, 'base64')
    const { Plaintext: plaintextDEK } = await kmsClient.send(
      new DecryptCommand({
        CiphertextBlob: encryptedDEK,
        KeyId: Resource.EncryptionKey.id,
      })
    )

    if (!plaintextDEK) {
      console.log('Failed to decrypt data key')

      return {
        statusCode: 500,
        body: JSON.stringify({
          error: `Something went wrong, please try again.`,
        }),
      }
    }

    const iv = Buffer.from(record.iv, 'base64')
    const authTag = Buffer.from(record.authTag, 'base64')
    const decipher = createDecipheriv(
      'aes-256-gcm',
      Buffer.from(plaintextDEK),
      iv
    )

    decipher.setAuthTag(authTag)

    let decryptedData = decipher.update(record.ciphertext, 'base64', 'utf8')
    decryptedData += decipher.final('utf8')

    return {
      statusCode: 200,
      body: JSON.stringify({
        data: decryptedData,
        recordId: record.id,
      }),
    }
  } catch (error) {
    console.error('Decryption error:', error)
    return {
      statusCode: 500,
      body: JSON.stringify({
        error: 'Failed to decrypt data',
      }),
    }
  }
}
