import { describe, it, expect, beforeEach, vi } from 'vitest';
import { 
  getSupabaseConfig, 
  setSupabaseConfig, 
  isSupabaseConfigured, 
  insertBenchmarkRunToSupabase,
  getSupabaseClient,
  getTableNames,
  DEFAULT_TABLE_PREFIX
} from './supabase';
import type { HistoryEntry } from '../types';

describe('Supabase Integration Module', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('reads default configuration from localStorage and env with table prefix', () => {
    const config = getSupabaseConfig();
    expect(config).toBeDefined();
    expect(config.autoSync).toBe(true);
    expect(config.tablePrefix).toBe(DEFAULT_TABLE_PREFIX);
  });

  it('provides table names prefixed with configured prefix', () => {
    const tables = getTableNames();
    expect(tables.prefix).toBe(DEFAULT_TABLE_PREFIX);
    expect(tables.runs).toBe(`${DEFAULT_TABLE_PREFIX}benchmark_runs`);
    expect(tables.results).toBe(`${DEFAULT_TABLE_PREFIX}benchmark_results`);
    expect(tables.summaryView).toBe(`${DEFAULT_TABLE_PREFIX}view_model_performance_summary`);
  });

  it('supports custom table prefixes to avoid collisions with other projects (like archon_*)', () => {
    setSupabaseConfig({ tablePrefix: 'my_custom_eval_' });
    const config = getSupabaseConfig();
    expect(config.tablePrefix).toBe('my_custom_eval_');

    const tables = getTableNames();
    expect(tables.runs).toBe('my_custom_eval_benchmark_runs');
    expect(tables.results).toBe('my_custom_eval_benchmark_results');
  });

  it('saves and retrieves custom credentials via localStorage', () => {
    setSupabaseConfig({ url: '', anonKey: '' });
    expect(isSupabaseConfigured()).toBe(false);

    setSupabaseConfig({
      url: 'https://test-project.supabase.co',
      anonKey: 'test-anon-key-12345',
      tablePrefix: 'llm_',
      autoSync: true
    });

    expect(isSupabaseConfigured()).toBe(true);
    const updated = getSupabaseConfig();
    expect(updated.url).toBe('https://test-project.supabase.co');
    expect(updated.anonKey).toBe('test-anon-key-12345');
    expect(updated.tablePrefix).toBe('llm_');
    expect(updated.autoSync).toBe(true);
  });

  it('handles missing credentials when attempting to insert benchmark runs', async () => {
    setSupabaseConfig({ url: '', anonKey: '' });
    
    const sampleEntry: HistoryEntry = {
      id: 'test-run-1',
      timestamp: Date.now(),
      prompt: 'Hello world',
      endpoint: 'http://localhost:4100/v1/chat/completions',
      results: [
        {
          id: 'res-1',
          modelName: 'model-a',
          status: 'success',
          output: 'Response A',
          metrics: {
            durationMs: 150,
            promptTokens: 10,
            completionTokens: 25,
            totalTokens: 35,
            tokensPerSecond: 166.7,
            ttfbMs: 40
          }
        }
      ],
      isParallel: false,
      parallelCount: 1,
      streamResponse: false,
      timeoutSeconds: 30,
      enableSystemPrompt: false,
      systemPromptMode: 'specific'
    };

    const result = await insertBenchmarkRunToSupabase(sampleEntry);
    expect(result.success).toBe(false);
    expect(result.error).toContain('not configured');
  });

  it('initializes Supabase client when valid configuration is set', () => {
    setSupabaseConfig({
      url: 'https://test-project.supabase.co',
      anonKey: 'test-anon-key-12345'
    });

    const client = getSupabaseClient();
    expect(client).toBeDefined();
    expect(client).not.toBeNull();
  });

  it('rejects placeholder or malformed Supabase URLs and keys', () => {
    setSupabaseConfig({
      url: 'https://your-project-ref.supabase.co',
      anonKey: 'test-anon-key-12345'
    });
    expect(isSupabaseConfigured()).toBe(false);
    expect(getSupabaseClient()).toBeNull();

    setSupabaseConfig({
      url: 'https://test-project.supabase.co',
      anonKey: 'your-anon-public-api-key'
    });
    expect(isSupabaseConfigured()).toBe(false);

    setSupabaseConfig({
      url: 'not-a-valid-url',
      anonKey: 'test-anon-key-12345'
    });
    expect(isSupabaseConfigured()).toBe(false);
  });

  it('handles Failed to fetch errors gracefully without throwing or calling console.error', async () => {
    setSupabaseConfig({
      url: 'https://unreachable-project.supabase.co',
      anonKey: 'test-anon-key-12345'
    });

    const originalFetch = globalThis.fetch;
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch')) as typeof fetch;

    try {
      const sampleEntry: HistoryEntry = {
        id: 'test-run-network-err',
        timestamp: Date.now(),
        prompt: 'Test prompt',
        endpoint: 'http://localhost:4100/v1/chat/completions',
        results: [
          {
            id: 'res-net-1',
            modelName: 'model-a',
            status: 'success',
            output: 'Response A',
            metrics: {
              durationMs: 120,
              promptTokens: 5,
              completionTokens: 10,
              totalTokens: 15,
              tokensPerSecond: 80,
              ttfbMs: 30
            }
          }
        ],
        isParallel: false,
        parallelCount: 1,
        streamResponse: false,
        timeoutSeconds: 30,
        enableSystemPrompt: false,
        systemPromptMode: 'specific'
      };

      const result = await insertBenchmarkRunToSupabase(sampleEntry);
      expect(result.success).toBe(false);
      expect(result.error).toContain('Network error reaching Supabase');
      expect(errorSpy).not.toHaveBeenCalled();
    } finally {
      globalThis.fetch = originalFetch;
      errorSpy.mockRestore();
      warnSpy.mockRestore();
    }
  });
});
