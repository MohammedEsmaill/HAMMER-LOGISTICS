// HAMMER LINE: deletes one custody (عهدة) from the database as if it was never registered:
// its settlement lines, its money movements (the cash box / bank balances and the closed
// days put back), its attachments' rows, and the clearer's fee computed with it (when
// nothing was paid on it). The clearer's kept amounts are spread over his fees again.
// Run through delete-custody.bat (it takes a backup first). All or nothing.
// Usage: node tools/delete-custody.js CU26-0004
const fs = require('fs');
const path = require('path');
const api = path.join(__dirname, '..', 'apps', 'api');
if (!process.env.DATABASE_URL) {
  const env = fs.readFileSync(path.join(api, '.env'), 'utf8');
  const url = /^DATABASE_URL\s*=\s*"?([^"\r\n]+)"?/m.exec(env);
  if (!url) throw new Error('DATABASE_URL is not in apps\\api\\.env');
  process.env.DATABASE_URL = url[1];
}
const { PrismaClient } = require(path.join(api, 'node_modules', '@prisma', 'client'));
const { ClearerFeesService } = require(path.join(api, 'dist', 'finance', 'clearer-fees.service.js'));

const no = (process.argv[2] || '').trim().toUpperCase();
if (!/^CU\d{2}-\d{4}$/.test(no)) {
  console.error('Write the custody number, example: CU26-0004');
  process.exit(1);
}
const prisma = new PrismaClient();
const fail = (msg) => {
  throw new Error(msg);
};
const monthOf = (d) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));

(async () => {
  await prisma.$transaction(
    async (tx) => {
      const c = await tx.custody.findUnique({
        where: { custodyNo: no },
        include: { shipment: { select: { fileNo: true } }, computedFee: { include: { payments: true, adjustments: true } }, movements: true },
      });
      if (!c) fail(`No custody ${no}`);
      if (c.approvalStatus === 'APPROVED') fail(`${no} is already approved: it cannot be deleted`);
      const account = await tx.shipmentAccount.findUnique({ where: { shipmentId: c.shipmentId } });
      if (account && account.status !== 'OPEN') fail(`The account of shipment ${c.shipment.fileNo} is ${account.status}: open it again first`);
      const days = [c.issueDate, c.settlementDate, ...c.movements.map((m) => m.movementDate)].filter(Boolean);
      const closed = await tx.fiscalMonth.findFirst({ where: { status: 'CLOSED', month: { in: days.map(monthOf) } } });
      if (closed) fail(`The month ${closed.month.toISOString().slice(0, 7)} is closed: open it again first`);
      const fee = c.computedFee;
      if (fee && fee.payments.length) fail(`The clearer's fee of shipment ${c.shipment.fileNo} was paid: it cannot be deleted`);
      if (fee && fee.adjustments.length) fail(`The clearer's fee of shipment ${c.shipment.fileNo} has adjustments: it cannot be deleted`);

      const ids = c.movements.map((m) => m.id);
      const run = (sql) => tx.$executeRawUnsafe(sql);
      if (ids.length) {
        const list = ids.join(',');
        await run(`CREATE TEMP TABLE gone ON COMMIT DROP AS
          SELECT m."id", m."account_id", m."movement_date", m."direction", m."amount",
                 CASE WHEN m."direction" = 'IN' THEN -m."amount" ELSE m."amount" END AS fix
            FROM "money_movements" m WHERE m."id" IN (${list})`);
        const bad = await tx.$queryRawUnsafe(`SELECT a."name" FROM "money_accounts" a
           WHERE a."id" IN (SELECT "account_id" FROM gone)
             AND a."balance" <> a."opening_balance" + coalesce((
                   SELECT sum(CASE WHEN m."direction" = 'IN' THEN m."amount" ELSE -m."amount" END)
                     FROM "money_movements" m WHERE m."account_id" = a."id"), 0)`);
        if (bad.length) fail('An account balance does not match its ledger');
        await run(`ALTER TABLE "money_movements" DISABLE TRIGGER "money_movements_append_only"`);
        await run(`UPDATE "money_movements" m
             SET "balance_after" = m."balance_after" + (
                   SELECT sum(g.fix) FROM gone g WHERE g."account_id" = m."account_id" AND g."id" < m."id")
           WHERE m."id" NOT IN (SELECT "id" FROM gone)
             AND EXISTS (SELECT 1 FROM gone g WHERE g."account_id" = m."account_id" AND g."id" < m."id")`);
        await run(`DELETE FROM "money_movements" WHERE "id" IN (SELECT "id" FROM gone) AND "reversal_of_id" IS NOT NULL`);
        await run(`DELETE FROM "money_movements" WHERE "id" IN (SELECT "id" FROM gone)`);
        await run(`ALTER TABLE "money_movements" ENABLE TRIGGER "money_movements_append_only"`);
        await run(`UPDATE "money_accounts" a
             SET "balance" = a."balance" + (SELECT sum(g.fix) FROM gone g WHERE g."account_id" = a."id")
           WHERE a."id" IN (SELECT "account_id" FROM gone)`);
        await run(`UPDATE "journal_day_accounts" d
             SET "opening" = d."opening" + coalesce((SELECT sum(g.fix) FROM gone g WHERE g."account_id" = d."account_id" AND g."movement_date" < d."date"), 0),
                 "in"      = d."in"  - coalesce((SELECT sum(g."amount") FROM gone g WHERE g."account_id" = d."account_id" AND g."movement_date" = d."date" AND g."direction" = 'IN'), 0),
                 "out"     = d."out" - coalesce((SELECT sum(g."amount") FROM gone g WHERE g."account_id" = d."account_id" AND g."movement_date" = d."date" AND g."direction" = 'OUT'), 0),
                 "closing" = d."closing" + coalesce((SELECT sum(g.fix) FROM gone g WHERE g."account_id" = d."account_id" AND g."movement_date" <= d."date"), 0)
           WHERE d."account_id" IN (SELECT "account_id" FROM gone)
             AND d."date" >= (SELECT min(g."movement_date") FROM gone g WHERE g."account_id" = d."account_id")`);
      }

      // statement lines built from its settlement items keep their text, without the link
      await run(`UPDATE "invoice_lines" SET "custody_item_id" = NULL
                  WHERE "custody_item_id" IN (SELECT "id" FROM "custody_items" WHERE "custody_id" = ${c.id})`);
      await tx.financeAttachment.deleteMany({ where: { docType: 'CUSTODY', docId: c.id } });
      if (fee) await tx.clearerFee.delete({ where: { id: fee.id } });
      await tx.custody.delete({ where: { id: c.id } }); // its items and offsets go with it
      if (c.clearerId) await ClearerFeesService.prototype.allocateKept.call(null, tx, c.clearerId);

      if (ids.length) {
        const bad = await tx.$queryRawUnsafe(`SELECT a."name" FROM "money_accounts" a
           WHERE a."id" IN (SELECT "account_id" FROM gone)
             AND (a."balance" <> a."opening_balance" + coalesce((
                    SELECT sum(CASE WHEN m."direction" = 'IN' THEN m."amount" ELSE -m."amount" END)
                      FROM "money_movements" m WHERE m."account_id" = a."id"), 0)
               OR a."balance" <> coalesce((SELECT m."balance_after" FROM "money_movements" m
                                            WHERE m."account_id" = a."id" ORDER BY m."id" DESC LIMIT 1), a."opening_balance"))`);
        if (bad.length) fail('The balances do not add up after the delete');
      }
      const { movements: _m, computedFee: _f, ...snapshot } = c;
      await tx.auditLog.create({
        data: { action: 'DELETE', entity: 'custody', entityId: String(c.id), before: JSON.parse(JSON.stringify({ ...snapshot, by: 'tools/delete-custody' })) },
      });
      console.log(`Deleted custody ${no} (${c.amount} ${c.currency}, shipment ${c.shipment.fileNo})${fee ? ', and the clearer fee computed with it' : ''}.`);
      if (ids.length) console.log(`${ids.length} money movement(s) removed; the balances are back as before.`);
    },
    { timeout: 60000 },
  );
})()
  .catch((e) => {
    console.error('Stopped, nothing was changed:', e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
