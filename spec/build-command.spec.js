const assert = require('assert');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

describe('neu build project commands', () => {
    let cwd;

    beforeEach(() => {
        cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'neu-build-'));
        fs.mkdirSync(path.join(cwd, 'resources'));
        fs.writeFileSync(path.join(cwd, 'resources', 'index.html'), 'previous build');
    });

    afterEach(() => fs.rmSync(cwd, { recursive: true, force: true }));

    function build(project, buildCommand, projectPath = '.') {
        const config = {
            modes: { window: {} },
            cli: {
                binaryName: 'app',
                resourcesPath: '/resources',
                [project]: { projectPath, buildCommand }
            }
        };
        fs.writeFileSync(path.join(cwd, 'neutralino.config.json'), JSON.stringify(config));
        return spawnSync(process.execPath, [path.resolve(__dirname, '../bin/neu.js'), 'build'], {
            cwd, encoding: 'utf8'
        });
    }

    for (const project of ['frontendLibrary', 'hostProject']) {
        it(`does not package stale resources if ${project} fails`, () => {
            const result = build(project, 'node -e "process.exit(7)"');
            assert.strictEqual(result.status, 1, result.stdout);
            assert.match(result.stderr, new RegExp(project + ' buildCommand failed with exit code 7'));
            assert.ok(!fs.existsSync(path.join(cwd, 'dist')));
        });

        it(`stops if the ${project} command cannot start`, () => {
            const result = build(project, 'node --version', 'missing-directory');
            assert.strictEqual(result.status, 1);
            assert.match(result.stderr, /ENOENT/);
            assert.doesNotMatch(result.stderr, /Unhandled 'error' event/);
            assert.ok(!fs.existsSync(path.join(cwd, 'dist')));
        });

        it(`packages resources after a successful ${project} build`, () => {
            const result = build(project, 'node -e "process.exit(0)"');
            assert.strictEqual(result.status, 0, result.stderr);
            const dir = project === 'hostProject' ? 'bin' : '';
            assert.ok(fs.existsSync(path.join(cwd, 'dist', 'app', dir, 'resources.neu')));
        });
    }
});
