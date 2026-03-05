#!/usr/bin/env node

/**
 * ASP MCP Server CLI Entry Point
 *
 * Starts the ASP MCP Server using stdio transport.
 * Agent connects via stdin/stdout (standard MCP protocol).
 *
 * Environment variables:
 *   ASP_DATA_DIR  - Data storage directory, default ~/.asp
 *   ASP_LOG_LEVEL - Log level (debug/info/warn/error), default info
 */

import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { getConfig } from '../src/core/config.js';
import { createServer } from '../src/server.js';

async function main() {
    const config = getConfig();

    if (config.logLevel === 'debug') {
        console.error(`[ASP] Starting ASP MCP Server v0.1.0`);
        console.error(`[ASP] Data directory: ${config.dataDir}`);
        console.error(`[ASP] Database: ${config.dbPath}`);
    }

    const { server } = createServer({ config });

    const transport = new StdioServerTransport();
    await server.connect(transport);

    if (config.logLevel === 'debug') {
        console.error('[ASP] Server started and connected via stdio');
    }

    // Graceful shutdown
    const shutdown = async () => {
        if (config.logLevel === 'debug') {
            console.error('[ASP] Shutting down...');
        }
        await server.close();
        process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
}

main().catch((error) => {
    console.error('[ASP] Fatal error:', error);
    process.exit(1);
});
