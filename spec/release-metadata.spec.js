const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');

describe('Release metadata handling', () => {
    for (const body of ['not json', '{}', '{"tag_name":42}']) {
        it(`falls back when release metadata is ${body}`, () => {
            const script = `
                const { EventEmitter } = require('events');
                const https = require('follow-redirects').https;
                const config = require('./src/modules/config');
                const downloader = require('./src/modules/downloader');
                const fs = require('fs');
                fs.mkdirSync = () => {};
                fs.createWriteStream = () => new EventEmitter();
                config.get = () => ({ cli: {} });
                config.update = () => {};
                let calls = 0;
                https.get = (url, options, callback) => {
                    const request = new EventEmitter();
                    if (typeof options === 'function') callback = options;
                    process.nextTick(() => {
                        if (++calls === 1) {
                            const response = new EventEmitter();
                            response.statusCode = 200;
                            callback(response);
                            response.emit('data', ${JSON.stringify(body)});
                            response.emit('end');
                        } else {
                            request.emit('error', new Error('download stopped for test'));
                        }
                    });
                    return request;
                };
                downloader.downloadAndUpdateBinaries()
                    .catch(() => process.exit(0));
            `;
            const result = spawnSync(process.execPath, ['-e', script], {
                cwd: path.resolve(__dirname, '..'), encoding: 'utf8', timeout: 5000
            });
            assert.strictEqual(result.status, 0, result.stderr);
            assert.ok((result.stdout + result.stderr).includes('Using nightly releases'));
        });
    }
});
