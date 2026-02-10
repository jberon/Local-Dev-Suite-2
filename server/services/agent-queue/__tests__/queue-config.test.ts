import { describe, it, expect } from 'vitest';
import { QUEUE_CONFIG } from '../queue-config';

describe('QUEUE_CONFIG', () => {
  it('exports a config object with expected keys', () => {
    expect(QUEUE_CONFIG).toBeDefined();
    expect(typeof QUEUE_CONFIG).toBe('object');
  });

  it('has ringBufferCapacity as a positive number', () => {
    expect(QUEUE_CONFIG.ringBufferCapacity).toBeGreaterThan(0);
    expect(typeof QUEUE_CONFIG.ringBufferCapacity).toBe('number');
  });

  it('has maxRetries as a positive number', () => {
    expect(QUEUE_CONFIG.maxRetries).toBeGreaterThan(0);
  });

  it('has maxStreamChunks as a positive number', () => {
    expect(QUEUE_CONFIG.maxStreamChunks).toBeGreaterThan(0);
  });

  it('has streamChunkTruncateAt as a positive number', () => {
    expect(QUEUE_CONFIG.streamChunkTruncateAt).toBeGreaterThan(0);
  });

  it('has completionTimesHistory as a positive number', () => {
    expect(QUEUE_CONFIG.completionTimesHistory).toBeGreaterThan(0);
  });

  it('has defaultPriority between 1 and maxPriority', () => {
    expect(QUEUE_CONFIG.defaultPriority).toBeGreaterThanOrEqual(1);
    expect(QUEUE_CONFIG.defaultPriority).toBeLessThanOrEqual(QUEUE_CONFIG.maxPriority);
  });

  it('has maxPriority as a positive number', () => {
    expect(QUEUE_CONFIG.maxPriority).toBeGreaterThan(0);
  });

  it('has memoryThresholds object with expected keys', () => {
    const thresholds = QUEUE_CONFIG.memoryThresholds;
    expect(thresholds).toBeDefined();
    expect(typeof thresholds.gb128).toBe('number');
    expect(typeof thresholds.gb64).toBe('number');
    expect(typeof thresholds.gb48).toBe('number');
    expect(typeof thresholds.gb32).toBe('number');
    expect(typeof thresholds.gb16).toBe('number');
    expect(typeof thresholds.default).toBe('number');
  });

  it('has memoryThresholds in descending order', () => {
    const t = QUEUE_CONFIG.memoryThresholds;
    expect(t.gb128).toBeGreaterThanOrEqual(t.gb64);
    expect(t.gb64).toBeGreaterThanOrEqual(t.gb48);
    expect(t.gb48).toBeGreaterThanOrEqual(t.gb32);
    expect(t.gb32).toBeGreaterThanOrEqual(t.gb16);
    expect(t.gb16).toBeGreaterThanOrEqual(t.default);
  });

  it('has retryBackoffBaseMs less than retryBackoffMaxMs', () => {
    expect(QUEUE_CONFIG.retryBackoffBaseMs).toBeLessThan(QUEUE_CONFIG.retryBackoffMaxMs);
  });

  it('has retryBackoffBaseMs as a positive number', () => {
    expect(QUEUE_CONFIG.retryBackoffBaseMs).toBeGreaterThan(0);
  });

  it('has retryBackoffMaxMs as a positive number', () => {
    expect(QUEUE_CONFIG.retryBackoffMaxMs).toBeGreaterThan(0);
  });

  it('has sseDebounceMemoryDeltaGB as a positive number', () => {
    expect(QUEUE_CONFIG.sseDebounceMemoryDeltaGB).toBeGreaterThan(0);
  });

  it('has sseDebounceGpuDeltaPercent as a positive number', () => {
    expect(QUEUE_CONFIG.sseDebounceGpuDeltaPercent).toBeGreaterThan(0);
  });

  it('has sseJobRateLimit as a positive number', () => {
    expect(QUEUE_CONFIG.sseJobRateLimit).toBeGreaterThan(0);
  });

  it('has sseHeartbeatIntervalMs as a positive number', () => {
    expect(QUEUE_CONFIG.sseHeartbeatIntervalMs).toBeGreaterThan(0);
  });

  it('has sseResourcePollIntervalMs as a positive number', () => {
    expect(QUEUE_CONFIG.sseResourcePollIntervalMs).toBeGreaterThan(0);
  });

  it('has sseResourceMinIntervalMs as a positive number', () => {
    expect(QUEUE_CONFIG.sseResourceMinIntervalMs).toBeGreaterThan(0);
  });

  it('has sseResourceMinIntervalMs less than or equal to sseResourcePollIntervalMs', () => {
    expect(QUEUE_CONFIG.sseResourceMinIntervalMs).toBeLessThanOrEqual(QUEUE_CONFIG.sseResourcePollIntervalMs);
  });

  it('config values match expected defaults', () => {
    expect(QUEUE_CONFIG.ringBufferCapacity).toBe(500);
    expect(QUEUE_CONFIG.maxRetries).toBe(3);
    expect(QUEUE_CONFIG.maxStreamChunks).toBe(200);
    expect(QUEUE_CONFIG.streamChunkTruncateAt).toBe(100);
    expect(QUEUE_CONFIG.completionTimesHistory).toBe(50);
    expect(QUEUE_CONFIG.defaultPriority).toBe(5);
    expect(QUEUE_CONFIG.maxPriority).toBe(10);
    expect(QUEUE_CONFIG.retryBackoffBaseMs).toBe(1000);
    expect(QUEUE_CONFIG.retryBackoffMaxMs).toBe(30000);
    expect(QUEUE_CONFIG.sseHeartbeatIntervalMs).toBe(15000);
    expect(QUEUE_CONFIG.sseResourcePollIntervalMs).toBe(5000);
    expect(QUEUE_CONFIG.sseResourceMinIntervalMs).toBe(3000);
  });

  it('is a frozen-like plain object (not a class instance)', () => {
    expect(QUEUE_CONFIG.constructor).toBe(Object);
  });
});
