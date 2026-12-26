export type StoragePersistenceState = 'persistent' | 'temporary' | 'unsupported' | 'unknown';

export function hasPersistentStorageApi(): boolean {
  return typeof navigator !== 'undefined' && Boolean(navigator.storage) && typeof navigator.storage.persisted === 'function';
}

export async function getStoragePersistenceState(): Promise<StoragePersistenceState> {
  if (!hasPersistentStorageApi()) return 'unsupported';
  try {
    return await navigator.storage.persisted() ? 'persistent' : 'temporary';
  } catch {
    return 'unknown';
  }
}

export async function requestPersistentStorage(): Promise<StoragePersistenceState> {
  if (typeof navigator === 'undefined' || !navigator.storage || typeof navigator.storage.persist !== 'function') return 'unsupported';
  try {
    return await navigator.storage.persist() ? 'persistent' : 'temporary';
  } catch {
    return 'unknown';
  }
}
