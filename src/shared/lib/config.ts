/** Public configuration only. API base includes /api/v1. */
export const publicConfig = {
  apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://localhost:8443/api/v1",
  city: process.env.NEXT_PUBLIC_CITY ?? "Manaus",
  timezone: process.env.NEXT_PUBLIC_TIMEZONE ?? "America/Manaus",
};
export function apiUrl(path: string): string {
  const base = new URL(publicConfig.apiBaseUrl);
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.search || base.hash)
    throw new Error("Configuração pública da API inválida.");
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\') || /(^|\/)\.\.(\/|$)/.test(path))
    throw new Error("Caminho da API inválido.");
  const prefix = base.pathname.replace(/\/$/, '');
  const url = new URL(prefix + path, base.origin);
  if (url.origin !== base.origin || !url.pathname.startsWith(prefix + '/')) throw new Error("Destino da API não permitido.");
  return url.href;
}
