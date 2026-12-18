const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const asar = require('@electron/asar');

describe('Client library packaging', () => {
    for (const ext of ['js', 'mjs']) {
        it('keeps the .' + ext + ' client and excludes its declaration', () => {
            const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'neu-build-'));
            const client = 'resources/neutralino.' + ext;
            try {
                fs.mkdirSync(path.join(dir, 'resources'));
                fs.writeFileSync(path.join(dir, client), 'export {};');
                fs.writeFileSync(path.join(dir, 'resources/neutralino.d.ts'), 'export {};');
                fs.writeFileSync(path.join(dir, 'neutralino.config.json'), JSON.stringify({
                    modes: { window: {} },
                    cli: { binaryName: 'demo', resourcesPath: 'resources', clientLibrary: client }
                }));
                execFileSync(process.execPath, [path.join(__dirname, '../bin/neu.js'), 'build'], { cwd: dir });
                const files = asar.listPackage(path.join(dir, 'dist/demo/resources.neu'))
                    .map(file => path.basename(file));
                assert.ok(files.includes(path.basename(client)));
                assert.ok(!files.includes('neutralino.d.ts'));
            }
            finally {
                fs.rmSync(dir, { recursive: true, force: true });
            }
        });
    }
});
