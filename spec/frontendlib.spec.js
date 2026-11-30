const assert = require('assert')
const ports = require('tcp-port-used')
const config = require('../src/modules/config')
const frontendlib = require('../src/modules/frontendlib')

describe('Waiting for the frontend development server', () => {
  const originalGetConfig = config.get
  const originalWaitForPort = ports.waitUntilUsedOnHost

  afterEach(() => {
    config.get = originalGetConfig
    ports.waitUntilUsedOnHost = originalWaitForPort
  })

  async function wait(frontendOptions) {
    config.get = () => ({
      cli: {
        frontendLibrary: {
          devUrl: 'http://127.0.0.1:5173',
          ...frontendOptions,
        },
      },
    })

    const portChecks = []
    ports.waitUntilUsedOnHost = async (...args) => {
      portChecks.push(args)
    }

    await frontendlib.waitForFrontendLibApp()
    return portChecks
  }

  it('skips polling when the timeout is zero', async () => {
    assert.deepStrictEqual(await wait({ waitTimeout: 0 }), [])
  })

  it('honors a positive timeout', async () => {
    assert.deepStrictEqual(await wait({ waitTimeout: 5000 }), [
      [5173, '127.0.0.1', 200, 5000],
    ])
  })

  it('uses the default timeout when none is configured', async () => {
    assert.deepStrictEqual(await wait({}), [[5173, '127.0.0.1', 200, 30000]])
  })
})
