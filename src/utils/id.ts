import { randomBytes } from 'node:crypto';

/**
 * Generate a prefixed random ID.
 * Format: {prefix}_{8 hex chars}
 */
export function generateId(prefix: 'skill' | 'audit' | 'license'): string {
    const hex = randomBytes(4).toString('hex');
    return `${prefix}_${hex}`;
}
