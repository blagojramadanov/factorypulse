import { readFileSync } from 'node:fs';
import type { ConfigService } from '@nestjs/config';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import type { Env } from './env.js';

export function createDatabaseOptions(config: ConfigService<Env, true>): TypeOrmModuleOptions {
  return {
    type: 'postgres',
    url: config.get('DATABASE_URL', { infer: true }),

    // Encrypts the connection and checks that the server is really our database.
    ssl: {
      ca: readFileSync(config.get('DATABASE_CA_PATH', { infer: true }), 'utf8'),
      rejectUnauthorized: true,
    },

    autoLoadEntities: true,
    synchronize: false, // TypeORM must never change our tables
    retryAttempts: 3, // connection attempts at startup

    // Settings for the PostgreSQL driver (pg)
    extra: {
      max: 5, // maximum number of open connections
      connectionTimeoutMillis: 10_000,
      query_timeout: 10_000,
    },
  };
}
