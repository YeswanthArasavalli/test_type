import { afterEach, describe, expect, it, vi } from 'vitest';
import { getStoragePersistenceState, requestPersistentStorage } from './persistentStorage';

const originalStorage = Object.getOwnPropertyDescriptor(window.navigator, 'storage');

function setStorage(value: unknown) {
  Object.defineProperty(window.navigator, 'storage', { configurable: true, value });
}

afterEach(() => {
  if (originalStorage) Object.defineProperty(window.navigator, 'storage', originalStorage);
  else delete (window.navigator as unknown as { storage?: unknown }).storage;
  vi.restoreAllMocks();
});

describe('persistent storage helpers', () => {
  it('reports unsupported when the storage persistence API is unavailable', async () => {
    setStorage(undefined);
    expect(await getStoragePersistenceState()).toBe('unsupported');
    expect(await requestPersistentStorage()).toBe('unsupported');
  });

  it('reads persisted and temporary states from the browser', async () => {
    setStorage({ persisted: vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false) });
    expect(await getStoragePersistenceState()).toBe('persistent');
    expect(await getStoragePersistenceState()).toBe('temporary');
  });

  it('reports persistent when a request is granted and temporary when denied', async () => {
    const persist = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    setStorage({ persisted: vi.fn().mockResolvedValue(false), persist });
    expect(await requestPersistentStorage()).toBe('persistent');
    expect(await requestPersistentStorage()).toBe('temporary');
    expect(persist).toHaveBeenCalledTimes(2);
  });

  it('reports unsupported for requests when only persisted() exists', async () => {
    setStorage({ persisted: vi.fn().mockResolvedValue(false) });
    expect(await getStoragePersistenceState()).toBe('temporary');
    expect(await requestPersistentStorage()).toBe('unsupported');
  });

  it('handles browser errors without throwing', async () => {
    setStorage({ persisted: vi.fn().mockRejectedValue(new Error('denied')), persist: vi.fn().mockRejectedValue(new Error('denied')) });
    expect(await getStoragePersistenceState()).toBe('unknown');
    expect(await requestPersistentStorage()).toBe('unknown');
  });
});
