'use client'

// 排版控制面板：10 套正文风格 × 15 套配色 + 自定义色、文末关注卡、尾签、图框、署名、开头横幅。
import type { StudioPrefs } from '@/lib/studio/db'
import { STYLES, STYLE_NAMES, THEME_IDS, THEME_NAMES, END_MARK_STYLES, IMAGE_FRAME_STYLES, themeColors } from '@/lib/studio/engine'

type StylePanelProps = {
  prefs: StudioPrefs
  onChange: (prefs: StudioPrefs) => void
}

const BANNER_RIGHT_OPTIONS = [
  { value: 'steps', label: '步骤清单' },
  { value: 'tags', label: '标签云' },
  { value: 'stat', label: '核心数据' },
]

export function StylePanel({ prefs, onChange }: StylePanelProps) {
  const patch = (part: Partial<StudioPrefs>) => onChange({ ...prefs, ...part })
  const colors = themeColors({ theme: prefs.customColor ? 'custom' : prefs.theme, color: prefs.customColor })
  const bannerStyle = bannerStyleOf(prefs.bannerSpec)
  const bannerBody = ((bannerStyle && prefs.bannerSpec?.[bannerStyle]) ?? {}) as Record<string, unknown>

  const setBanner = (style: 'poster' | 'card' | null) => {
    if (!style) { patch({ bannerSpec: null }); return }
    const body = { theme: 'all', right: 'steps', ...bannerBody }
    patch({ bannerSpec: { slug: 'banner', title: '开头横幅', style, [style]: body } })
  }

  const patchBanner = (part: Partial<Record<string, unknown>>) => {
    const style = bannerStyleOf(prefs.bannerSpec)
    if (!prefs.bannerSpec || !style) return
    patch({ bannerSpec: { ...prefs.bannerSpec, [style]: { ...(prefs.bannerSpec[style] as object), ...part } } })
  }

  return (
    <div className="space-y-5 text-sm">
      <section>
        <PanelTitle>正文风格</PanelTitle>
        <div className="grid grid-cols-2 gap-1.5">
          {STYLES.map(id => (
            <button key={id} type="button" onClick={() => patch({ style: id })}
              className={chip(prefs.style === id)}>{STYLE_NAMES[id]}</button>
          ))}
        </div>
      </section>

      <section>
        <PanelTitle>配色</PanelTitle>
        <div className="grid grid-cols-2 gap-1.5">
          {THEME_IDS.map(id => (
            <button key={id} type="button" onClick={() => patch({ theme: id, customColor: '' })}
              className={chip(prefs.theme === id && !prefs.customColor)}>
              <Swatch color={themeColors({ theme: id }).main} />{THEME_NAMES[id]}
            </button>
          ))}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <input
            type="color"
            value={prefs.customColor || colors.main}
            onChange={event => patch({ customColor: event.target.value.toUpperCase(), theme: 'custom' })}
            className="h-7 w-9 cursor-pointer rounded-md border border-line bg-white p-0.5"
            aria-label="自定义配色"
          />
          <input
            type="text"
            value={prefs.customColor}
            placeholder="#RRGGBB 自定义主色"
            onChange={event => patch({ customColor: event.target.value.trim(), theme: event.target.value.trim() ? 'custom' : prefs.theme })}
            className="h-7 w-full min-w-0 flex-1 rounded-md border border-line px-2 text-xs outline-none focus:border-primary"
          />
        </div>
      </section>

      <section className="space-y-2">
        <PanelTitle>文末与署名</PanelTitle>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={prefs.followCard} onChange={event => patch({ followCard: event.target.checked })} />
          文末关注卡
        </label>
        <LabeledSelect label="尾签" value={prefs.endMark} onChange={value => patch({ endMark: value })}
          options={END_MARK_STYLES.map(item => ({ value: item.id, label: item.name }))} />
        <LabeledSelect label="图框" value={prefs.imageFrame} onChange={value => patch({ imageFrame: value })}
          options={IMAGE_FRAME_STYLES.map(item => ({ value: item.id, label: item.name }))} />
        <div className="flex gap-2">
          <input type="text" value={prefs.brandAuthor} placeholder="署名" onChange={event => patch({ brandAuthor: event.target.value })}
            className={textInput()} />
          <input type="text" value={prefs.brandSlogan} placeholder="口号" onChange={event => patch({ brandSlogan: event.target.value })}
            className={textInput()} />
        </div>
      </section>

      <section className="space-y-2">
        <PanelTitle>开头横幅</PanelTitle>
        <div className="flex gap-1.5">
          <button type="button" onClick={() => setBanner(null)} className={chip(bannerStyle === null)}>关闭</button>
          <button type="button" onClick={() => setBanner('poster')} className={chip(bannerStyle === 'poster')}>大字海报</button>
          <button type="button" onClick={() => setBanner('card')} className={chip(bannerStyle === 'card')}>标题卡</button>
        </div>
        {bannerStyle && (
          <div className="space-y-2 rounded-xl border border-line bg-white p-2.5">
            <input type="text" value={String(bannerBody.eyebrow ?? '')} placeholder="眉题（如：深度实测）"
              onChange={event => patchBanner({ eyebrow: event.target.value })} className={textInput()} />
            <input type="text" value={String(bannerBody.title1 ?? '')} placeholder="主标题第一行"
              onChange={event => patchBanner({ title1: event.target.value })} className={textInput()} />
            <input type="text" value={String(bannerBody.title2 ?? '')} placeholder="主标题第二行（主题色）"
              onChange={event => patchBanner({ title2: event.target.value })} className={textInput()} />
            <input type="text" value={String(bannerBody.sub ?? '')} placeholder="副标题"
              onChange={event => patchBanner({ sub: event.target.value })} className={textInput()} />
            <LabeledSelect label="右栏" value={String(bannerBody.right ?? 'steps')}
              onChange={value => patchBanner({ right: value })} options={BANNER_RIGHT_OPTIONS} />
            {bannerBody.right === 'steps' && (
              <textarea value={String(bannerBody.steps ?? []) ? (bannerBody.steps as string[]).join('\n') : ''}
                placeholder="步骤，每行一条：标题 | 说明（3–4 行）"
                onChange={event => patchBanner({ steps: event.target.value.split('\n').map(line => line.trim()).filter(Boolean) })}
                rows={4} className={textInput('font-mono')} />
            )}
            {bannerBody.right === 'tags' && (
              <input type="text" value={(bannerBody.tags as string[] | undefined)?.join('、') ?? ''}
                placeholder="标签，2–3 个，顿号分隔"
                onChange={event => patchBanner({ tags: event.target.value.split(/[、,，]/).map(tag => tag.trim()).filter(Boolean) })}
                className={textInput()} />
            )}
            {bannerBody.right === 'stat' && (
              <div className="flex gap-2">
                <input type="text" value={String(bannerBody.label ?? '')} placeholder="指标名"
                  onChange={event => patchBanner({ label: event.target.value })} className={textInput()} />
                <input type="text" value={String(bannerBody.value ?? '')} placeholder="数值"
                  onChange={event => patchBanner({ value: event.target.value })} className={textInput()} />
                <input type="text" value={String(bannerBody.note ?? '')} placeholder="说明"
                  onChange={event => patchBanner({ note: event.target.value })} className={textInput()} />
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  )
}

function bannerStyleOf(spec: Record<string, unknown> | null): 'poster' | 'card' | null {
  if (!spec) return null
  return spec.style === 'poster' || spec.style === 'card' ? spec.style : null
}

function chip(active: boolean) {
  return `inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs transition ${
    active ? 'border-primary bg-primary-soft font-bold text-primary-ink' : 'border-line bg-white text-body hover:border-primary'
  }`
}

function textInput(extra = '') {
  return `h-7 w-full min-w-0 rounded-md border border-line bg-white px-2 text-xs outline-none focus:border-primary ${extra}`
}

function PanelTitle({ children }: { children: string }) {
  return <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-muted">{children}</h3>
}

function Swatch({ color }: { color: string }) {
  return <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-line" style={{ background: color }} aria-hidden="true" />
}

function LabeledSelect({ label, value, onChange, options }: {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
}) {
  return (
    <label className="flex items-center gap-2">
      <span className="w-8 shrink-0 text-xs text-muted">{label}</span>
      <select value={value} onChange={event => onChange(event.target.value)} className={`${textInput()} cursor-pointer`}>
        {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  )
}
