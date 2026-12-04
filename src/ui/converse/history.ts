import { groupConversations, type ConvSummary, type Turn } from './logic'

const DB = 'ov-converse'
const STORE = 'turns'

const open = (): Promise<IDBDatabase | null> =>
  new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null)
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => {
      const s = req.result.createObjectStore(STORE, { keyPath: 'id' })
      s.createIndex('conv', 'conv')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => resolve(null)
  })

const run = async <T>(mode: IDBTransactionMode, fallback: T, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> => {
  const db = await open()
  if (!db) return fallback
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, mode)
    const req = fn(tx.objectStore(STORE))
    tx.oncomplete = () => {
      db.close()
      resolve(req.result as T)
    }
    tx.onerror = tx.onabort = () => {
      db.close()
      resolve(fallback)
    }
  })
}

export const addTurn = (turn: Turn): Promise<unknown> => run('readwrite', null, (s) => s.put(turn))

export const getTurns = async (conv: string): Promise<Turn[]> =>
  (await run<Turn[]>('readonly', [], (s) => s.index('conv').getAll(conv))).sort((a, b) => a.at - b.at)

export const listConversations = async (): Promise<ConvSummary[]> =>
  groupConversations(await run<Turn[]>('readonly', [], (s) => s.getAll()))

export const deleteConversation = async (conv: string): Promise<void> => {
  const turns = await getTurns(conv)
  const db = await open()
  if (!db) return
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE, 'readwrite')
    for (const t of turns) tx.objectStore(STORE).delete(t.id)
    tx.oncomplete = tx.onerror = tx.onabort = () => {
      db.close()
      resolve()
    }
  })
}

export const clearAll = async (): Promise<void> => {
  await run('readwrite', null, (s) => s.clear())
}
