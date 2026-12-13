const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const { connectDatabase, disconnectDatabase, isDatabaseConnected } = require('../src/config/db');

describe('MongoDB replica-set connection and transactions', () => {
  let replicaSet;

  beforeAll(async () => {
    replicaSet = await MongoMemoryReplSet.create({
      binary: { version: '8.3.16' },
      replSet: { count: 1 },
    });
    await connectDatabase(replicaSet.getUri());
  }, 600000);

  afterAll(async () => {
    await disconnectDatabase();
    if (replicaSet) {
      await replicaSet.stop();
    }
  }, 600000);

  test('connects to a replica set and supports transactions', async () => {
    expect(isDatabaseConnected()).toBe(true);

    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    expect(hello.setName).toBeDefined();

    const collection = mongoose.connection.db.collection('transaction_checks');
    await collection.deleteMany({});

    const commitSession = await mongoose.startSession();
    try {
      await commitSession.withTransaction(async () => {
        await collection.insertOne({ outcome: 'committed' }, { session: commitSession });
      });
    } finally {
      await commitSession.endSession();
    }

    expect(await collection.findOne({ outcome: 'committed' })).not.toBeNull();

    const abortSession = await mongoose.startSession();
    try {
      await expect(
        abortSession.withTransaction(async () => {
          await collection.insertOne({ outcome: 'aborted' }, { session: abortSession });
          throw new Error('abort transaction');
        }),
      ).rejects.toThrow('abort transaction');
    } finally {
      await abortSession.endSession();
    }

    expect(await collection.findOne({ outcome: 'aborted' })).toBeNull();
  });

  test('disconnects cleanly', async () => {
    await disconnectDatabase();
    expect(isDatabaseConnected()).toBe(false);
    await connectDatabase(replicaSet.getUri());
  });
});
