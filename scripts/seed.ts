import mongoose, { AllocationCounter, Enquiry, LeadAssignment, Notification, Payment, PaymentEvent, Subscription, Provider, Service } from "../src/models";
import { db } from "../src/lib/db";
async function main() {
  await db();
  for (const M of [Service, Provider, Enquiry, LeadAssignment, AllocationCounter, Notification, Payment, PaymentEvent, Subscription]) { await M.createCollection(); await M.syncIndexes(); }
  const s: any[] = [];
  for (const i of [1, 2, 3]) {
    s.push(await Service.findOneAndUpdate({ name: `Service ${i}` }, { $setOnInsert: { description: `Service ${i}` } }, { upsert: true, new: true }));
    await AllocationCounter.updateOne({ service: s[i - 1]._id }, { $setOnInsert: { rotationIndex: 0 } }, { upsert: true });
  }
  for (let i = 1; i <= 8; i++)
    await Provider.updateOne({ name: `Provider ${i}` }, { $setOnInsert: { services: [s[i <= 4 ? 0 : 1]._id, s[2]._id], monthlyQuota: 10, monthlyLeadCount: 0, isActive: true } }, { upsert: true });
  console.log("Seeded"); await mongoose.disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
