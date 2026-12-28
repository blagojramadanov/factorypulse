import { describe, expect, it } from 'vitest';
import { validateEnv } from '../src/config/env.js';

const validEnv = {
  PORT: '3001',
  DATABASE_URL: 'postgresql://user:secret%40123@localhost:5432/postgres',
  DATABASE_CA_PATH: './package.json', // any existing file is enough for this test
  TELEMETRY_API_KEY: 'a'.repeat(64),
  FRONTEND_URL: 'http://localhost:3000/',
};

describe('validateEnv', () => {
  it('accepts valid settings and cleans them up', () => {
    const env = validateEnv(validEnv);

    expect(env.PORT).toBe(3001);
    expect(env.FRONTEND_URL).toBe('http://localhost:3000');
  });

  it('uses port 3001 if PORT is missing', () => {
    expect(validateEnv({ ...validEnv, PORT: undefined }).PORT).toBe(3001);
  });

  it('listens on all addresses if HOST is missing or empty', () => {
    expect(validateEnv(validEnv).HOST).toBeUndefined();
    expect(validateEnv({ ...validEnv, HOST: '  ' }).HOST).toBeUndefined();
  });

  it.each(['127.0.0.1', '::1', 'localhost'])('accepts HOST=%s', (host) => {
    expect(validateEnv({ ...validEnv, HOST: host }).HOST).toBe(host);
  });

  it('rejects a HOST that is not an IP address', () => {
    expect(() => validateEnv({ ...validEnv, HOST: 'my server' })).toThrow('HOST');
  });

  it('reads the optional header with the address of the visitor', () => {
    expect(validateEnv(validEnv).CLIENT_IP_HEADER).toBeUndefined();
    const env = { ...validEnv, CLIENT_IP_HEADER: 'CF-Connecting-IP' };
    expect(validateEnv(env).CLIENT_IP_HEADER).toBe('cf-connecting-ip'); // as in Node.js
    expect(() => validateEnv({ ...validEnv, CLIENT_IP_HEADER: 'my header' })).toThrow(
      'CLIENT_IP_HEADER',
    );
  });

  it('reports all missing settings at once', () => {
    expect(() => validateEnv({})).toThrow(
      /DATABASE_URL[\s\S]*DATABASE_CA_PATH[\s\S]*TELEMETRY_API_KEY[\s\S]*FRONTEND_URL/,
    );
  });

  it.each([
    ['a placeholder password', 'postgresql://user:[YOUR-PASSWORD]@localhost:5432/postgres'],
    ['an unencoded # in the password', 'postgresql://user:my#secret@localhost:5432/postgres'],
    ['an invalid % in the password', 'postgresql://user:my%secret@localhost:5432/postgres'],
    ['SSL options', 'postgresql://user:secret@localhost:5432/postgres?sslmode=disable'],
  ])('rejects a database URL with %s', (_description, databaseUrl) => {
    expect(() => validateEnv({ ...validEnv, DATABASE_URL: databaseUrl })).toThrow('DATABASE_URL');
  });

  it('rejects the API key from .env.example', () => {
    const env = { ...validEnv, TELEMETRY_API_KEY: 'replace-with-a-long-random-value' };
    expect(() => validateEnv(env)).toThrow('TELEMETRY_API_KEY');
  });

  it('does not show secrets in the error message', () => {
    let message = '';
    try {
      validateEnv({
        ...validEnv,
        DATABASE_URL: 'postgresql://user:my#secret@localhost:5432/postgres',
        TELEMETRY_API_KEY: 'short-key',
      });
    } catch (error) {
      message = String(error);
    }

    expect(message).toContain('Invalid settings');
    expect(message).not.toContain('secret');
    expect(message).not.toContain('short-key');
  });
});
