import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const app = '/Applications/Blender.app/Contents/MacOS/Blender'
const executable = process.env.BLENDER || (existsSync(app) ? app : 'blender')
const job = spawnSync(
  executable,
  ['-b', '--factory-startup', '--python-exit-code', '1', '-P', 'blender/build.py'],
  { stdio: 'inherit' },
)
if (job.error) throw job.error
process.exitCode = job.status ?? 1
