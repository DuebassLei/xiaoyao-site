'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

export type BannerSlide = {
  image?: string
  title?: string
  sub?: string
  link?: string
  tone?: number
}

const AUTOPLAY_MS = 5000

const toneClasses = [
  'bg-gradient-to-br from-blue-600 via-blue-500 to-sky-400',
  'bg-gradient-to-br from-violet-600 via-purple-500 to-fuchsia-500',
  'bg-gradient-to-br from-emerald-600 via-teal-500 to-cyan-500',
]

export function BannerCarousel({ slides, label = '站点轮播图' }: { slides: BannerSlide[]; label?: string }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const touchStartX = useRef<number | null>(null)
  const count = slides.length

  useEffect(() => {
    if (paused || count <= 1) return
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), AUTOPLAY_MS)
    return () => clearInterval(timer)
  }, [paused, count])

  if (count === 0) return null

  return (
    <section
      aria-label={label}
      aria-roledescription="轮播图"
      className="group relative aspect-[21/9] w-full overflow-hidden rounded-2xl border-2 border-line shadow-card"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null || count <= 1) return
        const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current
        if (Math.abs(dx) > 40) setIndex((i) => (dx < 0 ? (i + 1) % count : (i - 1 + count) % count))
        touchStartX.current = null
      }}
    >
      {slides.map((slide, i) => {
        const active = i === index
        const body =
          slide.image ? (
            <img src={slide.image} alt={slide.title || ''} className="h-full w-full object-cover" />
          ) : (
            <div
              className={`flex h-full w-full flex-col justify-center gap-1.5 px-8 sm:px-10 ${
                toneClasses[(slide.tone ?? i) % toneClasses.length]
              }`}
            >
              <span className="text-2xl font-black tracking-tight text-white sm:text-3xl">{slide.title}</span>
              {slide.sub && <span className="text-xs font-medium text-white/85 sm:text-sm">{slide.sub}</span>}
            </div>
          )

        return (
          <div
            key={`${slide.image ?? slide.title}-${i}`}
            aria-hidden={!active}
            className={`absolute inset-0 transition-opacity duration-500 ${active ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
          >
            {slide.link ? (
              <Link href={slide.link} className="block h-full w-full" tabIndex={active ? 0 : -1}>
                {body}
              </Link>
            ) : (
              body
            )}
          </div>
        )
      })}

      {count > 1 && (
        <>
          <button
            type="button"
            onClick={() => setIndex((i) => (i - 1 + count) % count)}
            aria-label="上一张"
            className="absolute left-3 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-ink shadow-md transition hover:bg-white focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:flex sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <path d="m14 6-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setIndex((i) => (i + 1) % count)}
            aria-label="下一张"
            className="absolute right-3 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-ink shadow-md transition hover:bg-white focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:flex sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <path d="m10 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <div className="absolute bottom-3 right-4 flex gap-1.5">
            {slides.map((slide, i) => (
              <button
                key={`dot-${i}`}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`第 ${i + 1} 张：${slide.title || '轮播图'}`}
                aria-current={i === index ? 'true' : undefined}
                className={`h-2 rounded-full transition-all ${
                  i === index ? 'w-5 bg-white' : 'w-2 bg-white/60 hover:bg-white/85'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}
