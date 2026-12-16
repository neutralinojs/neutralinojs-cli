const assert = require('assert');
const runner = require('./runner');
const fs = require('fs');

describe('Run neu build command and its options', () => {
    before(() => {
        runner.run('neu create test-app');
        process.chdir('test-app');
    });
    describe('Test neu build --help command', () => {
        it('returns output of neu build --help', async() => {
            let output = runner.run('neu  build --help');

            assert.equal(output.error, null);
            assert.equal(output.status, 0);
            assert.ok(typeof output.data == 'string');
            assert.ok(output.data.includes('Usage: neu build [options]'));
        });
    });
    describe('Test building binaries for supported platforms and resources.neu file', () => {
        it('populates ./dist directory with binaries', async() => {
            let output = runner.run('neu build');
            const binaries = fs.readdirSync('./dist/test-app/');

            assert.equal(output.error, null);
            assert.equal(output.status, 0);
            assert.ok(typeof output.data == 'string');
            assert.ok(output.data.includes('Application package was generated at the dist directory!'));
            assert.ok(binaries.includes('resources.neu') &&
                binaries.includes('test-app-linux_arm64') &&
                binaries.includes('test-app-linux_armhf') &&
                binaries.includes('test-app-linux_x64') &&
                binaries.includes('test-app-mac_x64') &&
                binaries.includes('test-app-mac_arm64') &&
                binaries.includes('test-app-mac_universal') &&
                binaries.includes('test-app-win_x64.exe'));
        });
        it('creates & populates ./dist directory with binaries and portable ZIP bundle', async() => {
            let output = runner.run('neu build --release');
            const applicationBundle = fs.readdirSync('./dist/');

            assert.equal(output.error, null);
            assert.equal(output.status, 0);
            assert.ok(typeof output.data == 'string');
            assert.ok(output.data.includes('Application package was generated at the dist directory!') &&
                output.data.includes('Making app bundle ZIP file'));
            assert.ok(applicationBundle.includes('test-app-release.zip'));
        });
        it('copies the current snapshot of the Neutralinojs storage to the application bundle', async() => {
            runner.run(' mkdir .storage') // .storage doesn't exist by default in the template
            let output = runner.run('neu build --copy-storage');
            const storageSnapshot = fs.readdirSync('./dist/test-app');

            assert.equal(output.error, null);
            assert.equal(output.status, 0);
            assert.ok(typeof output.data == 'string');
            assert.ok(output.data.includes('Application package was generated at the dist directory!') &&
                output.data.includes('Copying binaries') &&
                output.data.includes('Copying storage data'));
            assert.ok(storageSnapshot.includes('.storage'));
        });
        it('creates macOS app bundles when all macOS binaries are present', async() => {
            let output = runner.run('neu build --macos-bundle --clean');
            const binaries = fs.readdirSync('./dist/test-app/');

            assert.equal(output.error, null);
            assert.equal(output.status, 0);
            assert.ok(typeof output.data == 'string');
            assert.ok(output.data.includes('Application package was generated at the dist directory!') &&
                output.data.includes('Creating MacOS app bundles...'));
            assert.ok(binaries.includes('test-app-mac_x64.app') &&
                binaries.includes('test-app-mac_arm64.app') &&
                binaries.includes('test-app-mac_universal.app'));
            assert.ok(!binaries.includes('test-app-mac_x64') &&
                !binaries.includes('test-app-mac_arm64') &&
                !binaries.includes('test-app-mac_universal'));
            assert.ok(!fs.existsSync('./.tmp'));
        });
        it('creates macOS app bundles when some macOS binaries are missing', async() => {
            const macX64Path = './bin/neutralino-mac_x64';
            const backupPath = './neutralino-mac_x64.bak';
            fs.renameSync(macX64Path, backupPath);

            try {
                let output = runner.run('neu build --macos-bundle --clean');
                const binaries = fs.readdirSync('./dist/test-app/');

                assert.equal(output.error, null);
                assert.equal(output.status, 0);
                assert.ok(typeof output.data == 'string');
                assert.ok(output.data.includes('Application package was generated at the dist directory!') &&
                    output.data.includes('Creating MacOS app bundles...'));
                assert.ok(!binaries.includes('test-app-mac_x64') &&
                    !binaries.includes('test-app-mac_x64.app'));
                assert.ok(binaries.includes('test-app-mac_arm64.app') &&
                    binaries.includes('test-app-mac_universal.app'));
                assert.ok(!fs.existsSync('./.tmp'));
            }
            finally {
                if (fs.existsSync(backupPath)) {
                    fs.renameSync(backupPath, macX64Path);
                }
            }
        });
    });
    after(() => {
        process.chdir('..');
        runner.cleanup();
    });
});
