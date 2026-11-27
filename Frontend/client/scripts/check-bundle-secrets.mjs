import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'

const root = path.resolve('dist')
const patterns = [
  ['private key', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9_]{30,}\b/],
  ['Stripe live secret', /\bsk_live_[A-Za-z0-9]{20,}\b/],
]

async function filesIn(directory) {
  const items = await readdir(directory, { withFileTypes: true })
  const nested = await Promise.all(items.map((item) => {
    const fullPath = path.join(directory, item.name)
    return item.isDirectory() ? filesIn(fullPath) : [fullPath]
  }))
  return nested.flat()
}

const hits = []
for (const file of await filesIn(root)) {
  const content = await readFile(file, 'utf8')
  for (const [label, pattern] of patterns) {
    if (pattern.test(content)) hits.push(`${label}: ${path.relative(root, file)}`)
  }
}

if (hits.length) {
  console.error(`Possible credentials found in production output:\n${hits.join('\n')}`)
  process.exitCode = 1
} else {
  console.log('No known private-key or credential patterns found in production output.')
}
