export function getBaseUrl(req?: Request): string {
  const env = process.env.APP_URL?.trim();
  if (env) return env.replace(/\/+$/, '');
  if (req) return new URL(req.url).origin;
  return 'http://localhost:3000';
}

export function reportUrl(baseUrl: string, token: string): string {
  return `${baseUrl}/report/${token}`;
}
