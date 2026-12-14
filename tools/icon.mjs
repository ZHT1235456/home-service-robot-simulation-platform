import fs from 'node:fs'
import { deflateSync, crc32 } from 'node:zlib'
const n = 128,
  b = Buffer.alloc(n * (1 + 4 * n)),
  be = (v) => {
    const a = Buffer.alloc(4)
    a.writeUInt32BE(v)
    return a
  }
for (let j = 0; j < n; j++)
  for (let i = 0; i < n; i++) {
    const x = (i - 63.5) / 64,
      y = (j - 63.5) / 64,
      r = Math.hypot(x, y),
      inside = Math.abs(x) ** 5 + Math.abs(y) ** 5 < 0.94
    const mark =
      (Math.abs(r - 0.564) < 0.06 && (y < 0.09 || Math.abs(x) > 0.265)) ||
      Math.hypot(x, y - 0.025) < 0.163 ||
      Math.hypot(x, y - 0.57) < 0.085
    const col = mark ? [255, 214, 161] : [69 + 31 * (1 - y), 46 + 18 * (1 - y), 35 + 9 * (1 - y)]
    b.set([...col, inside ? 255 : 0], (1 + n * 4) * j + 1 + i * 4)
  }
const chunk = (name, d) => {
  const a = Buffer.concat([Buffer.from(name), d])
  return Buffer.concat([be(d.length), a, be(crc32(a))])
}
const f = Buffer.concat([
  Buffer.from('89504e470d0a1a0a', 'hex'),
  chunk('IHDR', Buffer.concat([be(n), be(n), Buffer.from([8, 6, 0, 0, 0])])),
  chunk('IDAT', deflateSync(b)),
  chunk('IEND', Buffer.alloc(0)),
])
fs.mkdirSync('src-tauri/icons', { recursive: true })
fs.writeFileSync('src-tauri/icons/icon.png', f)
const h = Buffer.from('00000100010080800000010020000000000016000000', 'hex')
h.writeUInt32LE(f.length, 14)
fs.writeFileSync('src-tauri/icons/icon.ico', Buffer.concat([h, f]))
