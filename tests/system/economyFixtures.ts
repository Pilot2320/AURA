import { execFileSync } from 'node:child_process'

/** Test setup only. This module is never bundled into the app and cannot target another Compose project. */
export function fundQaWallet(user: { id: string; nickname: string }) {
  if (!/^[0-9a-f-]{36}$/i.test(user.id) || !/^qa_[0-9a-f]+$/.test(user.nickname))
    throw new Error('Only generated QA accounts may be seeded')
  const container = 'aura-qa-postgres-1'
  const project = execFileSync(
    'docker',
    ['inspect', '--format', '{{index .Config.Labels "com.docker.compose.project"}}', container],
    { encoding: 'utf8', windowsHide: true },
  ).trim()
  if (project !== 'aura-qa') throw new Error('Refusing to seed a non-QA database')
  const sql = `BEGIN;
    SELECT pg_advisory_xact_lock(42650014);
    WITH funded AS (
      UPDATE auron_accounts SET balance=balance+1000 WHERE user_id='${user.id}'::uuid
      AND EXISTS(SELECT 1 FROM profiles WHERE id='${user.id}'::uuid AND nickname='${user.nickname}')
      RETURNING user_id,balance
    ) INSERT INTO auron_ledger(user_id,delta,balance,reason,reference)
      SELECT user_id,1000,balance,'qa_fixture','playwright_setup' FROM funded;
    COMMIT;`
  const result = execFileSync(
    'docker',
    ['exec', '-i', container, 'psql', '-U', 'aura', '-d', 'core', '--set=ON_ERROR_STOP=1'],
    { input: sql, encoding: 'utf8', windowsHide: true },
  )
  if (!result.includes('INSERT 0 1')) throw new Error('QA wallet fixture was not inserted')
}
