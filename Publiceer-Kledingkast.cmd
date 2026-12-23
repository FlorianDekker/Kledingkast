@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "npm_config_cache=%CD%\.npm-cache"
node -e "const fs=require('node:fs');const code=fs.readFileSync(process.argv[1],'utf8').split('// BEGIN NODE' + ' CODE').pop();new Function('require',code)(require)" "%~f0"
if errorlevel 1 (
  echo Publicatie niet bevestigd. Zie de melding hierboven.
  pause
  exit /b 1
)
pause
exit /b 0
// BEGIN NODE CODE
const fs = require('node:fs')
const { execSync } = require('node:child_process')
const site = 'https://floriandekker.github.io/Kledingkast/'
const run = cmd => execSync(cmd, { stdio: 'inherit' })

async function publish() {
  const remote = execSync('git remote get-url origin', { encoding: 'utf8' }).trim()
  if (!/^https:\/\/github\.com\/floriandekker\/kledingkast(?:\.git)?\/?$/i.test(remote)) {
    throw Error('Onverwachte GitHub-repository. Publicatie gestopt.')
  }
  if (!fs.existsSync('node_modules/.bin/vite.cmd') || !fs.existsSync('node_modules/.bin/gh-pages.cmd')) {
    run('npm ci --legacy-peer-deps --no-audit --no-fund')
  }
  run('npm run build')
  const manifest = 'data/lagen/lagen.json'
  const layers = JSON.parse(fs.readFileSync('dist/' + manifest, 'utf8')).lagen
  const collars = ['kraag-olijfgroen-1.png', 'kraag-gestreept-1.png']
  const files = layers.flatMap(l => [l.file, l.mask?.file]).filter(Boolean).concat(collars)
  const sw = fs.readFileSync('dist/sw.js', 'utf8')
  for (const file of files) {
    const path = 'data/lagen/' + file
    if (!fs.readFileSync('dist/' + path).equals(fs.readFileSync('public/' + path)) || !sw.includes(file)) {
      throw Error('Kledinglaag ontbreekt of wijkt af in de offline build: ' + file)
    }
  }
  console.log(files.length + ' kledingbestanden gecontroleerd. Publiceren naar gh-pages...')
  run('node_modules\\.bin\\gh-pages.cmd -d dist')
  console.log('Verzonden. Wachten tot GitHub Pages de nieuwe versie toont...')
  const expected = ['index.html', manifest, ...collars.map(f => 'data/lagen/' + f)]
  async function matches(file) {
    const response = await fetch(site + file + '?check=' + Date.now(), { signal: AbortSignal.timeout(12000) })
    if (!response.ok) return false
    const local = fs.readFileSync('dist/' + file)
    const live = Buffer.from(await response.arrayBuffer())
    return file.endsWith('.png') ? live.equals(local) :
      live.toString().replaceAll('\r', '') === local.toString().replaceAll('\r', '')
  }
  for (let i = 0; i < 24; i++) {
    try {
      if (await matches(expected[0]) && (await Promise.all(expected.slice(1).map(matches))).every(Boolean)) {
        console.log('Nieuwe versie live op ' + site)
        return
      }
    } catch (error) {
      console.log('Controle: ' + error.message)
    }
    await new Promise(resolve => setTimeout(resolve, 10000))
  }
  throw Error('Upload gelukt, maar de nieuwe versie op ' + site + ' is nog niet bevestigd.')
}
publish().catch(error => { console.error(error.message); process.exitCode = 1 })
