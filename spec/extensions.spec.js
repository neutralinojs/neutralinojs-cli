const assert = require('assert')
const { spawnSync } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')

describe('Packaging extension symlinks', function () {
  it('preserves relative links when rebuilding a release', function () {
    if (process.platform === 'win32') this.skip()

    const app = fs.mkdtempSync(path.join(os.tmpdir(), 'neu-extension-'))
    const cli = path.resolve(__dirname, '../bin/neu.js')
    const versions = path.join(app, 'extensions/example/Versions')
    const sourceFile = path.join(versions, '3.11/fixture.txt')
    const output = path.join(app, 'dist/sample/extensions/example/Versions')

    function build() {
      const result = spawnSync(process.execPath, [cli, 'build', '--release'], {
        cwd: app,
        encoding: 'utf8',
      })
      assert.ifError(result.error)
      assert.strictEqual(result.status, 0, result.stdout + result.stderr)
    }

    try {
      fs.writeFileSync(
        path.join(app, 'neutralino.config.json'),
        JSON.stringify({
          cli: {
            binaryName: 'sample',
            resourcesPath: '/resources/',
            extensionsPath: '/extensions/',
            extensionsExclude: 'ignored\\.txt$',
          },
          modes: { window: { icon: '' } },
        }),
      )
      fs.mkdirSync(path.join(app, 'resources'))
      fs.writeFileSync(path.join(app, 'resources/index.html'), '<p>sample</p>')
      fs.mkdirSync(path.dirname(sourceFile), { recursive: true })
      fs.writeFileSync(sourceFile, 'first build')
      fs.writeFileSync(path.join(versions, 'ignored.txt'), 'excluded')
      fs.symlinkSync('3.11', path.join(versions, 'Current'))

      build()
      assert.strictEqual(fs.readlinkSync(path.join(output, 'Current')), '3.11')
      assert.strictEqual(
        fs.readFileSync(path.join(output, 'Current/fixture.txt'), 'utf8'),
        'first build',
      )

      fs.writeFileSync(sourceFile, 'second build')
      build()
      assert.strictEqual(fs.readlinkSync(path.join(output, 'Current')), '3.11')
      assert.strictEqual(
        fs.readFileSync(path.join(output, 'Current/fixture.txt'), 'utf8'),
        'second build',
      )
      assert(!fs.existsSync(path.join(output, 'ignored.txt')))
      assert(fs.existsSync(path.join(app, 'dist/sample-release.zip')))
    } finally {
      fs.rmSync(app, { recursive: true, force: true })
    }
  })
})
