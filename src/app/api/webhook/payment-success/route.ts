import { createHash, randomUUID, timingSafeEqual } from "crypto";
import { z } from "zod";
import mongoose, { Payment, PaymentEvent, Provider, Subscription } from "@/models";
import { db, month } from "@/lib/db";
import { sign } from "@/services/payment";
const schema = z.object({ eventId: z.string().min(1).max(100), paymentId: z.string(), type: z.enum(["payment.success", "payment.failed"]), amount: z.number(), currency: z.string() });
const reply = (status: number, result: string) => Response.json({ result }, { status });

export async function POST(req: Request) {
  const raw = await req.text();
  const given = Buffer.from(req.headers.get("x-signature") ?? "");
  const expected = Buffer.from(sign(raw));
  await db();
  await PaymentEvent.init();
  const bodyHash = createHash("sha256").update(raw).digest("hex");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    // separate id, so a forged call can never block a real event
    await PaymentEvent.create({ eventId: `invalid:${randomUUID()}`, signatureValid: false, processingStatus: "rejected", bodyHash });
    return reply(401, "invalid signature");
  }
  let json; try { json = JSON.parse(raw); } catch { return reply(400, "invalid JSON"); }
  const parsed = schema.safeParse(json);
  if (!parsed.success) return reply(400, "invalid payload");
  const e = parsed.data;
  const session = await mongoose.startSession();
  let out: [number, string] = [200, "processed"];
  const run = () => session.withTransaction(async () => {
    out = [200, "processed"];
    const seen = await PaymentEvent.findOne({ eventId: e.eventId }).session(session);
    if (seen) { out = seen.bodyHash === bodyHash ? [200, "duplicate ignored"] : [409, "event ID reused with different details"]; return; }
    const pay = await Payment.findOne({ externalPaymentId: e.paymentId }).session(session);
    if (!pay || pay.amount !== e.amount || pay.currency !== e.currency) out = [400, "payment details do not match"];
    else if (pay.status !== "pending") out = [200, "payment already settled"];
    else {
      const ok = e.type === "payment.success";
      await Payment.updateOne({ _id: pay._id }, { status: ok ? "success" : "failed" }, { session });
      const now = new Date();
      await Subscription.updateOne({ payment: pay._id }, ok ? { status: "active", monthlyQuota: 10, startedAt: now, expiresAt: new Date(+now + 30 * 864e5) } : { status: "failed" }, { session });
      if (ok) await Provider.updateOne({ _id: pay.provider }, { monthlyQuota: 10, monthlyLeadCount: 0, quotaMonth: month() }, { session });
    }
    await PaymentEvent.create([{ eventId: e.eventId, payment: pay?._id, eventType: e.type, signatureValid: true, processingStatus: out[1], bodyHash, processedAt: new Date() }], { session });
  });
  try {
    try { await run(); }
    catch (err: any) { if (err.code !== 11000) throw err; await run(); } // lost a race: now seen as duplicate
  } catch (err) { console.error(err); out = [500, "processing failed, retry"]; }
  finally { await session.endSession(); }
  return reply(...out);
}
