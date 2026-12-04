// 创作草稿本地存储：IndexedDB（图片以 base64 内嵌在 Markdown 里，localStorage 装不下）。
// 未登录用户的所有草稿都存在这里，与后端完全无关。

export type StudioPrefs = {
  style: string
  theme: string
  customColor: string
  followCard: boolean
  endMark: string
  imageFrame: string
  brandAuthor: string
  brandSlogan: string
  bannerSpec: Record<string, unknown> | null
}

export type StudioDraft = {
  id: string
  title: string
  markdown: string
  prefs: StudioPrefs
  /** 本地内嵌图片：短 ID → dataURL。Markdown 里只写 `img:短ID` 占位符，渲染/导出时再解析还原。 */
  images?: Record<string, string>
  createdAt: number
  updatedAt: number
  /** 云端同步标记：已上传到后端的本地草稿（studio-posts 文档 id） */
  cloudId?: number | string
}

const DB_NAME = 'xiaoyao-studio'
const DB_VERSION = 1
const STORE = 'drafts'

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('当前环境不支持 IndexedDB。'))
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: 'id' })
          store.createIndex('updatedAt', 'updatedAt')
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('打开本地数据库失败。'))
    })
  }
  return dbPromise
}

function tx(db: IDBDatabase, mode: IDBTransactionMode) {
  return db.transaction(STORE, mode).objectStore(STORE)
}

function wrap<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('本地数据库操作失败。'))
  })
}

export const DEFAULT_PREFS: StudioPrefs = {
  style: 'std',
  theme: 'orange',
  customColor: '',
  followCard: false,
  endMark: 'none',
  imageFrame: 'default',
  brandAuthor: '',
  brandSlogan: '',
  bannerSpec: null,
}

export function newDraftId(): string {
  return `d_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

export async function listDrafts(): Promise<StudioDraft[]> {
  const db = await openDb()
  const all = await wrap(tx(db, 'readonly').getAll() as IDBRequest<StudioDraft[]>)
  return all.sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function getDraft(id: string): Promise<StudioDraft | undefined> {
  const db = await openDb()
  return wrap(tx(db, 'readonly').get(id) as IDBRequest<StudioDraft | undefined>)
}

export async function putDraft(draft: StudioDraft): Promise<void> {
  const db = await openDb()
  await wrap(tx(db, 'readwrite').put(draft))
}

export async function deleteDraft(id: string): Promise<void> {
  const db = await openDb()
  await wrap(tx(db, 'readwrite').delete(id))
}

export function createDraft(title = '未命名草稿', markdown = ''): StudioDraft {
  const now = Date.now()
  return { id: newDraftId(), title, markdown, prefs: { ...DEFAULT_PREFS }, createdAt: now, updatedAt: now }
}
