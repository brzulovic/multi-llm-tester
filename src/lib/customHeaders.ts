export interface CustomHeaderRow {
  id: string;
  key: string;
  value: string;
}

export function getEnvLiteLLMProxyApiKey(): string {
  let raw = '';
  if (typeof process !== 'undefined' && process.env) {
    raw = (process.env.LITELLM_PROXY_API_KEY || process.env.VITE_LITELLM_PROXY_API_KEY || '').trim();
  }
  if (!raw && typeof import.meta !== 'undefined' && (import.meta as unknown as { env?: Record<string, string | undefined> }).env) {
    const metaEnv = (import.meta as unknown as { env: Record<string, string | undefined> }).env;
    raw = (metaEnv.VITE_LITELLM_PROXY_API_KEY || metaEnv.LITELLM_PROXY_API_KEY || '').trim();
  }
  if (
    !raw ||
    raw === 'your-litellm-proxy-api-key' ||
    raw === 'MY_LITELLM_PROXY_API_KEY'
  ) {
    return '';
  }
  return raw;
}

export function formatLiteLLMAuthValue(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (!trimmed) return '';
  return /^bearer\s+/i.test(trimmed) ? trimmed : `Bearer ${trimmed}`;
}

export function buildLiteLLMHeaderLine(rawKey: string): string {
  const value = formatLiteLLMAuthValue(rawKey);
  return value ? `x-litellm-api-key: ${value}` : '';
}

/**
 * If LITELLM_PROXY_API_KEY is present in env, prepend `x-litellm-api-key: Bearer <key>`
 * to the custom headers (one per line) content, deduplicating any prior `x-litellm-api-key` line.
 */
export function prependLiteLLMKeyToHeaders(
  headersText: string,
  envKey: string = getEnvLiteLLMProxyApiKey()
): string {
  const trimmedEnvKey = envKey.trim();
  const existingLines = headersText
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  if (!trimmedEnvKey) {
    return existingLines.join('\n');
  }

  const litellmLine = buildLiteLLMHeaderLine(trimmedEnvKey);
  const filteredLines = existingLines.filter((line) => {
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) return true;
    const key = line.slice(0, colonIdx).trim().toLowerCase();
    return key !== 'x-litellm-api-key';
  });

  return [litellmLine, ...filteredLines].join('\n');
}

export function parseCustomHeadersToRows(headersText: string): CustomHeaderRow[] {
  if (!headersText.trim()) return [];
  return headersText
    .split('\n')
    .map((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed) return null;
      const colonIdx = trimmed.indexOf(':');
      if (colonIdx === -1) {
        return {
          id: `hdr-${idx}`,
          key: trimmed,
          value: '',
        };
      }
      return {
        id: `hdr-${idx}`,
        key: trimmed.slice(0, colonIdx).trim(),
        value: trimmed.slice(colonIdx + 1).trim(),
      };
    })
    .filter((row): row is CustomHeaderRow => row !== null);
}

export function serializeRowsToCustomHeaders(rows: Array<{ key: string; value: string }>): string {
  return rows
    .filter((row) => row.key.trim() !== '' || row.value.trim() !== '')
    .map((row) => {
      const k = row.key.trim();
      const v = row.value.trim();
      return v ? `${k}: ${v}` : `${k}:`;
    })
    .join('\n');
}

export interface HeaderVerificationResult {
  valid: boolean;
  envDetected: boolean;
  prependedEnv: boolean;
  updatedHeaders: string;
  headerCount: number;
  issues: string[];
  message: string;
}

export function verifyAndSyncCustomHeaders(
  currentHeaders: string,
  envKey: string = getEnvLiteLLMProxyApiKey()
): HeaderVerificationResult {
  const envDetected = Boolean(envKey.trim());
  const updatedHeaders = envDetected
    ? prependLiteLLMKeyToHeaders(currentHeaders, envKey)
    : currentHeaders;

  const lines = updatedHeaders
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const issues: string[] = [];
  lines.forEach((line, idx) => {
    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) {
      issues.push(`Line ${idx + 1} ("${line}") must use "Header-Name: Value" format.`);
      return;
    }
    const key = line.slice(0, colonIdx).trim();
    const value = line.slice(colonIdx + 1).trim();
    if (!key) {
      issues.push(`Line ${idx + 1} is missing a header name.`);
    } else if (!value) {
      issues.push(`Header "${key}" has an empty value.`);
    } else if (/^bearer$/i.test(value)) {
      issues.push(`Header "${key}" has "Bearer" without an API token.`);
    }
  });

  const prependedEnv = envDetected && updatedHeaders !== currentHeaders;

  let message: string;
  if (issues.length > 0) {
    message = issues[0];
  } else if (envDetected) {
    message = prependedEnv
      ? `LITELLM_PROXY_API_KEY found in env and prepended to Custom Headers (${lines.length} header${lines.length === 1 ? '' : 's'} verified).`
      : `LITELLM_PROXY_API_KEY verified at top of Custom Headers (${lines.length} header${lines.length === 1 ? '' : 's'}).`;
  } else if (lines.length === 0) {
    message = 'LITELLM_PROXY_API_KEY is not set in env and no custom headers are configured.';
  } else {
    message = `Verified ${lines.length} custom header${lines.length === 1 ? '' : 's'} (LITELLM_PROXY_API_KEY not set in env).`;
  }

  return {
    valid: issues.length === 0,
    envDetected,
    prependedEnv,
    updatedHeaders,
    headerCount: lines.length,
    issues,
    message,
  };
}
