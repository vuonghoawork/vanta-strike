const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process')

function findBlender() {
 const candidates = [
  process.env.BLENDER_PATH,
  'C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe',
  'C:\\Program Files\\Blender Foundation\\Blender 4.3\\blender.exe',
  'C:\\Program Files\\Blender Foundation\\Blender 4.2\\blender.exe',
  'blender'
 ].filter(Boolean)
 for (const c of candidates) {
  if (c === 'blender' || fs.existsSync(c)) return c
 }
 // Scan Blender Foundation folder automatically
 const base = 'C:\\Program Files\\Blender Foundation'
 if (fs.existsSync(base)) {
  for (const d of fs.readdirSync(base).sort().reverse()) {
   const exe = path.join(base, d, 'blender.exe')
   if (fs.existsSync(exe)) return exe
  }
 }
 throw new Error('Blender not found. Install Blender or set BLENDER_PATH.')
}

const blender = findBlender()
const script = path.join(__dirname, 'optimize_model.py')
const root = path.resolve(__dirname, '..')
const backupRoot = path.join(root, 'Models', '_backup')
const force = process.argv.includes('--force')
const customArgs = process.argv.slice(2).filter(a => !a.startsWith('--'))

function optimizeFile(filePath, targetTris, maxTex) {
 const abs = path.resolve(filePath)
 if (!fs.existsSync(abs)) { console.log('Skip missing:', abs); return }
 const beforeMB = fs.statSync(abs).size / 1048576
 // Skip already-small files unless --force
 if (!force && beforeMB < 3.5 && abs.endsWith('.glb')) {
  console.log(`Already light (${beforeMB.toFixed(2)} MB): ${path.basename(abs)}`)
  return
 }
 // Save untouched original backup once
 const rel = path.relative(path.join(root, 'Models'), abs).replace(/[:\\\/]/g, '_')
 const bak = path.join(backupRoot, rel)
 if (!fs.existsSync(bak)) {
  fs.mkdirSync(backupRoot, { recursive: true })
  fs.copyFileSync(abs, bak)
 }
 const tmp = abs + '.opt' + path.extname(abs)
 console.log(`Optimizing ${path.basename(abs)} (${beforeMB.toFixed(1)} MB) -> target ${targetTris} tris, max ${maxTex}px...`)
 const res = spawnSync(blender, ['--background', '--python', script, '--', bak, tmp, String(targetTris), String(maxTex)], {
  encoding: 'utf8',
  maxBuffer: 32 * 1024 * 1024
 })
 const lines = (res.stdout || '').split(/\r?\n/).filter(l => l.startsWith('OPTIMIZED') || l.startsWith('AAA_BAKED') || l.includes('Error'))
 if (res.status !== 0 || !fs.existsSync(tmp)) {
  console.error('FAILED:', abs, res.stderr?.slice(0, 400))
  return
 }
 fs.renameSync(tmp, abs)
 const afterMB = fs.statSync(abs).size / 1048576
 console.log(`  OK: ${beforeMB.toFixed(1)} MB -> ${afterMB.toFixed(2)} MB (${((1 - afterMB / beforeMB) * 100).toFixed(0)}% smaller) | ${lines.join(' ')}`)
}

if (customArgs.length) {
 for (const f of customArgs) {
  const isChar = f.toLowerCase().endsWith('.fbx')
  optimizeFile(f, isChar ? 28000 : 32000, 1024)
 }
} else {
 const weaponsDir = path.join(root, 'Models', 'weapons')
 if (fs.existsSync(weaponsDir)) {
  for (const f of fs.readdirSync(weaponsDir).filter(x => x.endsWith('.glb'))) {
   optimizeFile(path.join(weaponsDir, f), 32000, 1024)
  }
 }
 // Optimize heavy character FBXs (> 10 MB)
 for (const rel of ['Models/male/idle.fbx', 'Models/female/idle.fbx']) {
  const full = path.join(root, rel)
  if (fs.existsSync(full) && (force || fs.statSync(full).size > 10 * 1048576)) {
   optimizeFile(full, 28000, 1024)
  }
 }
}
