import { spawnSync } from 'node:child_process'
import { generateKeyPairSync, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const folder = dirname(fileURLToPath(import.meta.url))
const root = resolve(folder, '../..')
const state = join(folder, '.state')
const secrets = join(state, 'secrets')
const env = join(state, '.env')
const command = process.argv[2] ?? 'up'
if (!['up', 'web', 'build', 'stop', 'status', 'logs'].includes(command)) {
  throw new Error(
    'Use up, web, build, stop, status or logs. Database volumes are never removed by this script.',
  )
}
mkdirSync(secrets, { recursive: true })
if (!existsSync(env)) {
  writeFileSync(
    env,
    [
      `POSTGRES_PASSWORD=${randomBytes(24).toString('hex')}`,
      `INTERNAL_TOKEN=${randomBytes(32).toString('hex')}`,
      `SECRET_KEY_BASE=${randomBytes(64).toString('base64')}`,
      'LIVEKIT_API_KEY=aura-qa',
      `LIVEKIT_API_SECRET=${randomBytes(32).toString('hex')}`,
      '',
    ].join('\n'),
    { mode: 0o600 },
  )
}
if (!existsSync(join(secrets, 'jwt.pem'))) {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  writeFileSync(join(secrets, 'jwt.pem'), privateKey.export({ type: 'pkcs8', format: 'pem' }), {
    mode: 0o600,
  })
}
if (!existsSync(join(secrets, 'mailpit.crt'))) {
  const openssl =
    process.platform === 'win32'
      ? // biome-ignore lint/suspicious/noUndeclaredEnvVars: local CLI, never run or cached by Turbo
        join(process.env.ProgramFiles ?? 'C:/Program Files', 'Git/usr/bin/openssl.exe')
      : 'openssl'
  const run = (args) => {
    const result = spawnSync(openssl, args, { cwd: secrets, stdio: 'pipe', windowsHide: true })
    if (result.status !== 0) throw new Error(`OpenSSL failed: ${result.stderr?.toString() ?? result.error}`)
  }
  run([
    'req',
    '-x509',
    '-newkey',
    'rsa:2048',
    '-nodes',
    '-keyout',
    'mail-ca.key',
    '-out',
    'mail-ca.crt',
    '-days',
    '365',
    '-subj',
    '/CN=AURA Local QA CA',
  ])
  run([
    'req',
    '-new',
    '-newkey',
    'rsa:2048',
    '-nodes',
    '-keyout',
    'mailpit.key',
    '-out',
    'mailpit.csr',
    '-subj',
    '/CN=mailpit',
  ])
  writeFileSync(join(secrets, 'mailpit.ext'), 'subjectAltName=DNS:mailpit\nextendedKeyUsage=serverAuth\n')
  run([
    'x509',
    '-req',
    '-in',
    'mailpit.csr',
    '-CA',
    'mail-ca.crt',
    '-CAkey',
    'mail-ca.key',
    '-CAcreateserial',
    '-out',
    'mailpit.crt',
    '-days',
    '365',
    '-extfile',
    'mailpit.ext',
  ])
}
if (command === 'web') {
  // Static command only: pnpm's Windows launcher needs cmd.exe.
  const build = spawnSync(
    process.platform === 'win32' ? 'cmd.exe' : 'pnpm',
    process.platform === 'win32'
      ? ['/d', '/s', '/c', 'pnpm --filter @aura/web build']
      : ['--filter', '@aura/web', 'build'],
    {
      cwd: root,
      stdio: 'inherit',
      windowsHide: true,
    },
  )
  if (build.status !== 0) process.exit(build.status ?? 1)
}
const args = {
  up: ['up', '-d', '--build', '--wait', '--wait-timeout', '180'],
  web: ['cp', 'apps/web/dist/.', 'gateway:/srv/web'],
  build: ['build'],
  stop: ['stop'],
  status: ['ps'],
  logs: ['logs', '--tail=80'],
}[command]
console.log(`AURA isolated QA stack: ${command}. Web https://localhost:18443, mailbox http://localhost:18025`)
const result = spawnSync(
  'docker',
  ['compose', '--env-file', env, '-f', join(folder, 'compose.yml'), ...args],
  {
    cwd: root,
    stdio: 'inherit',
    windowsHide: true,
  },
)
process.exitCode = result.status ?? 1
