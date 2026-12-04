// 富文本/纯文本复制（移植自 dsh-wechat-studio client/state.js 的 copyText/copyRichText）。

export async function copyText(text: string, onFail?: () => void): Promise<boolean> {
  let ok = false
  try {
    await navigator.clipboard.writeText(text)
    ok = true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.style.cssText = 'position:fixed;opacity:0;left:-999px'
    document.body.appendChild(area)
    area.select()
    try { ok = document.execCommand('copy') } catch { ok = false }
    area.remove()
  }
  if (!ok && onFail) onFail()
  return ok
}

/** 复制 HTML 富文本（同时写入 text/html 与 text/plain），用于粘贴进公众号编辑器。 */
export async function copyRichText(html: string): Promise<boolean> {
  const plain = html.replace(/<[^>]+>/g, '')
  let ok = false
  const legacy = (event: ClipboardEvent) => {
    event.clipboardData?.setData('text/html', html)
    event.clipboardData?.setData('text/plain', plain)
    event.preventDefault()
    ok = true
  }
  document.addEventListener('copy', legacy)
  try { ok = document.execCommand('copy') && ok } catch { ok = false }
  document.removeEventListener('copy', legacy)
  if (!ok && navigator.clipboard && window.ClipboardItem) {
    try {
      await navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plain], { type: 'text/plain' }),
      })])
      ok = true
    } catch {
      ok = false
    }
  }
  return ok
}
