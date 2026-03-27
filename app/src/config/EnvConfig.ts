/**
 * Centralized environment configuration module.
 *
 * Every function reads from `process.env` at call-time so production code
 * never caches stale values, and tests can simply mock individual functions
 * via `jest.mock('../../config/EnvConfig')` instead of mutating process.env.
 *
 * Design rules:
 *  - Each function encapsulates ONE piece of env-dependent logic.
 *  - No function stores results — always reads fresh from process.env.
 *  - All functions are named exports so they are independently mockable.
 */

// ---------------------------------------------------------------------------
// Storage type detection
// ---------------------------------------------------------------------------

/** True when `ATTACHMENT_SAVE_DIR` is set (non-empty). */
export function isLocal(): boolean {
  return !!process.env.ATTACHMENT_SAVE_DIR;
}

/** True when `ATTACHMENT_BUCKET` is set (non-empty). */
export function isS3(): boolean {
  return !!process.env.ATTACHMENT_BUCKET;
}

/**
 * Resolves the effective storage type.
 *
 * Precedence: S3 wins when both are set (matches StorageStrategySelector).
 * Returns `null` when neither is configured.
 */
export function getStorageType(): 'local' | 's3' | null {
  if (isS3()) return 's3';
  if (isLocal()) return 'local';
  return null;
}

// ---------------------------------------------------------------------------
// Individual env getters
// ---------------------------------------------------------------------------

/** Returns the local attachment save directory (raw value, may be empty). */
export function getAttachmentSaveDir(): string {
  return (process.env.ATTACHMENT_SAVE_DIR || '').trim();
}

/** Returns the S3 bucket name (raw value, may be empty). */
export function getAttachmentBucket(): string {
  return (process.env.ATTACHMENT_BUCKET || '').trim();
}

/** Returns the S3 object prefix (may be empty). */
export function getAttachmentPrefix(): string {
  return (process.env.ATTACHMENT_PREFIX || '').trim();
}

/** Returns the configured AWS region, defaulting to `us-east-1`. */
export function getAwsRegion(): string {
  return process.env.AWS_REGION || 'us-east-1';
}

// ---------------------------------------------------------------------------
// Size limits
// ---------------------------------------------------------------------------

/**
 * Returns the maximum attachment size in MB.
 *
 * Priority chain:
 *  1. Explicit `overrideMB` parameter (when > 0)
 *  2. `MAX_ATTACHMENT_SIZE_MB` environment variable
 *  3. Default `10`
 */
export function getMaxSizeMB(overrideMB?: number): number {
  if (overrideMB !== undefined && overrideMB > 0) {
    return overrideMB;
  }

  const raw = process.env.MAX_ATTACHMENT_SIZE_MB;
  if (raw) {
    const parsed = parseFloat(raw);
    if (!isNaN(parsed) && parsed > 0) {
      return parsed;
    }
  }

  return 10;
}

/** Convenience: max attachment size in bytes. */
export function getMaxSizeBytes(overrideMB?: number): number {
  return getMaxSizeMB(overrideMB) * 1024 * 1024;
}

// ---------------------------------------------------------------------------
// STORAGE_TYPE (used by ConfigService error branching)
// ---------------------------------------------------------------------------

/** Returns raw `STORAGE_TYPE` env value (may be undefined). */
export function getStorageTypeEnv(): string | undefined {
  return process.env.STORAGE_TYPE;
}
