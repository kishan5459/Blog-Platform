import mongoose from 'mongoose';

import config from '@/config';
import { logger } from '@/lib/winston';

export const connectToDatabase = async (): Promise<void> => {
  await mongoose.connect(config.MONGO_URI, {
    dbName: config.MONGO_DB_NAME,
    appName: 'Blog API',
    serverApi: { version: '1', strict: true, deprecationErrors: true },
  });
  logger.info('Connected to MongoDB', { db: config.MONGO_DB_NAME });
};

export const disconnectFromDatabase = async (): Promise<void> => {
  await mongoose.disconnect();
  logger.info('Disconnected from MongoDB');
};

export const isDatabaseReady = () => mongoose.connection.readyState === 1;
