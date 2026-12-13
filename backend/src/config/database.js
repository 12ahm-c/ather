import mongoose from 'mongoose';

export async function connectDatabase(mongodbUri, logger) {
  if (!mongodbUri) {
    throw new Error('MONGODB_URI is required to connect to MongoDB');
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(mongodbUri, {
    autoIndex: true,
  });

  logger?.info('database.connected', {
    readyState: mongoose.connection.readyState,
  });

  return mongoose.connection;
}

export async function disconnectDatabase(logger) {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger?.info('database.disconnected');
  }
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}
