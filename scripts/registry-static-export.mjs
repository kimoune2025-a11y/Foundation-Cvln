/*
 * Portable, read-only representation of Foundation's existing public
 * GET /api/registry/export contract. No database or application server.
 * A snapshot is not a live health check or a second canonical registry.
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deepStrictEqual } from 'node:assert/strict'
import { exportRegistry } from '../lib/registry/cvlnRegistry.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PUBLIC_PATH = 'api/registry/export'
const MANIFEST_PATH = 'registry-manifest.json'
const SOURCE_PATH = join(ROOT, 'lib/registry/cvlnRegistry.js')
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const bytesFor = data => Buffer.from(JSON.stringify(data, null, 2) + '\n', 'utf8')

function requireIntegrity() {
  const result = spawnSync(process.execPath, [join(ROOT, 'scripts/registry-integrity.mjs')], { cwd: ROOT, encoding: 'utf8' })
  if (result.status !== 0) {
    throw new Error('Registry integrity failed; no snapshot can be trusted: ' + (result.stderr || result.stdout || result.error?.message || 'unknown error'))
  }
}

function canonicalSnapshot() {
  const snapshot = exportRegistry()
  if (!snapshot.validation?.ok) throw new Error('Canonical snapshot validation failed')
  return snapshot
}

function manifestFor(snapshot, bytes) {
  return {
    format: 'cvln-foundation-static-registry-v1',
    source: 'Foundation lib/registry/cvlnRegistry.js',
    source_registry_sha256: sha256(readFileSync(SOURCE_PATH)),
    namespace: snapshot.namespace,
    schema_version: snapshot.schema_version,
    baseline: snapshot.baseline.version,
    generated_at: snapshot.generated_at,
    snapshot_path: PUBLIC_PATH,
    snapshot_sha256: sha256(bytes),
    snapshot_bytes: bytes.length,
  }
}

function create(output) {
  requireIntegrity()
  const snapshot = canonicalSnapshot()
  const bytes = bytesFor(snapshot)
  const manifest = manifestFor(snapshot, bytes)
  // Refuse existing directories, even empty ones: no accidental replacement.
  mkdirSync(output)
  try {
    mkdirSync(dirname(join(output, PUBLIC_PATH)), { recursive: true })
    writeFileSync(join(output, PUBLIC_PATH), bytes, { flag: 'wx' })
    writeFileSync(join(output, MANIFEST_PATH), bytesFor(manifest), { flag: 'wx' })
  } catch (error) {
    // Only the directory this invocation created is removed.
    rmSync(output, { recursive: true, force: true })
    throw error
  }
  return manifest
}

function isTimestamp(value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value
}

function normalized(snapshot) {
  // Time of generation is intentionally different from a fresh API response.
  // All other fields must be exactly the existing canonical contract.
  const { generated_at, validation, ...rest } = snapshot
  const { checked_at, ...validationFields } = validation
  if (!isTimestamp(generated_at) || !isTimestamp(checked_at)) {
    throw new Error('Invalid snapshot timestamps')
  }
  return { ...rest, validation: validationFields }
}

function verify(output) {
  requireIntegrity()
  const bytes = readFileSync(join(output, PUBLIC_PATH))
  const manifest = JSON.parse(readFileSync(join(output, MANIFEST_PATH), 'utf8'))
  const snapshot = JSON.parse(bytes.toString('utf8'))
  // Reconstruct metadata from current canonical source and supplied bytes,
  // then compare every field. This detects drift even if a hash was updated.
  deepStrictEqual(manifest, manifestFor(snapshot, bytes), 'Snapshot manifest mismatch')
  deepStrictEqual(normalized(snapshot), normalized(canonicalSnapshot()), 'Snapshot differs from canonical registry')
  return manifest
}

const [command, outputArg, ...extra] = process.argv.slice(2)
try {
  if (!['export', 'verify'].includes(command) || !outputArg || extra.length) {
    throw new Error('Usage: node scripts/registry-static-export.mjs export|verify <directory>')
  }
  const output = resolve(outputArg)
  const manifest = command === 'export' ? create(output) : verify(output)
  console.log(JSON.stringify({ ok: true, mode: command, ...manifest }, null, 2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
