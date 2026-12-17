const assert = require('assert')
const childProcess = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')

describe('pluginloader command injection protection', () => {
  const pluginloaderPath = require.resolve('../src/plugins/pluginloader')
  const originalExecFile = childProcess.execFile
  let recordedCalls = []
  let storedPlugins = []
  let pluginloader

  beforeEach(() => {
    recordedCalls = []
    storedPlugins = []

    childProcess.execFile = (file, args, options, callback) => {
      recordedCalls.push({ file, args, options })
      if (typeof options === 'function') {
        callback = options
      }
      callback(null, '', '')
    }

    delete require.cache[pluginloaderPath]
    const configstorePath = require.resolve('configstore')
    require.cache[configstorePath] = {
      id: configstorePath,
      filename: configstorePath,
      loaded: true,
      exports: function MockConfigstore() {
        return {
          has: key => key === 'plugins' && storedPlugins.length > 0,
          get: key => (key === 'plugins' ? [...storedPlugins] : undefined),
          set: (key, val) => {
            if (key === 'plugins') storedPlugins = val
          },
        }
      },
    }

    pluginloader = require(pluginloaderPath)
  })

  afterEach(() => {
    childProcess.execFile = originalExecFile
    delete require.cache[pluginloaderPath]
    delete require.cache[require.resolve('configstore')]
  })

  const maliciousInputs = [
    'foo; echo injected',
    'foo && echo injected',
    'foo | echo injected',
    'foo$(whoami)',
    'foo`whoami`',
    'foo "bar"',
    "foo 'bar'",
    'foo bar',
    '--ignore-scripts',
    '-g',
    '',
    'foo\necho injected',
  ]

  const extractNpmArgs = call => {
    if (call.file === process.execPath) {
      assert.ok(call.args[0].endsWith('.js'))
      return call.args.slice(1)
    }
    assert.strictEqual(call.file, 'npm')
    return call.args
  }

  it('rejects malicious plugin names in add() without invoking npm', async () => {
    for (const badInput of maliciousInputs) {
      await assert.rejects(
        () => pluginloader.add(badInput),
        /Invalid plugin name:/,
      )
    }
    assert.strictEqual(recordedCalls.length, 0)
  })

  it('rejects malicious plugin names in remove() without invoking npm', async () => {
    for (const badInput of maliciousInputs) {
      await assert.rejects(
        () => pluginloader.remove(badInput),
        /Invalid plugin name:/,
      )
    }
    assert.strictEqual(recordedCalls.length, 0)
  })

  it('accepts valid unscoped, scoped, and versioned package names with shell: false', async () => {
    const validInputs = [
      'neutralino-plugin-demo',
      '@neutralinojs/appify',
      '@neutralinojs/appify@1.2.3',
      'demo_plugin@latest',
    ]

    for (const pkg of validInputs) {
      await pluginloader.add(pkg)
    }

    assert.strictEqual(recordedCalls.length, validInputs.length)
    validInputs.forEach((pkg, idx) => {
      assert.strictEqual(recordedCalls[idx].options.shell, false)
      assert.deepStrictEqual(extractNpmArgs(recordedCalls[idx]), [
        'install',
        pkg,
      ])
      assert.strictEqual(
        path.resolve(recordedCalls[idx].options.cwd),
        path.resolve(__dirname, '../'),
      )
    })

    await pluginloader.remove('@neutralinojs/appify')
    const lastCall = recordedCalls[recordedCalls.length - 1]
    assert.strictEqual(lastCall.options.shell, false)
    assert.deepStrictEqual(extractNpmArgs(lastCall), [
      'uninstall',
      '--save',
      '@neutralinojs/appify',
    ])
  })

  it('handles local plugin paths with spaces safely in addTest() with shell: false', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'neu plugin test '))
    const pluginDir = path.join(tmpRoot, 'my & spaced plugin')
    fs.mkdirSync(pluginDir, { recursive: true })
    fs.writeFileSync(
      path.join(pluginDir, 'package.json'),
      JSON.stringify({ name: 'spaced-test-plugin', version: '1.0.0' }),
    )

    try {
      await pluginloader.addTest(pluginDir)

      assert.strictEqual(recordedCalls.length, 2)
      assert.strictEqual(recordedCalls[0].options.shell, false)
      assert.strictEqual(
        path.resolve(recordedCalls[0].options.cwd),
        path.resolve(pluginDir),
      )
      assert.deepStrictEqual(extractNpmArgs(recordedCalls[0]), ['link'])

      assert.strictEqual(recordedCalls[1].options.shell, false)
      assert.strictEqual(
        path.resolve(recordedCalls[1].options.cwd),
        path.resolve(__dirname, '../'),
      )
      assert.deepStrictEqual(extractNpmArgs(recordedCalls[1]), [
        'install',
        pluginDir,
      ])
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true })
    }
  })

  it('does not modify config when add() npm installation fails', async () => {
    childProcess.execFile = (file, args, options, callback) => {
      recordedCalls.push({ file, args, options })
      if (typeof options === 'function') {
        callback = options
      }
      callback(new Error('install failed'), '', 'npm ERR! 404 Not Found')
    }

    await assert.rejects(
      () => pluginloader.add('nonexistent-plugin'),
      /npm ERR! 404 Not Found/,
    )
    assert.strictEqual(recordedCalls.length, 1)
    assert.deepStrictEqual(storedPlugins, [])
  })

  it('does not modify config when remove() npm uninstallation fails', async () => {
    storedPlugins = ['@neutralinojs/appify']
    childProcess.execFile = (file, args, options, callback) => {
      recordedCalls.push({ file, args, options })
      if (typeof options === 'function') {
        callback = options
      }
      callback(new Error('uninstall failed'), '', 'npm ERR! uninstall error')
    }

    await assert.rejects(
      () => pluginloader.remove('@neutralinojs/appify'),
      /npm ERR! uninstall error/,
    )
    assert.strictEqual(recordedCalls.length, 1)
    assert.deepStrictEqual(storedPlugins, ['@neutralinojs/appify'])
  })

  it('validates plugin names and uses shell: false in removeTest()', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'neu remove test '))
    const badDir = path.join(tmpRoot, 'bad-plugin')
    const goodDir = path.join(tmpRoot, 'good-plugin')
    fs.mkdirSync(badDir, { recursive: true })
    fs.mkdirSync(goodDir, { recursive: true })
    fs.writeFileSync(
      path.join(badDir, 'package.json'),
      JSON.stringify({ name: 'bad; rm -rf /', version: '1.0.0' }),
    )
    fs.writeFileSync(
      path.join(goodDir, 'package.json'),
      JSON.stringify({ name: 'valid-test-plugin', version: '1.0.0' }),
    )
    storedPlugins = ['bad; rm -rf /', 'valid-test-plugin']

    try {
      await assert.rejects(
        () => pluginloader.removeTest(badDir),
        /Invalid plugin name:/,
      )
      assert.strictEqual(recordedCalls.length, 0)

      await pluginloader.removeTest(goodDir)
      assert.strictEqual(recordedCalls.length, 2)
      assert.strictEqual(recordedCalls[0].options.shell, false)
      assert.deepStrictEqual(extractNpmArgs(recordedCalls[0]), [
        'rm',
        '-g',
        'valid-test-plugin',
      ])
      assert.strictEqual(recordedCalls[1].options.shell, false)
      assert.deepStrictEqual(extractNpmArgs(recordedCalls[1]), [
        'uninstall',
        'valid-test-plugin',
      ])
      assert.deepStrictEqual(storedPlugins, ['bad; rm -rf /'])
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true })
    }
  })
})
