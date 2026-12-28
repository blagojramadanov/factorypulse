import { existsSync } from 'node:fs';
import { isIP } from 'node:net';

export interface Env {
  PORT: number;
  // Network address to listen on. undefined = all addresses (default of Node.js).
  // On the server "127.0.0.1": then only the local web server (Caddy) can reach the
  // backend, and all outside traffic has to use HTTPS.
  HOST: string | undefined;
  DATABASE_URL: string;
  DATABASE_CA_PATH: string;
  TELEMETRY_API_KEY: string;
  FRONTEND_URL: string;
  // Header in which our proxy writes the address of the visitor (for the rate limit).
  // undefined = no proxy, the address of the connection is used.
  CLIENT_IP_HEADER: string | undefined;
}

const MIN_API_KEY_LENGTH = 32;

// Checks all settings at startup and reports every problem at once.
// The messages never contain the values because they could be secrets.
export function validateEnv(raw: Record<string, unknown>): Env {
  const problems: string[] = [];

  const read = (name: keyof Env): string => {
    const value = raw[name];
    return typeof value === 'string' ? value.trim() : '';
  };

  const port = Number(read('PORT') || '3001');
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    problems.push('PORT must be a number between 1 and 65535.');
  }

  const host = read('HOST') || undefined; // optional
  if (host !== undefined && host !== 'localhost' && isIP(host) === 0) {
    problems.push('HOST must be an IP address such as 127.0.0.1, or be left empty.');
  }

  const databaseUrl = read('DATABASE_URL');
  const databaseUrlProblem = findDatabaseUrlProblem(databaseUrl);
  if (databaseUrlProblem) {
    problems.push(databaseUrlProblem);
  }

  const caPath = read('DATABASE_CA_PATH');
  if (!caPath || !existsSync(caPath)) {
    problems.push('DATABASE_CA_PATH must point to the SSL certificate file from Supabase.');
  }

  const apiKey = read('TELEMETRY_API_KEY');
  if (apiKey.length < MIN_API_KEY_LENGTH || apiKey.startsWith('replace-with')) {
    problems.push(
      `TELEMETRY_API_KEY must be a random value with at least ${MIN_API_KEY_LENGTH} characters.`,
    );
  }

  const frontendUrl = read('FRONTEND_URL');
  if (!/^https?:\/\//.test(frontendUrl) || !URL.canParse(frontendUrl)) {
    problems.push('FRONTEND_URL must be a URL that starts with http:// or https://.');
  }

  const clientIpHeader = read('CLIENT_IP_HEADER').toLowerCase() || undefined; // optional
  if (clientIpHeader !== undefined && !/^[a-z-]+$/.test(clientIpHeader)) {
    problems.push('CLIENT_IP_HEADER must be a header name such as cf-connecting-ip, or be empty.');
  }

  if (problems.length > 0) {
    throw new Error(`Invalid settings (see .env.example):\n- ${problems.join('\n- ')}`);
  }

  return {
    PORT: port,
    HOST: host,
    DATABASE_URL: databaseUrl,
    DATABASE_CA_PATH: caPath,
    TELEMETRY_API_KEY: apiKey,
    // Browsers send the origin without a path or a slash at the end.
    FRONTEND_URL: new URL(frontendUrl).origin,
    CLIENT_IP_HEADER: clientIpHeader,
  };
}

function findDatabaseUrlProblem(value: string): string | null {
  if (!/^postgres(ql)?:\/\//.test(value) || !URL.canParse(value)) {
    return 'DATABASE_URL must be a valid postgresql:// URL. Are special characters in the password URL-encoded?';
  }

  const url = new URL(value);

  let password: string;
  try {
    password = decodeURIComponent(url.password);
  } catch {
    return 'DATABASE_URL contains an invalid "%" in the password. Write % as %25.';
  }

  if (['', 'PASSWORD', '[YOUR-PASSWORD]'].includes(password)) {
    return 'DATABASE_URL must contain your real database password.';
  }

  // These options could replace the strict SSL settings in our code.
  if ([...url.searchParams.keys()].some((key) => key.startsWith('ssl'))) {
    return 'DATABASE_URL must not contain SSL options such as "?sslmode=...".';
  }

  return null;
}
