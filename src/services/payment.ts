import { createHmac, randomUUID } from "crypto";
import mongoose, { Payment, Provider, Subscription } from "@/models";
import { db } from "@/lib/db";
export const sign = (raw: string) => {
  if (!process.env.WEBHOOK_SECRET) throw new Error("WEBHOOK_SECRET is not set");
  return createHmac("sha256", process.env.WEBHOOK_SECRET).update(raw).digest("hex");
};
export async function subscribe(providerName: string) {
  await db();
  await Promise.all([Payment.init(), Subscription.init()]);
  const provider = await Provider.findOne({ name: providerName });
  if (!provider) return null;
  const s = await mongoose.startSession();
  const data = { paymentId: `pay_${randomUUID()}`, amount: 999, currency: "INR" };
  try {
    await s.withTransaction(async () => {
      const [p] = await Payment.create([{ provider: provider._id, amount: data.amount, currency: data.currency, externalPaymentId: data.paymentId }], { session: s });
      await Subscription.create([{ provider: provider._id, payment: p._id }], { session: s });
    });
  } finally { await s.endSession(); }
  return data;
}
