/// <reference path="./.sst/platform/config.d.ts" />

export default $config({
  app(input) {
    return {
      name: 'sst-kms-guide',
      removal: input?.stage === 'production' ? 'retain' : 'remove',
      protect: ['production'].includes(input?.stage),
      home: 'aws',
    }
  },
  async run() {
    sst.Linkable.wrap(aws.kms.Key, (key) => ({
      properties: {
        id: key.id.apply((v) => v.toString()),
      },
    }))

    const encryptionKey = new aws.kms.Key('EncryptionKey', {
      description: 'KMS key for envelope encryption demo',
      keyUsage: 'ENCRYPT_DECRYPT',
    })

    new sst.aws.Function('EncryptFunction', {
      handler: 'src/functions/encrypt.handler',
      url: true,
      link: [encryptionKey],
      environment: {
        DATABASE_URL: process.env.DATABASE_URL!,
      },
      permissions: [
        {
          actions: ['kms:GenerateDataKey'],
          resources: [encryptionKey.arn],
        },
      ],
    })

    new sst.aws.Function('DecryptFunction', {
      handler: 'src/functions/decrypt.handler',
      url: true,
      link: [encryptionKey],
      environment: {
        DATABASE_URL: process.env.DATABASE_URL!,
      },
      permissions: [
        {
          actions: ['kms:Decrypt'],
          resources: [encryptionKey.arn],
        },
      ],
    })
  },
})
