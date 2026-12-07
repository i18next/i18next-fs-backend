import expect from 'expect.js'
import { dirname, join } from 'path'
import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { fileURLToPath } from 'url'
const __dirname = dirname(fileURLToPath(import.meta.url))
import i18next from 'i18next'
import Backend from '../index.js'
import { writeFile } from '../lib/writeFile.js'
import { readFile } from '../lib/readFile.js'

i18next.init({ fallbackLng: 'en', ns: 'test' })

describe('BackendConnector with js', () => {
  let connector

  before((done) => {
    connector = i18next.services.backendConnector
    connector.backend = new Backend(i18next.services, {
      loadPath: `${__dirname}/locales/{{lng}}/{{ns}}.js`,
      addPath: `${__dirname}/locales/{{lng}}/{{ns}}.js`
    })
    writeFile(`${__dirname}/locales/en/test.js`, { key: 'passing' }).then(done).catch(done)
  })

  after((done) => {
    writeFile(`${__dirname}/locales/en/test.js`, { key: 'passing' }).then(done).catch(done)
  })

  describe('#load', () => {
    it('should load data', (done) => {
      connector.load(['en'], ['test'], (err) => {
        expect(err).not.to.be.ok()
        expect(connector.store.getResourceBundle('en', 'test')).to.eql({
          key: 'passing'
        })
        done()
      })
    })
  })

  describe('#saveMissing', () => {
    it('should load data', (done) => {
      connector.backend.create(['en'], 'test', 'newKey', 'fallback; of new key', (err) => {
        expect(err).not.to.be.ok()
        connector.backend.read(['en'], ['test'], (err, ns) => {
          expect(err).not.to.be.ok()
          expect(ns).to.eql({
            key: 'passing',
            newKey: 'fallback; of new key'
          })
          done()
        })
      })
    })
  })
})

describe('reading a js file written by hand', () => {
  let dir

  before(() => {
    dir = mkdtempSync(join(tmpdir(), 'i18next-fs-backend-js-'))
  })

  after(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  const read = (content) => {
    const file = join(dir, 'translation.js')
    writeFileSync(file, content)
    return readFile(file).then(({ data }) => data)
  }

  it('loads `export default {…};` with a trailing semicolon', async () => {
    expect(await read('export default {\n  "key": "passing"\n};\n')).to.eql({ key: 'passing' })
  })

  it('loads `module.exports = {…};` with a trailing semicolon', async () => {
    expect(await read("module.exports = {\n  key: 'passing'\n};\n")).to.eql({ key: 'passing' })
  })

  it('keeps a `};` inside a value', async () => {
    expect(await read('export default {\n  "key": "a};b"\n}\n')).to.eql({ key: 'a};b' })
  })
})
