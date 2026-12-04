import type { Metadata } from 'next'

import { StudioWorkbench } from '@/components/studio/StudioWorkbench'

export const metadata: Metadata = {
  title: '创作工作台',
  description: 'Markdown 写作 + 公众号排版：多套正文风格与配色、SVG 动画卡、开头横幅，一键复制到公众号。',
}

export default function StudioPage() {
  return <StudioWorkbench />
}
