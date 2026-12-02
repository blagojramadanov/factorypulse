// Shown in the browser, so the message is in German.
export class ConfigError extends Error {}

// Next.js builds NEXT_PUBLIC_ values into the code that the browser loads,
// so everyone can see them. Never put secrets in NEXT_PUBLIC_ variables.
// Next.js only replaces the value if it is written out exactly like this.
export function getBackendUrl(): string {
  return parseBackendUrl(process.env.NEXT_PUBLIC_BACKEND_URL);
}

// Example: "http://localhost:3001/" becomes "http://localhost:3001"
export function parseBackendUrl(value: string | undefined): string {
  const text = value?.trim() ?? '';

  if (!/^https?:\/\//.test(text) || !URL.canParse(text)) {
    throw new ConfigError(
      'Die Adresse des Backends fehlt oder ist ungültig. Bitte frontend/.env.example nach ' +
        'frontend/.env.local kopieren und das Frontend neu starten.',
    );
  }

  return new URL(text).origin;
}
