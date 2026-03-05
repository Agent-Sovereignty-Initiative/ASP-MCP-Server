import { defineConfig } from 'tsup';

export default defineConfig({
    entry: {
        'src/index': 'src/index.ts',
        'bin/asp-server': 'bin/asp-server.ts',
    },
    format: ['esm', 'cjs'],
    dts: true,
    clean: true,
    sourcemap: true,
    target: 'node18',
    splitting: false,
    banner: ({ format }) => {
        if (format === 'esm') {
            return {
                js: '',
            };
        }
        return {};
    },
});
