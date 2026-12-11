/**
 * 零依赖 ZIP 容器：后台内容导入导出用（不新增依赖，符合 AGENTS.md 约束）。
 *
 * createZips：zlib.deflateRawSync 压缩 + 自实现 CRC32（多项式 0xEDB88320），
 *   设置 UTF-8 文件名标志位（0x0800），支持中文 slug/名称。
 * extractZip：从文件尾部向前搜 EOCD → 遍历中央目录 → method 8 用 inflateRawSync、
 *   method 0 直切 stored 数据；只返回 .md 条目，路径穿越（../、绝对路径、反斜杠）一律拒绝。
 *
 * 仅支持本站自己生成的 zip：单磁盘、无加密、无 zip64、无压缩注释。
 */
import { inflateRawSync, deflateRawSync } from 'node:zlib'

const LOCAL_HEADER_SIG = 0x04034b50
const CENTRAL_DIR_SIG = 0x02014b50
const EOCD_SIG = 0x06054b50
const UTF8_FLAG = 0x0800
const METHOD_DEFLATE = 8
const METHOD_STORED = 0

// ---- CRC32 ----

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[i] = c
  }
  return table
})()

function crc32(buf: Buffer): number {
  let crc = 0xffffffff
  for (let i = 0; i < buf.length; i++) crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

// ---- DOS 时间（zip 标准时间格式，1980 起偏移）----

function dosDateTime(date: Date): { time: number; date: number } {
  const time =
    (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2)
  const d =
    ((Math.max(date.getFullYear(), 1980) - 1980) << 9) |
    ((date.getMonth() + 1) << 5) |
    date.getDate()
  return { time, date: d }
}

export type ZipInput = { name: string; data: Buffer }

/** 创建 zip 压缩包（deflate；小文件或已不可压内容由 zlib 自行决定，这里统一 deflate）。 */
export function createZips(files: ZipInput[], mtime: Date = new Date()): Buffer {
  if (files.length === 0) throw new Error('zip 至少需要一个文件')
  if (files.length > 65_535) throw new Error('zip 文件数量超过 65535 上限')

  const { time, date } = dosDateTime(mtime)
  const localParts: Buffer[] = []
  const centralParts: Buffer[] = []
  let offset = 0

  for (const file of files) {
    const nameBuf = Buffer.from(file.name, 'utf8')
    const crc = crc32(file.data)
    const compressed = deflateRawSync(file.data)
    const method = compressed.length < file.data.length ? METHOD_DEFLATE : METHOD_STORED
    const stored = method === METHOD_DEFLATE ? compressed : file.data

    const local = Buffer.alloc(30)
    local.writeUInt32LE(LOCAL_HEADER_SIG, 0)
    local.writeUInt16LE(20, 4) // version needed
    local.writeUInt16LE(UTF8_FLAG, 6)
    local.writeUInt16LE(method, 8)
    local.writeUInt16LE(time, 10)
    local.writeUInt16LE(date, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(stored.length, 18)
    local.writeUInt32LE(file.data.length, 22)
    local.writeUInt16LE(nameBuf.length, 26)
    local.writeUInt16LE(0, 28) // extra length
    localParts.push(local, nameBuf, stored)

    const central = Buffer.alloc(46)
    central.writeUInt32LE(CENTRAL_DIR_SIG, 0)
    central.writeUInt16LE(20, 4) // version made by
    central.writeUInt16LE(20, 6) // version needed
    central.writeUInt16LE(UTF8_FLAG, 8)
    central.writeUInt16LE(method, 10)
    central.writeUInt16LE(time, 12)
    central.writeUInt16LE(date, 14)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(stored.length, 20)
    central.writeUInt32LE(file.data.length, 24)
    central.writeUInt16LE(nameBuf.length, 28)
    central.writeUInt16LE(0, 30) // extra length
    central.writeUInt16LE(0, 32) // comment length
    central.writeUInt16LE(0, 34) // disk number start
    central.writeUInt16LE(0, 36) // internal attrs
    central.writeUInt32LE(0, 38) // external attrs
    central.writeUInt32LE(offset, 42)
    centralParts.push(central, nameBuf)

    offset += local.length + nameBuf.length + stored.length
  }

  const centralDir = Buffer.concat(centralParts)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(EOCD_SIG, 0)
  eocd.writeUInt16LE(0, 4)
  eocd.writeUInt16LE(0, 6)
  eocd.writeUInt16LE(files.length, 8)
  eocd.writeUInt16LE(files.length, 10)
  eocd.writeUInt32LE(centralDir.length, 12)
  eocd.writeUInt32LE(offset, 16)
  eocd.writeUInt16LE(0, 20)

  return Buffer.concat([...localParts, centralDir, eocd])
}

export type ZipEntry = { name: string; data: Buffer }

export class ZipError extends Error {}

function findEocdOffset(buf: Buffer): number {
  // EOCD 固定 22 字节 + 最多 65535 注释；从尾部向前搜签名
  const maxBack = Math.min(buf.length, 22 + 65_535)
  for (let i = buf.length - 22; i >= buf.length - maxBack; i--) {
    if (buf.readUInt32LE(i) === EOCD_SIG) return i
  }
  throw new ZipError('未找到 ZIP 结束记录（EOCD），文件不是有效的 zip')
}

/** 解析 zip，只返回 .md 条目（扁平文件名）。 */
export function extractZip(buf: Buffer): ZipEntry[] {
  const eocdOffset = findEocdOffset(buf)
  const entryCount = buf.readUInt16LE(eocdOffset + 10)
  let cursor = buf.readUInt32LE(eocdOffset + 16)
  const end = eocdOffset

  const entries: ZipEntry[] = []
  for (let i = 0; i < entryCount; i++) {
    if (cursor + 46 > end || buf.readUInt32LE(cursor) !== CENTRAL_DIR_SIG) {
      throw new ZipError('ZIP 中央目录损坏')
    }
    const method = buf.readUInt16LE(cursor + 10)
    const compressedSize = buf.readUInt32LE(cursor + 20)
    const uncompressedSize = buf.readUInt32LE(cursor + 24)
    const nameLen = buf.readUInt16LE(cursor + 28)
    const extraLen = buf.readUInt16LE(cursor + 30)
    const commentLen = buf.readUInt16LE(cursor + 32)
    const localOffset = buf.readUInt32LE(cursor + 42)
    const rawName = buf.subarray(cursor + 46, cursor + 46 + nameLen)
    // 我们写入时设置 UTF-8 标志；读取时按 UTF-8 解，兼容常见生成器
    const name = rawName.toString('utf8')

    if (method !== METHOD_DEFLATE && method !== METHOD_STORED) {
      cursor += 46 + nameLen + extraLen + commentLen
      continue
    }

    // local header 的 name/extra 长度可能与中央目录不同，按 local header 重新定位数据
    if (localOffset + 30 > buf.length || buf.readUInt32LE(localOffset) !== LOCAL_HEADER_SIG) {
      throw new ZipError(`条目「${name}」的本地头损坏`)
    }
    const localNameLen = buf.readUInt16LE(localOffset + 26)
    const localExtraLen = buf.readUInt16LE(localOffset + 28)
    const dataStart = localOffset + 30 + localNameLen + localExtraLen
    const dataEnd = dataStart + compressedSize
    if (dataEnd > buf.length) throw new ZipError(`条目「${name}」数据越界`)

    const stored = buf.subarray(dataStart, dataEnd)
    let data: Buffer
    try {
      data = method === METHOD_DEFLATE ? inflateRawSync(stored) : Buffer.from(stored)
    } catch {
      throw new ZipError(`条目「${name}」解压失败（数据损坏）`)
    }
    if (data.length !== uncompressedSize) {
      throw new ZipError(`条目「${name}」解压后大小不符（期望 ${uncompressedSize}，实际 ${data.length}）`)
    }

    cursor += 46 + nameLen + extraLen + commentLen

    if (!name.toLowerCase().endsWith('.md')) continue
    // 路径安全：拒绝穿越与绝对路径；只取扁平文件名
    const normalized = name.replaceAll('\\', '/')
    const segments = normalized.split('/')
    if (segments.some(s => s === '..' || s === '.')) continue
    const flat = segments[segments.length - 1]
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*\.md$/.test(flat)) continue
    entries.push({ name: flat, data })
  }
  return entries
}
