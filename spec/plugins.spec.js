const assert = require('assert');
const fs = require('fs');
const runner = require('./runner');

describe('Run neu plugins command and its options', () => {
    describe('Test neu plugins --help command', () => {
        it('returns output of neu plugins --help', async() => {
            let output = runner.run('neu plugins --help');

            assert.equal(output.error, null);
            assert.equal(output.status, 0);
            assert.ok(typeof output.data == 'string');
            assert.ok(output.data.includes('Usage: neu plugins [options] [plugin]'));
        });
    });
    describe('Test neu plugins --add command', () => {
        it('returns output of neu plugins --add command and adds corresponding plugin', async() => {
            let output = runner.run('neu plugins --add @neutralinojs/appify');

            assert.equal(output.error, null);
            assert.equal(output.status, 0);
            assert.ok(typeof output.data == 'string');
            assert.ok(output.data.includes('neu: INFO @neutralinojs/appify was installed!'));
        });
    });
    describe('Test neu plugins command', () => {
        it('returns list of all installed neu plugins', async() => {
            let output = runner.run('neu plugins');

            assert.equal(output.error, null);
            assert.equal(output.status, 0);
            assert.ok(typeof output.data == 'string');
            assert.ok(output.data.includes('@neutralinojs/appify'));
        });
    });
    describe('Test neu plugins --remove command', () => {
        it('returns output of neu plugins --remove command and removes corresponding plugin', async() => {
            let output = runner.run('neu plugins --remove @neutralinojs/appify');

            assert.equal(output.error, null);
            assert.equal(output.status, 0);
            assert.ok(typeof output.data == 'string');
            assert.ok(output.data.includes('neu: INFO @neutralinojs/appify was uninstalled!'));
        });
    });
    describe('Test neu plugins --remove --test with a plugin name', () => {
        it('removes an installed plugin by name', async() => {
            runner.run('neu plugins --add @neutralinojs/appify');
            let output = runner.run('neu plugins --remove @neutralinojs/appify --test');

            assert.ok(output.data.includes('was uninstalled!'));
        });
    });
    describe('Test neu plugins --test with a relative path', () => {
        const pluginDir = 'test-local-plugin';

        before(() => {
            fs.mkdirSync(pluginDir, { recursive: true });
            fs.writeFileSync(`${pluginDir}/package.json`, JSON.stringify({
                name: 'neu-test-local-plugin', version: '1.0.0', main: 'index.js'
            }));
            fs.writeFileSync(`${pluginDir}/index.js`,
                "module.exports = { command: 'local-test', register: () => {} };");
        });

        after(() => fs.rmSync(pluginDir, { recursive: true, force: true }));

        it('adds and removes the plugin', async() => {
            let added = runner.run(`neu plugins --add ./${pluginDir} --test`);
            assert.ok(added.data.includes('was installed! in test mode'));

            let removed = runner.run(`neu plugins --remove ./${pluginDir} --test`);
            assert.ok(removed.data.includes('was uninstalled!'));
        });
    });
});
