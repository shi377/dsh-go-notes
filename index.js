// 便签：在输入框写好一段话，点「存便签」存进便签本。
// 便签本汇总所有对话的便签；可以逐条复制、全部导出（写文件 + 复制），加号面板里可以导入。
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const name = 'dsh-go-notes'

/** 便签数据：{ [sessionId]: [{ id, text, at }] }，跟在插件目录里，重装插件也不会丢。 */
const FILE = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'notes.json')
/** 导出落盘的位置，按顺序试；换手机后 /download 一般都在。 */
const EXPORT_DIRS = ['/sdcard/Download/DSH-Go', '/sdcard/Download']
/** 一条便签之间用这行分隔，导出和导入都能认。 */
const SEPARATOR = '\n---\n'
const MAX_NOTE = 2000
const MAX_COPY = 8000
const MAX_NOTES = 200
/** 清空要连点两次，记一下第一次点的时间。 */
const pendingClear = new Map()

const isEn = (locale) => String(locale ?? '').toLowerCase().startsWith('en')
const keyOf = (scope) => String(scope?.sessionId ?? 'default')

function readDb() {
  try {
    const parsed = JSON.parse(readFileSync(FILE, 'utf8'))
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function writeDb(db) {
  try {
    mkdirSync(dirname(FILE), { recursive: true })
    const tmp = `${FILE}.${process.pid}.tmp`
    writeFileSync(tmp, JSON.stringify(db))
    renameSync(tmp, FILE)
    return true
  } catch {
    return false
  }
}

/**
 * 所有对话的便签，按时间从早到晚。
 * 面板按这个顺序展示，所以不管是哪个对话存的、从哪个入口打开，都看得到。
 */
function allNotes() {
  const db = readDb()
  const notes = []
  for (const list of Object.values(db)) {
    if (!Array.isArray(list)) continue
    for (const note of list) {
      if (note && typeof note.text === 'string' && note.text.trim() !== '') notes.push(note)
    }
  }
  return notes.sort((a, b) => String(a.at).localeCompare(String(b.at)))
}

function newId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

function clock(at) {
  const date = new Date(at)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function stamp() {
  const date = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`
}

function firstLine(text) {
  const line = text.split('\n').map((part) => part.trim()).find((part) => part !== '') ?? ''
  return line.length > 40 ? `${line.slice(0, 40)}…` : line
}

/** 导出文本：一条便签一段，中间一行 --- ；导入按同一规则拆回来。 */
function exportText() {
  return allNotes().map((note) => note.text.trim()).join(SEPARATOR)
}

function writeExport(text) {
  for (const dir of EXPORT_DIRS) {
    try {
      mkdirSync(dir, { recursive: true })
      const target = join(dir, `notes-${stamp()}.txt`)
      writeFileSync(target, text)
      return target
    } catch {
      // 换下一个位置
    }
  }
  return undefined
}

function append(texts, scope) {
  const db = readDb()
  const key = keyOf(scope)
  const list = Array.isArray(db[key]) ? db[key] : []
  const at = new Date().toISOString()
  for (const text of texts) list.push({ id: newId(), text: text.slice(0, MAX_NOTE), at })
  db[key] = list.slice(-MAX_NOTES)
  return writeDb(db)
}

function snapshot(scope, locale) {
  const en = isEn(locale)
  const notes = allNotes()
  const items = notes.length === 0
    ? [{
        title: en ? 'No notes yet' : '还没有便签',
        subtitle: en ? 'Write in the composer, then tap Save note' : '在输入框写好，再点上方「存便签」',
        icon: 'note',
        tone: 'muted',
      }]
    : notes.slice().reverse().map((note) => ({
        title: firstLine(note.text),
        subtitle: en ? `${clock(note.at)} · ${note.text.length} chars` : `${clock(note.at)} · ${note.text.length} 字`,
        icon: 'note',
        action: { id: 'copy-one', args: { id: note.id } },
      }))
  return { total: notes.length, items }
}

function view(scope, caps) {
  const en = isEn(caps?.locale)
  return {
    type: 'stack',
    title: en ? 'Notes' : '便签',
    children: [
      { type: 'metric', label: en ? 'Saved' : '已存', value: { $: 'data.total' } },
      { type: 'list', items: { $: 'data.items' } },
      {
        type: 'text',
        text: en ? 'All conversations, newest first. Tap one to copy.' : '汇总所有对话，新的在上面；点某一条可以复制。',
        tone: 'muted',
      },
      {
        type: 'actions',
        items: [
          { label: en ? 'Export all' : '导出全部', action: 'export-all', icon: 'download', style: 'primary' },
          { label: en ? 'Clear all' : '清空全部', action: 'clear-all', icon: 'remove' },
        ],
      },
    ],
  }
}

export function apply(ctx) {
  ctx.inject(['dshGo'], (ctx) => {
    // 胶囊「存便签」：把输入框里的文字收进便签本。
    ctx.dshGo.on('save-draft', (scope, event) => {
      const en = isEn(event?.locale)
      const text = String(scope?.draft ?? '').trim()
      if (text === '') return { toast: en ? 'The composer is empty' : '输入框里还没有字' }
      if (!append([text], scope)) return { toast: en ? 'Could not save it' : '没保存上，稍后再试' }
      return { toast: en ? 'Saved to notes' : '已存进便签', refresh: true }
    })

    // 加号面板「导入便签」：从剪贴板读回，按 --- 或按行拆成便签。
    ctx.dshGo.on('import-notes', (scope, event) => {
      const en = isEn(event?.locale)
      const raw = String(scope?.clipboard ?? '')
      if (raw.trim() === '') return { toast: en ? 'Clipboard is empty' : '剪贴板里没有文字' }
      const parts = raw.includes('---') ? raw.split(/\r?\n-{3,}\r?\n/) : raw.split(/\r?\n/)
      const texts = parts.map((part) => part.trim()).filter((part) => part !== '')
      if (texts.length === 0) return { toast: en ? 'Nothing to import' : '没找到可导入的内容' }
      if (!append(texts, scope)) return { toast: en ? 'Could not save it' : '没保存上，稍后再试' }
      return { toast: en ? `Imported ${texts.length}` : `导入了 ${texts.length} 条`, refresh: true }
    })

    ctx.dshGo.panel('notes', {
      view,
      data(scope, emit, caps) {
        emit(snapshot(scope, caps?.locale))
        return () => {}
      },
      actions: {
        'copy-one': (scope, event) => {
          const en = isEn(event?.locale)
          const note = allNotes().find((item) => item.id === event?.value?.id)
          if (note === undefined) return { toast: en ? 'That note is gone' : '这条便签已经不在了' }
          if (note.text.length > MAX_COPY) return { toast: en ? 'Too long to copy' : '太长了，复制不了' }
          return { copy: note.text, toast: en ? 'Copied' : '已复制' }
        },
        'export-all': (scope, event) => {
          const en = isEn(event?.locale)
          const text = exportText()
          if (text === '') return { toast: en ? 'No notes yet' : '还没有便签' }
          const file = writeExport(text)
          const copied = text.length <= MAX_COPY
          if (file === undefined) {
            return copied
              ? { copy: text, toast: en ? 'Copied, but no file' : '已复制，但没写成文件' }
              : { toast: en ? 'Could not write the file' : '写文件失败，请重试' }
          }
          return copied
            ? { copy: text, toast: en ? 'Exported to Download' : '已导出到下载目录' }
            : { toast: en ? 'Exported to Download' : '已导出到下载目录' }
        },
        'clear-all': (scope, event) => {
          const en = isEn(event?.locale)
          const key = keyOf(scope)
          if (allNotes().length === 0) return { toast: en ? 'No notes yet' : '还没有便签' }
          const armed = pendingClear.get(key)
          if (armed === undefined || Date.now() - armed > 6000) {
            pendingClear.set(key, Date.now())
            return { toast: en ? 'Tap again to clear' : '再点一次就清空' }
          }
          pendingClear.delete(key)
          if (!writeDb({})) return { toast: en ? 'Could not save it' : '没保存上，稍后再试' }
          return { toast: en ? 'Cleared' : '已清空', patch: snapshot(scope, event?.locale) }
        },
      },
    })
  })
}
