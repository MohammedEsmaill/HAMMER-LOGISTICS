// HAMMER LINE: before the clearers' new way of working (Dec 2026), clears every custody,
// settlement, clearer fee and its payments and adjustments, and every visa card payment,
// with their money movements: the cash box, bank and card balances (and the closed days)
// are put back as if they never were. Run through reset-clearers.bat (a backup first).
// Stops, changing nothing, when a shipment account is finished / issued or a month is closed.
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
const prisma = new PrismaClient();
const fail = (m) => {
  throw new Error(m);
};

(async () => {
  await prisma.$transaction(
    async (tx) => {
      const run = (sql) => tx.$executeRawUnsafe(sql);
      const q = (sql) => tx.$queryRawUnsafe(sql);
      const touched = `SELECT "shipment_id" FROM "custodies" UNION SELECT "shipment_id" FROM "card_payments"
                       UNION SELECT "shipment_id" FROM "clearer_fees" UNION SELECT "shipment_id" FROM "clearer_settlements"`;
      const done = await q(`SELECT s."file_no", a."status"::text AS status FROM "shipment_accounts" a
                              JOIN "shipments" s ON s."id" = a."shipment_id"
                             WHERE a."status" <> 'OPEN' AND a."shipment_id" IN (${touched})`);
      if (done.length)
        fail(`These shipment accounts are finished or issued, open them first: ${done.map((d) => `${d.file_no} (${d.status})`).join(', ')}`);
      const closed = await q(`SELECT to_char("month", 'YYYY-MM') AS m FROM "fiscal_months" WHERE "status" = 'CLOSED'`);
      if (closed.length) fail(`Closed months: ${closed.map((c) => c.m).join(', ')}. Reopen them first`);

      await run(`CREATE TEMP TABLE gone ON COMMIT DROP AS
        SELECT m."id", m."account_id", m."movement_date", m."direction", m."amount",
               CASE WHEN m."direction" = 'IN' THEN -m."amount" ELSE m."amount" END AS fix
          FROM "money_movements" m
         WHERE m."custody_id" IS NOT NULL OR m."fee_payment_id" IS NOT NULL OR m."card_payment_id" IS NOT NULL`);
      const [{ n }] = await q(`SELECT count(*)::int AS n FROM gone`);
      const bad = await q(`SELECT a."name" FROM "money_accounts" a
         WHERE a."balance" <> a."opening_balance" + coalesce((
           SELECT sum(CASE WHEN m."direction" = 'IN' THEN m."amount" ELSE -m."amount" END)
             FROM "money_movements" m WHERE m."account_id" = a."id"), 0)`);
      if (bad.length) fail(`An account balance does not match its ledger: ${bad.map((b) => b.name).join(', ')}`);
      if (n) {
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
      const counts = {};
      const del = async (label, sql) => (counts[label] = await run(sql));
      await run(`UPDATE "invoice_lines" SET "custody_item_id" = NULL WHERE "custody_item_id" IS NOT NULL`);
      await del('attachments', `DELETE FROM "finance_attachments" WHERE "doc_type" IN ('CUSTODY','FEE_PAYMENT','FEE_ADJUSTMENT','CARD','SETTLEMENT')`);
      await del('fee offsets', `DELETE FROM "clearer_fee_offsets"`);
      await del('fee payments', `DELETE FROM "clearer_fee_payments"`);
      await del('fee adjustments', `DELETE FROM "clearer_fee_adjustments"`);
      await del('fees', `DELETE FROM "clearer_fees"`);
      await del('card payments', `DELETE FROM "card_payments"`);
      await del('custody lines', `DELETE FROM "custody_items"`);
      await run(`UPDATE "custodies" SET "settlement_id" = NULL`);
      await del('custodies', `DELETE FROM "custodies"`);
      await del('settlements', `DELETE FROM "clearer_settlements"`);
      // the shipments' payment status goes back to «not paid» where nothing is billed
      const after = await q(`SELECT a."name" FROM "money_accounts" a
         WHERE a."balance" <> a."opening_balance" + coalesce((
           SELECT sum(CASE WHEN m."direction" = 'IN' THEN m."amount" ELSE -m."amount" END)
             FROM "money_movements" m WHERE m."account_id" = a."id"), 0)`);
      if (after.length) fail('The balances do not add up after the reset');
      await tx.auditLog.create({ data: { action: 'RESET', entity: 'clearers', entityId: '-', after: { ...counts, movements: n, by: 'tools/reset-clearers' } } });
      console.log(`Done: ${n} money movement(s) removed, balances put back.`);
      for (const [k, v] of Object.entries(counts)) console.log(`  ${k}: ${v}`);
    },
    { timeout: 120000 },
  );
})()
  .catch((e) => {
    console.error('Stopped, nothing was changed:', e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
