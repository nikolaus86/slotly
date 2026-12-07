// HTTP evidence helper for the local Practical Work 7–8 demonstration.
const base = (process.env.SLOTLY_BASE_URL || 'http://127.0.0.1:3107').replace(/\/$/, '');
const token = process.env.SLOTLY_TOKEN || 'slotly_demo_token_b';
const auth = { Authorization: `Bearer ${token}` };
const originalNames = Array.from({ length: 5 }, (_, i) => `PW78 original ${String(i + 1).padStart(2, '0')}`);
const afterNames = ['PW78 after backup 01', 'PW78 after backup 02'];
const common = { service: 'Consultation', date: '2027-01-15' };
const utc = () => new Date().toISOString();

async function request(path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers: { ...auth, ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`${options.method || 'GET'} ${path}: HTTP ${response.status} ${JSON.stringify(body)}`);
  return { status: response.status, body };
}
const list = async () => (await request('/api/bookings')).body;
async function create(customerName) {
  return (await request('/api/bookings', { method: 'POST', body: JSON.stringify({ ...common, customerName }) })).body;
}
async function writeEvidence(file, data) {
  const fs = await import('node:fs/promises');
  await fs.writeFile(file, `${JSON.stringify(data, null, 2)}\n`);
}

const mode = process.argv[2];
let evidence;
if (mode === 'create-originals') {
  const before = await list();
  if (before.length !== 0) throw new Error(`Expected empty test tenant, found ${before.length} bookings.`);
  const created = [];
  for (const name of originalNames) created.push(await create(name));
  const visible = await list();
  if (visible.length !== 5) throw new Error(`Expected 5 bookings, found ${visible.length}.`);
  evidence = { capturedAtUtc: utc(), action: mode, status: 200, count: visible.length, records: visible };
  await writeEvidence('evidence/pw78-before-backup.json', evidence);
} else if (mode === 'create-after') {
  const before = await list();
  if (before.length !== 5) throw new Error(`Expected 5 pre-backup bookings, found ${before.length}.`);
  const created = [];
  for (const name of afterNames) created.push(await create(name));
  const visible = await list();
  if (visible.length !== 7) throw new Error(`Expected 7 bookings, found ${visible.length}.`);
  evidence = { capturedAtUtc: utc(), action: mode, status: 200, count: visible.length, records: visible };
  await writeEvidence('evidence/pw78-seven-before-failure.json', evidence);
} else if (mode === 'verify-empty') {
  const visible = await list();
  if (visible.length !== 0) throw new Error(`Expected empty recovered store, found ${visible.length} bookings.`);
  evidence = { capturedAtUtc: utc(), action: mode, status: 200, count: visible.length, records: visible };
  await writeEvidence('evidence/pw78-empty-after-failure.json', evidence);
} else if (mode === 'verify-recovered') {
  const readStartedAtUtc = utc();
  const visible = await list();
  if (visible.length !== 5 || visible.some((r) => !originalNames.includes(r.customerName))) {
    throw new Error(`Expected exactly five original bookings; got ${visible.map((r) => r.customerName).join(', ')}`);
  }
  const individualReads = [];
  for (const record of visible) {
    const read = await request(`/api/bookings/${record.id}`);
    const actual = read.body;
    for (const field of ['id', 'tenantId', 'customerName', 'service', 'date', 'status']) {
      if (actual[field] !== record[field]) throw new Error(`Recovered record ${record.id} differs at ${field}.`);
    }
    individualReads.push({ status: read.status, record: actual });
  }
  const absentAfterBackup = afterNames.every((name) => !visible.some((r) => r.customerName === name));
  if (!absentAfterBackup) throw new Error('A post-backup booking was unexpectedly restored.');
  const newRecord = await create('PW78 recovered write check');
  const readBack = await request(`/api/bookings/${newRecord.id}`);
  if (JSON.stringify(readBack.body) !== JSON.stringify(newRecord)) throw new Error('New record read-back did not match create response.');
  evidence = {
    action: mode,
    readStartedAtUtc,
    readAndWriteVerifiedAtUtc: utc(),
    listStatus: 200,
    countBeforeNewRecord: visible.length,
    originals: visible,
    individualReads,
    postBackupRecordsAbsent: absentAfterBackup,
    newRecord: { createStatus: 201, record: newRecord, readStatus: readBack.status, readBack: readBack.body },
  };
  await writeEvidence('evidence/pw78-after-recovery.json', evidence);
} else {
  throw new Error('Usage: node scripts/pw78-api.mjs create-originals|create-after|verify-empty|verify-recovered');
}
console.log(JSON.stringify(evidence, null, 2));
