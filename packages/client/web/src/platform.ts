/**
 * Shared browser platform modules. Shell seeding and client bundle externals
 * consume these lists so their module identities cannot drift.
 * @module @deepseek-ai/dsh-client-web/src/platform
 */

/**
 * Module specifiers every dynamic Client bundle requires from the module table without declaring them: the shell
 * seeds Cordis, Zod, the browser-safe Node shims, and the `staticLinked` client-store; the `immediately` row
 * `@deepseek-ai/dsh-client-ui-react` provides React, React DOM, and TanStack Virtual from its own bundle; every
 * other workspace package in the list is a dynamic Client package with `immediately: true`.
 */
export const PLATFORM_MODULES = [
  'react', 'react/jsx-runtime', 'react-dom', 'react-dom/client', '@deepseek-ai/cordis',
  'zod', 'zod/v4', 'zod/v4/core', 'node:process', 'node:path', 'node:url', '@tanstack/react-virtual',
  '@deepseek-ai/dsh-client-store',
  '@deepseek-ai/dsh-client-ui-slots',
  '@deepseek-ai/dsh-client-ui-primitives',
  '@deepseek-ai/dsh-client-ui-dockkit',
] as const

/**
 * Named export carrying the module manifest of a `staticLinked` library. The library keeps its ordinary
 * exports; the manifest's factory returns those exports, without this one, and its `meta` describes the
 * library's compiled stylesheets.
 */
export const STATIC_MODULE_MANIFEST_EXPORT = '__$dsh_client_module_manifest'

/** Client-bundle specifiers whose factories the parser preloads before the shell starts. */
export const PRELOADED_CLIENT_EXTERNALS = [
] as const

/**
 * Browser-safe stand-ins for Node builtins requested by bundled third-party UI dependencies.
 * OpenUI's markdown stack pulls vfile, whose Node entry imports `node:process`, `node:path`, and `node:url`;
 * without these module-table rows the whole interactive plugin fails to import in the browser.
 */
export const CLIENT_NODE_SHIMS = {
  'node:process': {
    default: {
      cwd: () => '/',
      env: { NODE_ENV: 'production' },
      platform: 'browser',
      browser: true,
      versions: {},
      nextTick: (fn: (...args: unknown[]) => void, ...args: unknown[]) => queueMicrotask(() => fn(...args)),
      on: () => undefined,
    },
    cwd: () => '/',
    env: { NODE_ENV: 'production' },
    platform: 'browser',
    browser: true,
    nextTick: (fn: (...args: unknown[]) => void, ...args: unknown[]) => queueMicrotask(() => fn(...args)),
  },
  'node:path': (() => {
    const basename = (value: string, suffix = ''): string => {
      const trimmed = value.replace(/[\\/]+$/u, '')
      const last = trimmed.slice(Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\')) + 1)
      return suffix !== '' && last.endsWith(suffix) ? last.slice(0, -suffix.length) : last
    }
    const dirname = (value: string): string => {
      const index = Math.max(value.lastIndexOf('/'), value.lastIndexOf('\\'))
      return index <= 0 ? (index === 0 ? '/' : '.') : value.slice(0, index)
    }
    const extname = (value: string): string => {
      const base = basename(value)
      const index = base.lastIndexOf('.')
      return index <= 0 ? '' : base.slice(index)
    }
    const join = (...parts: string[]): string => parts.filter(part => part !== '').join('/').replace(/\/{2,}/gu, '/')
    const path = {
      basename, dirname, extname, join, sep: '/', delimiter: ':',
      normalize: (value: string) => value.replace(/\\/gu, '/').replace(/\/{2,}/gu, '/'),
      resolve: (...parts: string[]) => join(...parts),
    }
    return { default: path, ...path }
  })(),
  'node:url': {
    fileURLToPath: (value: string | URL): string => {
      const href = typeof value === 'string' ? value : value.href
      if (!href.startsWith('file:')) throw new TypeError('The URL must be of scheme file')
      return decodeURIComponent(new URL(href).pathname.replace(/^\/([A-Za-z]:)/u, '$1'))
    },
  },
} as const

/** One platform module specifier. */
export type PlatformModule = (typeof PLATFORM_MODULES)[number]
