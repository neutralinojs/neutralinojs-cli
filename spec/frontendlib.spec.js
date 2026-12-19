const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const frontendlib = require('../src/modules/frontendlib');

describe('Frontend client URL', () => {
    for (const [root, expected] of [
        ['/resources', '/js/neutralino.js'],
        ['/resources/', '/js/neutralino.js'],
        ['resources/', '/js/neutralino.js'],
        ['/res', '/resources/js/neutralino.js'],
        ['/', '/resources/js/neutralino.js']
    ]) {
        it('patches and restores the script with documentRoot ' + root, async () => {
            const cwd = process.cwd();
            const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'neu-frontend-'));
            const html = '<script src="/neutralino.js"></script>';
            try {
                process.chdir(dir);
                fs.mkdirSync('resources/js', { recursive: true });
                fs.writeFileSync('resources/js/neutralino.js', '');
                fs.writeFileSync('index.html', html);
                fs.writeFileSync('neutralino.config.json', JSON.stringify({
                    documentRoot: root,
                    cli: {
                        resourcesPath: '/resources',
                        clientLibrary: '/resources/js/neutralino.js',
                        frontendLibrary: { patchFile: '/index.html' }
                    }
                }));
                await frontendlib.bootstrap(8080);
                const patched = fs.readFileSync('index.html', 'utf8');
                frontendlib.cleanup();
                assert.strictEqual(fs.readFileSync('index.html', 'utf8'), html);
                assert.strictEqual(patched, '<script src="http://localhost:8080' + expected + '"></script>');
            }
            finally {
                process.chdir(cwd);
                fs.rmSync(dir, { recursive: true, force: true });
            }
        });
    }
});
