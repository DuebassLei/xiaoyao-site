'use client'

// SVG 动画卡插入对话框：8 种卡型，title + 逐行内容，实时校验与预览，确认后序列化成 ```svg-xxx 围栏。
import { useEffect, useMemo, useState } from 'react'

import type { SvgCardInput } from '@/lib/studio/engine'
import { SVG_CARD_KINDS, SVG_CARD_KIND_LABELS, normalizeSvgCard, serializeSvgCard, svgCardDefaultTitle, renderSvgCardFragment } from '@/lib/studio/engine'
import type { StudioPrefs } from '@/lib/studio/db'

// 各卡型的填写模板（| 分隔字段），与源站 skill 语法一致
const TEMPLATES: Record<string, string> = {
  'svg-concept': '一句话说明概念\n旧概念 | 新概念\n旧做法 | 新做法\n!金句（可选）',
  'svg-steps': '步骤一 | 做什么\n步骤二 | 做什么\n步骤三 | 做什么',
  'svg-breakdown': '模块 | 说明\n模块 | 说明',
  'svg-compare': '维度 | A | B\n价格 | 高 | 低\n上手 | 慢 | 快',
  'svg-table': '表头一 | 表头二\n--- | ---\n内容 | 内容\n内容 | 内容',
  'svg-bars': '标签 | 数值 | 显示文字\n第一名 | 89 | 89分\n第二名 | 72 | 72分',
  'svg-timeline': '2024.01 | 事件一\n2024.06 | 事件二',
  'svg-phone': '按下单流程演示\n第 1 幕 | 打开首页 | 点到搜索框\n第 2 幕 | 输入关键词 | 出现联想词',
}

type SvgCardDialogProps = {
  open: boolean
  prefs: StudioPrefs | null
  onClose: () => void
  onInsert: (markdown: string) => void
}

export function SvgCardDialog({ open, prefs, onClose, onInsert }: SvgCardDialogProps) {
  const [kind, setKind] = useState('svg-steps')
  const [title, setTitle] = useState(svgCardDefaultTitle('svg-steps'))
  const [linesText, setLinesText] = useState(TEMPLATES['svg-steps'])

  useEffect(() => {
    if (open) {
      setKind('svg-steps')
      setTitle(svgCardDefaultTitle('svg-steps'))
      setLinesText(TEMPLATES['svg-steps'] ?? '')
    }
  }, [open])

  const lines = useMemo(() => linesText.split('\n').map(line => line.trim()).filter(Boolean), [linesText])
  const card: SvgCardInput = { kind, title: title.trim() || svgCardDefaultTitle(kind), lines }

  const validation = useMemo(() => {
    try {
      normalizeSvgCard(card)
      return null
    } catch (err) {
      return (err as Error).message
    }
  }, [card])

  const preview = useMemo(() => {
    if (validation || !prefs) return null
    try {
      return renderSvgCardFragment(card, {
        style: prefs.style,
        theme: prefs.customColor ? 'custom' : prefs.theme,
        color: prefs.customColor || undefined,
      }).html
    } catch {
      return null
    }
  }, [card, validation, prefs])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onClick={onClose}>
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-card" onClick={event => event.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="text-sm font-extrabold">插入 SVG 动画卡</h2>
          <button type="button" onClick={onClose} className="rounded-md px-2 text-muted hover:text-ink" aria-label="关闭">✕</button>
        </div>
        <div className="flex min-h-0 flex-1 gap-4 overflow-hidden p-4">
          <div className="flex w-64 shrink-0 flex-col gap-2 overflow-y-auto">
            <div className="grid grid-cols-2 gap-1.5">
              {SVG_CARD_KINDS.map(id => (
                <button key={id} type="button"
                  onClick={() => { setKind(id); setTitle(svgCardDefaultTitle(id)); setLinesText(TEMPLATES[id as keyof typeof TEMPLATES] ?? '') }}
                  className={`rounded-lg border px-2 py-1.5 text-xs transition ${
                    kind === id ? 'border-primary bg-primary-soft font-bold text-primary-ink' : 'border-line hover:border-primary'}`}>
                  {(SVG_CARD_KIND_LABELS as Record<string, string>)[id] ?? id}
                </button>
              ))}
            </div>
            <input type="text" value={title} onChange={event => setTitle(event.target.value)} placeholder="卡片标题"
              className="h-8 rounded-md border border-line px-2 text-sm outline-none focus:border-primary" />
            <textarea
              value={linesText}
              onChange={event => setLinesText(event.target.value)}
              rows={10}
              spellCheck={false}
              className="w-full resize-none rounded-md border border-line px-2 py-1.5 font-mono text-xs leading-5 outline-none focus:border-primary"
              placeholder="每行一个条目，字段用 | 分隔"
            />
            <p className="text-xs text-muted">{validation ?? '格式校验通过'}</p>
            <button
              type="button"
              disabled={Boolean(validation)}
              onClick={() => {
                try {
                  onInsert(serializeSvgCard(normalizeSvgCard(card)))
                  onClose()
                } catch { /* 校验已在按钮禁用态拦截 */ }
              }}
              className="h-9 shrink-0 rounded-lg bg-primary font-bold text-on-primary transition hover:bg-primary-deep disabled:opacity-50"
            >
              插入到正文
            </button>
          </div>
          <div className="min-w-0 flex-1 overflow-auto rounded-xl border border-line bg-canvas p-3">
            {preview ? (
              <div dangerouslySetInnerHTML={{ __html: preview }} />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-muted">按左侧格式填写后预览</div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
