/** Restrict forwarded hosts trusted by Auth.js to explicitly configured app origins. */
export function isAllowedAuthHost(headers: Headers, configuredUrls: Array<string | undefined>): boolean {
  const allowedHosts = new Set<string>();
  for (const value of configuredUrls) {
    if (!value) continue;
    try {
      allowedHosts.add(new URL(value).hostname.toLowerCase());
    } catch {
      return false;
    }
  }
  if (!allowedHosts.size) return false;

  const requestHosts = [headers.get('host'), headers.get('x-forwarded-host')]
    .filter((value): value is string => Boolean(value))
    .map(value => value.split(',')[0].trim());
  if (!requestHosts.length) return false;

  return requestHosts.every(value => {
    try {
      return allowedHosts.has(new URL(`http://${value}`).hostname.toLowerCase());
    } catch {
      return false;
    }
  });
}
