'use client'

const THEME_STORAGE_KEY = 'theme'

export function ThemeToggle() {
  const toggle = () => {
    const root = document.documentElement
    const isDark = root.classList.toggle('dark')
    root.style.colorScheme = isDark ? 'dark' : 'light'
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light')
    } catch {
      // 隐私模式等场景下 localStorage 不可用，仅本次会话生效
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="切换深色 / 浅色模式"
      title="切换深色 / 浅色模式"
      className="hidden h-10 w-10 items-center justify-center rounded-full border-2 border-line bg-white text-body transition hover:border-primary hover:text-primary-ink lg:flex"
    >
      {/* 亮色显示月亮（点击进入深色），深色显示太阳；由 CSS 按 .dark 切换，避免 hydration 抖动 */}
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5 dark:hidden"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
      </svg>
      <svg
        viewBox="0 0 24 24"
        className="hidden h-5 w-5 dark:block"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2" />
        <path d="M12 20v2" />
        <path d="m4.93 4.93 1.41 1.41" />
        <path d="m17.66 17.66 1.41 1.41" />
        <path d="M2 12h2" />
        <path d="M20 12h2" />
        <path d="m6.34 17.66-1.41 1.41" />
        <path d="m19.07 4.93-1.41 1.41" />
      </svg>
    </button>
  )
}
