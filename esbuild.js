const esbuild = require('esbuild');

const production = process.argv.includes('--production');
const watch = process.argv.includes('--watch');

const problemMatcherPlugin = {
    name: 'esbuild-problem-matcher',

    setup(build) {
        build.onStart(() => {
            console.log(`[${build.initialOptions.platform}] build started`);
        });

        build.onEnd((result) => {
            for (const error of result.errors) {
                console.error(`✘ ${error.text}`);
                if (error.location) {
                    console.error(
                        `${error.location.file}:${error.location.line}:${error.location.column}`
                    );
                }
            }

            console.log(`[${build.initialOptions.platform}] build finished`);
        });
    }
};

async function main() {
    const extensionContext = await esbuild.context({
        entryPoints: ['src/extension.ts'],
        bundle: true,
        format: 'cjs',
        minify: production,
        sourcemap: !production,
        sourcesContent: false,
        platform: 'node',
        outfile: 'dist/extension.js',
        external: ['vscode'],
        logLevel: 'silent',
        plugins: [problemMatcherPlugin]
    });

    const webviewContext = await esbuild.context({
        entryPoints: ['media/js/main.js'],
        bundle: true,
        format: 'iife',
        minify: production,
        sourcemap: !production,
        platform: 'browser',
        target: ['es2020'],
        outfile: 'dist/webview.js',
        logLevel: 'silent',
        plugins: [problemMatcherPlugin]
    });

    if (watch) {
        await Promise.all([
            extensionContext.watch(),
            webviewContext.watch()
        ]);

        console.log('MOURNIX extension and webview are watching for changes.');
    } else {
        try {
            await Promise.all([
                extensionContext.rebuild(),
                webviewContext.rebuild()
            ]);

            console.log('MOURNIX extension and webview built successfully.');
        } finally {
            await Promise.all([
                extensionContext.dispose(),
                webviewContext.dispose()
            ]);
        }
    }
}

main().catch(error => {
    console.error(error);
    process.exit(1);
});
