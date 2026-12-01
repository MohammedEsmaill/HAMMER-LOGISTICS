// HAMMER LINE: sets clients' opening balances (الرصيد السابق) from tools\client-balances.csv,
// the same way the clients screen does: the payment status of each client's shipments is
// worked out again, and every change goes into the audit log. All or nothing.
// CSV lines: name,egp,usd  (a first line "name,egp,usd" is skipped)
const fs = require('fs');
const path = require('path');
const api = path.join(__dirname, '..', 'apps', 'api');
if (!process.env.DATABASE_URL) {
  const env = fs.readFileSync(path.join(api, '.env'), 'utf8');
  const url = /^DATABASE_URL\s*=\s*"?([^"\r\n]+)"?/m.exec(env);
  if (!url) throw new Error('DATABASE_URL is not in apps\\api\\.env');
  process.env.DATABASE_URL = url[1];
}
const { PrismaClient, Prisma } = require(path.join(api, 'node_modules', '@prisma', 'client'));
const { recomputeClientPayments } = require(path.join(api, 'dist', 'finance', 'client-allocation.js'));

const file = process.argv[2] || path.join(__dirname, 'client-balances.csv');
const rows = fs
  .readFileSync(file, 'utf8')
  .replace(/^﻿/, '')
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter((l) => l && !/^name\s*,/i.test(l))
  .map((l) => {
    const m = /^(.*),\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)$/.exec(l);
    if (!m) throw new Error(`Cannot read this line: ${l}`);
    return { name: m[1].trim().replace(/^"|"$/g, ''), egp: new Prisma.Decimal(m[2]), usd: new Prisma.Decimal(m[3]) };
  });

const prisma = new PrismaClient();
const today = () => new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }));
const pick = (c) => ({ openingEgp: c.openingEgp.toString(), openingUsd: c.openingUsd.toString(), openingDate: c.openingDate });

(async () => {
  await prisma.$transaction(async (tx) => {
    for (const r of rows) {
      const found = await tx.client.findMany({
        where: { name: { equals: r.name, mode: 'insensitive' }, deletedAt: null },
        select: { id: true, name: true, openingEgp: true, openingUsd: true, openingDate: true },
      });
      if (found.length !== 1) throw new Error(`${found.length ? 'More than one client' : 'No client'} named "${r.name}"`);
      const c = found[0];
      if (c.openingEgp.equals(r.egp) && c.openingUsd.equals(r.usd)) {
        console.log(`${c.name}: already ${r.egp} EGP / ${r.usd} USD`);
        continue;
      }
      const any = !r.egp.isZero() || !r.usd.isZero();
      const data = { openingEgp: r.egp, openingUsd: r.usd, openingDate: any ? (c.openingDate ?? today()) : null };
      const after = await tx.client.update({ where: { id: c.id }, data, select: { openingEgp: true, openingUsd: true, openingDate: true } });
      await recomputeClientPayments(tx, c.id);
      await tx.auditLog.create({
        data: { action: 'UPDATE', entity: 'client', entityId: String(c.id), before: JSON.parse(JSON.stringify(pick(c))), after: JSON.parse(JSON.stringify({ ...pick(after), by: 'tools/set-client-balances' })) },
      });
      console.log(`${c.name}: ${c.openingEgp} EGP / ${c.openingUsd} USD  ->  ${r.egp} EGP / ${r.usd} USD`);
    }
  });
  console.log('Done.');
})()
  .catch((e) => {
    console.error('Stopped, nothing was changed:', e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
