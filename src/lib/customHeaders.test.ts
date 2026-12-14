import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  getEnvLiteLLMProxyApiKey,
  formatLiteLLMAuthValue,
  buildLiteLLMHeaderLine,
  prependLiteLLMKeyToHeaders,
  parseCustomHeadersToRows,
  serializeRowsToCustomHeaders,
  verifyAndSyncCustomHeaders,
} from './customHeaders';

describe('customHeaders utilities', () => {
  const originalEnvKey = process.env.LITELLM_PROXY_API_KEY;

  beforeEach(() => {
    delete process.env.LITELLM_PROXY_API_KEY;
  });

  afterEach(() => {
    if (originalEnvKey !== undefined) {
      process.env.LITELLM_PROXY_API_KEY = originalEnvKey;
    } else {
      delete process.env.LITELLM_PROXY_API_KEY;
    }
  });

  it('reads LITELLM_PROXY_API_KEY from process.env and ignores placeholders', () => {
    expect(getEnvLiteLLMProxyApiKey()).toBe('');

    process.env.LITELLM_PROXY_API_KEY = 'MY_LITELLM_PROXY_API_KEY';
    expect(getEnvLiteLLMProxyApiKey()).toBe('');

    process.env.LITELLM_PROXY_API_KEY = 'sk-test-proxy-key';
    expect(getEnvLiteLLMProxyApiKey()).toBe('sk-test-proxy-key');
  });

  it('formats Bearer prefix once without duplicating Bearer', () => {
    expect(formatLiteLLMAuthValue('sk-abc')).toBe('Bearer sk-abc');
    expect(formatLiteLLMAuthValue('Bearer sk-abc')).toBe('Bearer sk-abc');
    expect(formatLiteLLMAuthValue('bearer sk-abc')).toBe('bearer sk-abc');
    expect(buildLiteLLMHeaderLine('sk-abc')).toBe('x-litellm-api-key: Bearer sk-abc');
  });

  it('prepends x-litellm-api-key when LITELLM_PROXY_API_KEY is set and avoids duplicates', () => {
    process.env.LITELLM_PROXY_API_KEY = 'sk-env-999';
    const result = prependLiteLLMKeyToHeaders('X-Custom: foo\nx-litellm-api-key: Bearer old-key\nAccept: application/json');
    expect(result).toBe('x-litellm-api-key: Bearer sk-env-999\nX-Custom: foo\nAccept: application/json');
  });

  it('leaves headers untouched when LITELLM_PROXY_API_KEY is not set', () => {
    expect(prependLiteLLMKeyToHeaders('X-Custom: foo')).toBe('X-Custom: foo');
    expect(prependLiteLLMKeyToHeaders('')).toBe('');
  });

  it('parses and serializes custom header lines two-way', () => {
    const rows = parseCustomHeadersToRows('Authorization: Bearer tok\nX-Trace-Id: 12345');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ key: 'Authorization', value: 'Bearer tok' });
    expect(rows[1]).toMatchObject({ key: 'X-Trace-Id', value: '12345' });

    expect(serializeRowsToCustomHeaders(rows)).toBe('Authorization: Bearer tok\nX-Trace-Id: 12345');
  });

  it('verifies header syntax and prepends env key during verifyAndSyncCustomHeaders', () => {
    process.env.LITELLM_PROXY_API_KEY = 'sk-live-env';
    const res = verifyAndSyncCustomHeaders('X-Client: workbench');
    expect(res.valid).toBe(true);
    expect(res.envDetected).toBe(true);
    expect(res.prependedEnv).toBe(true);
    expect(res.updatedHeaders).toBe('x-litellm-api-key: Bearer sk-live-env\nX-Client: workbench');
    expect(res.headerCount).toBe(2);

    delete process.env.LITELLM_PROXY_API_KEY;
    const badRes = verifyAndSyncCustomHeaders('InvalidLineWithoutColon');
    expect(badRes.valid).toBe(false);
    expect(badRes.issues[0]).toContain('Header-Name: Value');
  });
});
