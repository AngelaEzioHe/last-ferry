// Assemble the production bundle, generated models and stylesheet as one local
// document. Asset loading uses the same GLTFLoader path on file: and HTTP.
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const dist = 'dist'
const read = (path) => readFile(join(dist, path), 'utf8')
let html = await read('index.html')
const js = html.match(/<script[^>]+src="\/?([^"]+.js)"[^>]*><\/script>/)
const css = html.match(/<link[^>]+href="\/?([^"]+.css)"[^>]*>/)
if (!js || !css) throw new Error('Build the Vite app before creating the standalone version')
const models = {}
for (const filename of await readdir(join(dist, 'models'))) {
  if (!filename.endsWith('.glb')) continue
  const glb = await readFile(join(dist, 'models', filename))
  models[filename.slice(0, -4)] = 'data:model/gltf-binary;base64,' + glb.toString('base64')
}
const code = await read(js[1])
const styles = await read(css[1])
const license = await readFile('LICENSE', 'utf8')
const thirdParty = await readFile('THIRD_PARTY_LICENSES.txt', 'utf8')
await writeFile(join(dist, 'LICENSE.txt'), license + '\n' + thirdParty)
html = html
  .replace(css[0], () => '<style>' + styles + '</style>')
  .replace(
    js[0],
    () => `<!-- ${license}
${thirdParty} -->
<script type="module">
window.harborAssets=${JSON.stringify(models)};
${code.replace(/<\/script/gi, '<\\/script')}
</script>`,
  )
await writeFile(join(dist, 'Last-Ferry.html'), html)
console.log('Offline edition built with ' + Object.keys(models).length + ' embedded GLBs.')
