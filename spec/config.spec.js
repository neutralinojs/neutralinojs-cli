const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const config = require('../src/modules/config');
const constants = require('../src/constants');

describe('Config file selection', () => {
    const originalArgs = process.argv;
    const originalFile = constants.files.configFile;
    let dir, appFile;

    before(() => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'neu-config-'));
        constants.files.configFile = path.join(dir, 'neutralino.config.json');
        appFile = path.join(dir, 'app.json');
        fs.writeFileSync(constants.files.configFile, '{"name":"project"}');
        fs.writeFileSync(appFile, '{"name":"app"}');
    });

    afterEach(() => {
        process.argv = originalArgs;
    });

    after(() => {
        fs.unlinkSync(constants.files.configFile);
        fs.unlinkSync(appFile);
        fs.rmdirSync(dir);
        constants.files.configFile = originalFile;
    });

    it('ignores --config-file forwarded to the app', () => {
        process.argv = ['node', 'neu', 'run', '--', '--config-file', appFile];
        assert.strictEqual(config.get().name, 'project');
    });

    it('respects an explicit build config', () => {
        process.argv = ['node', 'neu', 'build', '--config-file', appFile];
        assert.strictEqual(config.get().name, 'app');
    });
});
