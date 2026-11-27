import { readFile, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import path from 'node:path'

const dist = path.resolve('dist')
const manifest = JSON.parse(await readFile(path.join(dist, '.vite', 'manifest.json'), 'utf8'))
const entries = Object.entries(manifest)
const routes = [
  ['Public', [/PublicPages/]],
  ['Authentication', [/AuthPages/]],
  ['Job seeker', [/DashboardRoutePage/, /JobSeekerModules/]],
  ['Employer', [/DashboardRoutePage/, /EmployerModules/]],
  ['Admin', [/DashboardRoutePage/, /AdminModules/]],
  ['Training', [/DashboardRoutePage/, /TrainingModules/]],
  ['Offline', [/OfflineSyncPage/]],
  ['Design system', [/DesignSystem/]],
]

function locate(regex) {
  const found = entries.find(([, chunk]) => regex.test(chunk.file))
  if (!found) throw new Error(`Could not find production chunk matching ${regex}`)
  return found[0]
}

function closure(key, seen = new Set(), isRoot = true) {
  if ((!isRoot && key === 'index.html') || seen.has(key)) return seen
  seen.add(key)
  for (const dependency of manifest[key]?.imports ?? []) closure(dependency, seen, false)
  return seen
}

const sizes = new Map()
for (const chunk of Object.values(manifest)) {
  const bytes = await readFile(path.join(dist, chunk.file))
  sizes.set(chunk.file, { raw: bytes.byteLength, gzip: gzipSync(bytes).byteLength })
  for (const asset of chunk.css ?? []) {
    if (!sizes.has(asset)) {
      const css = await readFile(path.join(dist, asset))
      sizes.set(asset, { raw: css.byteLength, gzip: gzipSync(css).byteLength })
    }
  }
}

function filesFor(keys) {
  const files = new Set()
  for (const key of keys) {
    const chunk = manifest[key]
    files.add(chunk.file)
    for (const css of chunk.css ?? []) files.add(css)
  }
  return files
}

const shell = filesFor(closure(locate(/index-/)))
const sizeOf = (files, field) => [...files].reduce((sum, file) => sum + (sizes.get(file)?.[field] ?? 0), 0)
const rows = routes.map(([name, roots]) => {
  const routeFiles = roots.flatMap((regex) => [...filesFor(closure(locate(regex)))])
  const total = new Set([...shell, ...routeFiles])
  const additional = new Set([...total].filter((file) => !shell.has(file)))
  return `| ${name} | ${(sizeOf(additional, 'raw') / 1024).toFixed(1)} KiB | ${(sizeOf(additional, 'gzip') / 1024).toFixed(1)} KiB | ${(sizeOf(total, 'raw') / 1024).toFixed(1)} KiB | ${(sizeOf(total, 'gzip') / 1024).toFixed(1)} KiB |`
})

const report = [
  '# Production route bundle report',
  '',
  `Generated from Vite manifest at ${new Date().toISOString()}. The startup shell contains the HTML entry's JavaScript/CSS and static imports. Route additional bytes include its route chunk and static import closure not already in the shell. Route total is shell plus additional bytes. Chunks loaded later by user interaction are excluded. Gzip uses Node zlib defaults; transfer size can differ due to server compression settings.`,
  '',
  `Startup shell: ${(sizeOf(shell, 'raw') / 1024).toFixed(1)} KiB raw, ${(sizeOf(shell, 'gzip') / 1024).toFixed(1)} KiB gzip across ${shell.size} files.`,
  '',
  '| Route area | Additional raw | Additional gzip | Total raw | Total gzip |',
  '| --- | ---: | ---: | ---: | ---: |',
  ...rows,
  '',
].join('\n')

await writeFile(path.join(dist, 'route-bundle-report.md'), report)
await writeFile(path.resolve('bundle-report.md'), report)
console.log(report)
