import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const root = resolve('src/translations/locales')
const namespaces = (await readdir(resolve(root, 'en'))).filter((file) => file.endsWith('.json')).sort()
const locales = ['en', 'te', 'hi']
let failed = false

function flatten(value, prefix = '', result = new Map()) {
  for (const [key, item] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (item && typeof item === 'object' && !Array.isArray(item)) flatten(item, path, result)
    else result.set(path, item)
  }
  return result
}

function placeholders(value) {
  return [...String(value).matchAll(/{{\s*([^,}\s]+)(?:\s*,[^}]*)?\s*}}/g)]
    .map((match) => match[1])
    .sort()
    .join(',')
}

for (const namespace of namespaces) {
  const catalogues = new Map()
  for (const locale of locales) {
    try {
      catalogues.set(locale, flatten(JSON.parse(await readFile(resolve(root, locale, namespace), 'utf8'))))
    } catch (error) {
      failed = true
      console.error(`${locale}/${namespace}: unable to read JSON (${error.message})`)
    }
  }
  const reference = catalogues.get('en')
  if (!reference) continue
  for (const locale of locales.slice(1)) {
    const candidate = catalogues.get(locale)
    if (!candidate) continue
    for (const key of reference.keys()) {
      if (!candidate.has(key)) {
        failed = true
        console.error(`${locale}/${namespace}: missing key ${key}`)
      } else if (typeof candidate.get(key) === 'string' && !candidate.get(key).trim()) {
        failed = true
        console.error(`${locale}/${namespace}: empty translation for ${key}`)
      } else if (placeholders(candidate.get(key)) !== placeholders(reference.get(key))) {
        failed = true
        console.error(`${locale}/${namespace}: interpolation mismatch for ${key}`)
      }
    }
    for (const key of candidate.keys()) {
      if (!reference.has(key)) {
        failed = true
        console.error(`${locale}/${namespace}: extra key ${key} (add it to English or remove it)`)
      }
    }
  }
}

if (failed) process.exitCode = 1
else console.log(`Translation keys match across ${locales.join(', ')} (${namespaces.length} namespaces).`)
