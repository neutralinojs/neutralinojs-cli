const assert = require('assert');
const {spawnSync} = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const asar = require('@electron/asar');

describe('Build resource staging', () => {
    it('keeps project temporary files out of the resource archive and intact', () => {
        const project = fs.mkdtempSync(path.join(os.tmpdir(), 'neu-build-test-'));
        const cli = path.resolve(__dirname, '../bin/neu.js');

        try {
            fs.mkdirSync(path.join(project, 'resources'));
            fs.mkdirSync(path.join(project, '.tmp'));
            fs.writeFileSync(path.join(project, 'resources/index.html'), '<p>App</p>');
            fs.writeFileSync(path.join(project, '.tmp/runtime-marker.txt'), 'test marker');
            fs.writeFileSync(path.join(project, 'neutralino.config.json'), JSON.stringify({
                cli: {binaryName: 'sample', resourcesPath: '/resources/'},
                modes: {window: {}}
            }));

            const result = spawnSync(process.execPath, [cli, 'build'], {
                cwd: project,
                encoding: 'utf8'
            });
            assert.ifError(result.error);
            assert.strictEqual(result.status, 0, result.stdout + result.stderr);

            const archive = path.join(project, 'dist/sample/resources.neu');
            assert.strictEqual(asar.extractFile(archive, 'resources/index.html').toString(), '<p>App</p>');
            assert(!asar.listPackage(archive).some((entry) => entry.endsWith('runtime-marker.txt')));
            assert.strictEqual(fs.readFileSync(path.join(project, '.tmp/runtime-marker.txt'), 'utf8'), 'test marker');
        } finally {
            fs.rmSync(project, {recursive: true, force: true});
        }
    });
});
