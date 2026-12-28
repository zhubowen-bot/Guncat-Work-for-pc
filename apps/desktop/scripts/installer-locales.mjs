/** Read the Chinese installer strings and render guarded NSIS LangString declarations. */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const localeFile = fileURLToPath(new URL('../installer/locales/zh_CN.json', import.meta.url))

/**
 * Read and validate the installer translations before generating compiler input.
 * @returns {{ id: string, nsisLanguage: string, strings: Record<string, string>, uninstaller: Record<string, string> }} Chinese language resource.
 */
export function readInstallerLocales() {
  /** @param {unknown} value - Parsed JSON dictionary. @returns {Record<string, string>} Nonempty text values. */
  const dictionary = (value) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('zh_CN.json: expected text dictionary')
    /** @type {Record<string, string>} */
    const result = {}
    for (const [key, text] of Object.entries(value)) {
      if (typeof text !== 'string' || text.trim() === '') throw new Error(`zh_CN.json: ${key} must be nonempty text`)
      result[key] = text
    }
    return result
  }
  const resource = JSON.parse(readFileSync(localeFile, 'utf8'))
  if (typeof resource !== 'object' || resource === null || typeof resource.nsisLanguage !== 'string' || !/^[A-Z]+$/u.test(resource.nsisLanguage)) {
    throw new Error('zh_CN.json: invalid NSIS language identifier')
  }
  const strings = dictionary(resource.strings)
  if (Object.keys(strings).some(key => !/^INSTALLER_[A-Z_]+$/u.test(key))) throw new Error('zh_CN.json: invalid installer string key')
  const uninstaller = dictionary(resource.uninstaller)
  return [{ id: 'zh_CN', nsisLanguage: resource.nsisLanguage, strings, uninstaller }]
}

/**
 * Generate guarded NSIS LangString declarations from the validated resource.
 * @param {ReturnType<typeof readInstallerLocales>} locales - Installer language resources.
 * @returns {string} UTF-8 NSIS source, with literal dollar signs, quotes and line breaks escaped.
 */
export function renderInstallerStrings(locales) {
  const escape = (/** @type {string} */ text) => text.replace(/\\$|"|\\r|\\n/gu, character => ({ '$': '$$', '"': '$\\"', '\\r': '$\\r', '\\n': '$\\n' })[character])
  return '; Generated from installer/locales/zh_CN.json.\n' + locales.map(locale =>
    `!ifdef LANG_${locale.nsisLanguage}\n` + Object.entries(locale.strings).map(([key, text]) =>
      `LangString ${key} \${LANG_${locale.nsisLanguage}} "${escape(text)}"\n`).join('') + '!endif\n').join('')
}
