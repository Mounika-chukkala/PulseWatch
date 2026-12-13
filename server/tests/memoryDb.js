const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let memoryServer;

async function startMemoryDb() {
  memoryServer = await MongoMemoryServer.create({
    binary: { version: '8.3.16' },
  });
  await mongoose.connect(memoryServer.getUri());
  require('../src/models/User');
  require('../src/models/Service');
  require('../src/models/CheckResult');
  require('../src/models/Incident');
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));
}

async function stopMemoryDb() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
  }
}

async function clearCollections() {
  await Promise.all(
    Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({})),
  );
}

module.exports = { startMemoryDb, stopMemoryDb, clearCollections };
