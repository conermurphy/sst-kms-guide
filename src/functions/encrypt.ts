import { APIGatewayProxyHandlerV2 } from 'aws-lambda'
import { KMSClient, GenerateDataKeyCommand } from '@aws-sdk/client-kms'
import { createCipheriv, randomBytes } from 'crypto'
import { Resource } from 'sst'
import { z } from 'zod'
import { db } from 'db/client'

const kmsClient = new KMSClient({})

const schema = z.object({
  data: z.string(),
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

    const { data } = schema.parse(JSON.parse(event.body))

    const { Plaintext: plaintextDEK, CiphertextBlob: encryptedDEK } =
      await kmsClient.send(
        new GenerateDataKeyCommand({
          KeyId: Resource.EncryptionKey.id,
          KeySpec: 'AES_256',
        })
      )

    if (!plaintextDEK || !encryptedDEK) {
      console.log('Failed to generate data key')

      return {
        statusCode: 500,
        body: JSON.stringify({
          error: `Something went wrong, please try again.`,
        }),
      }
    }

    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', Buffer.from(plaintextDEK), iv)

    let ciphertext = cipher.update(data, 'utf8', 'base64')
    ciphertext += cipher.final('base64')
    const authTag = cipher.getAuthTag()

    const result = await db
      .insertInto('encryptedRecords')
      .values({
        encryptedDataKey: Buffer.from(encryptedDEK).toString('base64'),
        ciphertext: ciphertext,
        iv: iv.toString('base64'),
        authTag: authTag.toString('base64'),
      })
      .returning('id')
      .executeTakeFirstOrThrow()

    return {
      statusCode: 200,
      body: JSON.stringify({
        recordId: result.id,
      }),
    }
  } catch (error) {
    console.error('Encryption error:', error)
    return {
      statusCode: 500,
      body: JSON.stringify({
        error: 'Failed to encrypt data',
      }),
    }
  }
}
