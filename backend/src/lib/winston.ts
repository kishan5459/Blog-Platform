import winston from 'winston';
import { Logtail } from '@logtail/node';
import { LogtailTransport } from '@logtail/winston';

import config from '@/config';

const { combine, timestamp, json, errors, printf, colorize } = winston.format;

const devFormat = combine(
  colorize({ all: true }),
  timestamp({ format: 'HH:mm:ss' }),
  printf(({ timestamp, level, message, ...meta }) => {
    const details = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
    return `${timestamp} ${level}: ${message}${details}`;
  }),
);

// Production logs are JSON on stdout, which the container platform collects
const transports: winston.transport[] = [
  new winston.transports.Console(
    config.NODE_ENV === 'production' ? {} : { format: devFormat },
  ),
];

export const logtail =
  config.LOGTAIL_SOURCE_TOKEN && config.LOGTAIL_INGESTING_HOST
    ? new Logtail(config.LOGTAIL_SOURCE_TOKEN, {
        endpoint: `https://${config.LOGTAIL_INGESTING_HOST}`,
      })
    : null;

if (logtail) transports.push(new LogtailTransport(logtail));

export const logger = winston.createLogger({
  level: config.LOG_LEVEL,
  format: combine(timestamp(), errors({ stack: true }), json()),
  transports,
  silent: config.NODE_ENV === 'test',
});
