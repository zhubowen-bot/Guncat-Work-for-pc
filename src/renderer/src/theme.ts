// 外观主题（设置 → 外观：浅色 / 深色 / 跟随系统）。
//
// 偏好存在渲染进程的 localStorage（同步可读，启动时立刻恢复）；
// 真正的主题切换交给主进程的 nativeTheme.themeSource —— 它会同步影响
// prefers-color-scheme，styles.css 的暗色令牌、代码高亮、热力图等所有
// @media (prefers-color-scheme: dark) 规则都跟着变，不需要再维护 data-theme 覆盖。
export type ThemeMode = 'system' | 'light' | 'dark'

const STORAGE_KEY = 'guncat_theme_mode'

export function normalizeThemeMode(value: unknown): ThemeMode {
  return value === 'light' || value === 'dark' ? value : 'system'
}

export function readThemeMode(): ThemeMode {
  try {
    return normalizeThemeMode(window.localStorage.getItem(STORAGE_KEY))
  } catch {
    return 'system'
  }
}

/** 应用主题：记下偏好并通知主进程切换 nativeTheme.themeSource */
export function applyThemeMode(mode: ThemeMode): void {
  const next = normalizeThemeMode(mode)
  try {
    window.localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // localStorage 不可用时只是记不住偏好，不影响本次切换
  }
  try {
    const api = window.guncat
    if (api !== undefined && api !== null && api.app !== undefined) {
      void api.app.setTheme(next)
    }
  } catch {
    // 直接走浏览器打开 dev server（没有 preload 桥）时忽略
  }
}
