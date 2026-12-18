import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { exportRegistry } from '../lib/registry/cvlnRegistry.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const cli = join(root, 'scripts/registry-static-export.mjs')
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: 'utf8' })
const withTemp = fn => {
  const dir = mkdtempSync(join(tmpdir(), 'cvln-registry-export-'))
  try { fn(dir) } finally { rmSync(dir, { recursive: true, force: true }) }
}
const create = dir => {
  const output = join(dir, 'static')
  const result = run('export', output)
  assert.equal(result.status, 0, result.stderr)
  return output
}
const payloadPath = dir => join(dir, 'api/registry/export')
const manifestPath = dir => join(dir, 'registry-manifest.json')
const readJson = path => JSON.parse(readFileSync(path, 'utf8'))
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
function normalized(snapshot) {
  const { generated_at, validation, ...rest } = snapshot
  const { checked_at, ...validationFields } = validation
  return { ...rest, validation: validationFields }
}

test('export reproduces the public API payload and passes local verification', () => withTemp(dir => {
  const output = create(dir)
  const snapshot = readJson(payloadPath(output))
  const manifest = readJson(manifestPath(output))
  assert.deepEqual(normalized(snapshot), normalized(exportRegistry()))
  assert.equal(manifest.generated_at, snapshot.generated_at)
  assert.equal(manifest.snapshot_sha256, digest(readFileSync(payloadPath(output))))
  assert.equal(manifest.snapshot_bytes, readFileSync(payloadPath(output)).length)
  assert.equal(manifest.baseline, snapshot.baseline.version)
  const result = run('verify', output)
  assert.equal(result.status, 0, result.stderr)
}))

test('export refuses to overwrite an existing destination', () => withTemp(dir => {
  const output = join(dir, 'existing')
  mkdirSync(output)
  const sentinel = join(output, 'keep.txt')
  writeFileSync(sentinel, 'do not touch')
  assert.notEqual(run('export', output).status, 0)
  assert.equal(readFileSync(sentinel, 'utf8'), 'do not touch')
}))

test('tampering with snapshot bytes is rejected', () => withTemp(dir => {
  const output = create(dir)
  const p = payloadPath(output)
  writeFileSync(p, readFileSync(p, 'utf8') + ' ')
  assert.notEqual(run('verify', output).status, 0)
}))

test('changed registry data is rejected even with a recomputed manifest hash', () => withTemp(dir => {
  const output = create(dir)
  const snapshot = readJson(payloadPath(output))
  snapshot.entities[0].name = 'not canonical'
  const bytes = Buffer.from(JSON.stringify(snapshot, null, 2) + '\n')
  writeFileSync(payloadPath(output), bytes)
  const manifest = readJson(manifestPath(output))
  manifest.snapshot_sha256 = digest(bytes)
  manifest.snapshot_bytes = bytes.length
  writeFileSync(manifestPath(output), JSON.stringify(manifest))
  const result = run('verify', output)
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /differs from canonical registry/)
}))

test('missing manifest and misleading timestamp are rejected', () => withTemp(dir => {
  const output = create(dir)
  const manifest = readJson(manifestPath(output))
  const snapshot = readJson(payloadPath(output))
  snapshot.generated_at = 'not a timestamp'
  const bytes = Buffer.from(JSON.stringify(snapshot))
  writeFileSync(payloadPath(output), bytes)
  manifest.snapshot_sha256 = digest(bytes)
  manifest.snapshot_bytes = bytes.length
  manifest.generated_at = snapshot.generated_at
  writeFileSync(manifestPath(output), JSON.stringify(manifest))
  assert.match(run('verify', output).stderr, /Invalid snapshot timestamps/)
  rmSync(manifestPath(output))
  assert.notEqual(run('verify', output).status, 0)
}))
