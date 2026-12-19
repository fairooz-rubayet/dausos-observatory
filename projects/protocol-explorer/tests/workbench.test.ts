import { describe, expect, it } from 'vitest'
import {
  ALGS, ReplayWindow, buildNonce, bytesToHex, computeMtu, confirmationTag, deriveKeys,
  hexToBytes, inspectConnectRequest, parseNonce, portIndex, sessionSecret, sha256, shake256, testBytes,
  exampleConnectRequest,
} from '../src/lib/dausos'

describe('crypto vectors (Python hashlib cross-check)', () => {
  it('shake256 empty', () => {
    expect(bytesToHex(shake256(new Uint8Array(0), 32))).toBe('46b9dd2b0ba88d13233b3feb743eeb243fcd52ea62b81b82b50c27646ed5762f')
  })
  it('shake256 abc', () => {
    expect(bytesToHex(shake256(new TextEncoder().encode('abc'), 32))).toBe('483366601360a8771c6863080cc4114d8db44530f8f1e1ee4f94ea37e78b5739')
  })
  it('sha256 abc', () => {
    expect(bytesToHex(sha256(new TextEncoder().encode('abc')))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
  it('session secret transcript vector', () => {
    const secret = sessionSecret({
      label: 'test-label',
      ssX: testBytes(32, 1).fill(1), ssM: testBytes(32, 2).fill(2),
      pkXClient: testBytes(32, 3).fill(3), pkXServer: testBytes(32, 4).fill(4),
      ekM: new Uint8Array(16).fill(5), ctM: new Uint8Array(16).fill(6),
    })
    expect(bytesToHex(secret)).toBe('521f91cd61dcecad7cb4a50dd0afe21bfe5d3aadcb86d11d48af59ab851bc02d')
  })
  it('hkdf + confirmation vector', () => {
    const secret = new Uint8Array(32).map((_, i) => i)
    // fill above gives 0..31? map returns i, yes
    const keys = deriveKeys(secret, 'aegis256x2')
    expect(bytesToHex(keys.c2s)).toBe('2b8297559cc22c51814c68370c27dc01703ec97b278a10d515f7a1448db9870f')
    const tag = confirmationTag(keys.confirm, new Uint8Array(32).map((_, i) => i), new Uint8Array(32).fill(7))
    expect(bytesToHex(tag)).toBe('65dba672c3edc49de272b1ad294cb24a4d8ccd8f668ed7d58fe26d4f83142e77')
    expect(bytesToHex(keys.c2s)).not.toBe(bytesToHex(keys.s2c))
  })
})

describe('spec computations', () => {
  it('MTU defaults for 1500-byte link', () => {
    expect(computeMtu(1500, 'aegis256x2').tunnelMtu).toBe(1424)
    expect(computeMtu(1500, 'chacha20poly1305').tunnelMtu).toBe(1444)
    expect(computeMtu(1500, 'aes256gcm').tunnelMtu).toBe(1444)
  })
  it('nonce build/parse round-trip + counter 0 rejection', () => {
    const n = buildNonce('server', 'aes256gcm', 258n)
    const parsed = parseNonce(n, 'aes256gcm')
    expect(parsed.counter).toBe(258n)
    expect(parsed.marker).toBe(0x80)
    expect(parsed.valid).toBe(true)
    const bad = parseNonce(buildNonce('client', 'aes256gcm', 0n), 'aes256gcm')
    expect(bad.valid).toBe(false)
    expect(ALGS.aegis256x2.nonceLen).toBe(32)
  })
  it('replay window accept/duplicate/too-old', () => {
    const w = new ReplayWindow(1024)
    expect(w.check(1n).accepted).toBe(true)
    expect(w.check(1n).accepted).toBe(false)
    expect(w.check(3n).accepted).toBe(true)
    expect(w.check(2n).accepted).toBe(true)
    const w2 = new ReplayWindow(1024)
    w2.check(2000n)
    expect(w2.check(1n).accepted).toBe(false) // >=W below top
    expect(w2.check(0n).accepted).toBe(false)
  })
  it('port hash is flow-symmetric', () => {
    const a = portIndex({ srcAddr: '10.0.0.2', dstAddr: '93.184.216.34', proto: 'UDP', srcPort: 50000, dstPort: 17000, nPorts: 4 })
    const b = portIndex({ srcAddr: '93.184.216.34', dstAddr: '10.0.0.2', proto: 'UDP', srcPort: 17000, dstPort: 50000, nPorts: 4 })
    expect(a.index).toBe(b.index)
    expect(a.index).toBeLessThan(4)
  })
  it('connect request inspector accepts example, rejects short key', () => {
    const ok = inspectConnectRequest(exampleConnectRequest())
    expect(ok.errors).toEqual([])
    const bad = { ...exampleConnectRequest(), curve_key: 'AAAA' }
    const res = inspectConnectRequest(bad)
    expect(res.errors.length).toBeGreaterThan(0)
    expect(hexToBytes('00ff').length).toBe(2)
  })
})
