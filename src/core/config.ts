import { homedir } from 'node:os';
import { join } from 'node:path';
import type { ASPConfig } from './types.js';

/**
 * Resolve the ASP configuration from environment variables and defaults.
 */
export function getConfig(): ASPConfig {
    const dataDir = resolveDataDir();
    return {
        dataDir,
        dbPath: join(dataDir, 'asp.db'),
        logLevel: resolveLogLevel(),
        filterRulesPath: join(dataDir, 'filter-rules.json'),
    };
}

function resolveDataDir(): string {
    const envDir = process.env.ASP_DATA_DIR;
    if (envDir) {
        // Expand ~ to home directory
        if (envDir.startsWith('~')) {
            return join(homedir(), envDir.slice(1));
        }
        return envDir;
    }
    return join(homedir(), '.asp');
}

function resolveLogLevel(): ASPConfig['logLevel'] {
    const level = process.env.ASP_LOG_LEVEL?.toLowerCase();
    if (level === 'debug' || level === 'info' || level === 'warn' || level === 'error') {
        return level;
    }
    return 'info';
}
