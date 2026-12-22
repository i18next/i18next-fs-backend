import expect from 'expect.js'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import Backend from '../index.js'

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

describe('write queue', () => {
  let dir
  let backend

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'i18next-fs-backend-'))
    backend = new Backend({}, { addPath: join(dir, '{{lng}}', '{{ns}}.missing.json') })
  })

  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  it('writes while missing keys keep arriving faster than the debounce', async () => {
    let called = 0
    const written = []
    for (let i = 0; i < 16; i++) {
      written.push(new Promise((resolve) => {
        backend.create('en', 'ns', `key${i}`, 'v', () => {
          called++
          resolve()
        })
      }))
      await wait(100)
    }
    // still within the debounce of the last key
    expect(existsSync(join(dir, 'en', 'ns.missing.json'))).to.be(true)
    expect(called).to.be.greaterThan(0)

    await Promise.all(written)
    expect(called).to.be(16)
    expect(Object.keys(JSON.parse(readFileSync(join(dir, 'en', 'ns.missing.json'), 'utf8')))).to.have.length(16)
  }).timeout(5000)

  it('keeps no entries once everything is written or dropped', async () => {
    await new Promise((resolve) => backend.create('en', 'ns', 'key', 'v', resolve))
    await new Promise((resolve) => backend.create('../en', 'ns', 'key', 'v', resolve))
    await new Promise((resolve) => backend.create('en', '__proto__', 'key', 'v', resolve))
    expect(backend.queuedWrites).to.eql({})
    expect(backend.locks).to.eql({})
  })

  it('calls the callback of a dropped write', async () => {
    const dropped = []
    backend.create('../en', 'ns', 'key', 'v', () => dropped.push('unsafe lng'))
    backend.create('en', '../ns', 'key', 'v', () => dropped.push('unsafe ns'))
    backend.create('__proto__', 'ns', 'key', 'v', () => dropped.push('__proto__ lng'))
    backend.create('en', '__proto__', 'key', 'v', () => dropped.push('__proto__ ns'))
    await wait(400)
    expect(dropped.sort()).to.eql(['__proto__ lng', '__proto__ ns', 'unsafe lng', 'unsafe ns'])
  })

  it('leaves Object.prototype alone when it drops a write', async () => {
    await new Promise((resolve) => backend.create('__proto__', 'toString', 'key', 'v', resolve))
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, 'toString')).to.be(true)
  })

  it('can write again from the callback of a dropped write', async () => {
    let called = 0
    backend.create(['../en', 'de'], 'ns', 'key', 'v')
    backend.create('../en', 'ns', 'key', 'v', () => {
      called++
      backend.write()
    })
    backend.write()
    expect(called).to.be(1)
    await wait(100)
  })

  it('calls the callback once when there is nothing to write', () => {
    let called = 0
    backend.create([], 'ns', 'key', 'v', () => { called++ })
    backend.save('en', 'ns', {}, () => { called++ })
    expect(called).to.be(2)
  })
})
