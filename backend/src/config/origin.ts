// The origin is the address of the website that sends a request,
// for example http://localhost:3000.
// Browsers set this header, and the code of a website cannot change it.
// Scripts can leave it out or fake it, so this does not replace a login.
export function isAllowedOrigin(origin: string | undefined, frontendUrl: string): boolean {
  return origin === undefined || origin === frontendUrl;
}
