import mongoose, { AllocationCounter, Enquiry, LeadAssignment, Notification, Provider, Service } from "@/models";
import { month } from "@/lib/db";

const n = (...ids: number[]) => ids.map((i) => `Provider ${i}`);
const RULES: Record<string, { must: string[]; pool: string[] }> = {
  "Service 1": { must: n(1), pool: n(2, 3, 4) },
  "Service 2": { must: n(5), pool: n(6, 7, 8) },
  "Service 3": { must: n(1, 4), pool: n(2, 3, 5, 6, 7, 8) },
};
class Pending extends Error {}

export async function allocate(enquiryId: string) {
  const session = await mongoose.startSession();
  try {
    // withTransaction retries transient errors and write conflicts
    await session.withTransaction(async () => {
      const enquiry = await Enquiry.findOneAndUpdate({ _id: enquiryId, allocationStatus: "pending" },
        { allocationStatus: "allocated", allocationFailureReason: null }, { session });
      if (!enquiry) return; // already allocated
      const service = await Service.findById(enquiry.service).session(session);
      const rule = RULES[service.name];
      const counter = await AllocationCounter.findOneAndUpdate({ service: service._id },
        { $inc: { version: 1 } }, { session, new: true, upsert: true });
      const all = await Provider.find({ name: { $in: [...rule.must, ...rule.pool] } }).session(session);
      const byName = new Map(all.map((p) => [p.name, p]));
      const m = month();
      const ok = (name: string) => {
        const p = byName.get(name);
        return !!p?.isActive && (p.quotaMonth !== m || p.monthlyLeadCount < p.monthlyQuota);
      };
      const blocked = rule.must.find((x) => !ok(x));
      if (blocked) throw new Pending(`Mandatory ${blocked} is inactive or out of quota`);
      const chosen = [...rule.must];
      const start = counter.rotationIndex % rule.pool.length;
      let next = start;
      for (let k = 0; k < rule.pool.length && chosen.length < 3; k++) {
        const i = (start + k) % rule.pool.length;
        if (ok(rule.pool[i])) { chosen.push(rule.pool[i]); next = (i + 1) % rule.pool.length; }
      }
      if (chosen.length < 3) throw new Pending("Not enough eligible additional providers");
      for (const name of chosen) {
        const p = byName.get(name)!;
        const r = await Provider.updateOne(
          { _id: p._id, isActive: true, $or: [{ quotaMonth: { $ne: m } }, { quotaMonth: m, monthlyLeadCount: { $lt: p.monthlyQuota } }] },
          [{ $set: { monthlyLeadCount: { $cond: [{ $eq: ["$quotaMonth", m] }, { $add: ["$monthlyLeadCount", 1] }, 1] }, quotaMonth: m } }],
          { session });
        if (!r.modifiedCount) throw new Pending(`${name} has no quota left`);
      }
      await LeadAssignment.create(chosen.map((c) => ({ enquiry: enquiry._id, provider: byName.get(c)!._id })), { session, ordered: true });
      await Notification.create(chosen.map((c) => ({ enquiry: enquiry._id, provider: byName.get(c)!._id })), { session, ordered: true });
      await AllocationCounter.updateOne({ _id: counter._id }, { rotationIndex: next }, { session });
    });
    return { status: "allocated" as const };
  } catch (e) {
    const reason = e instanceof Pending ? e.message : "Allocation failed, awaiting retry";
    if (!(e instanceof Pending)) console.error(e);
    await Enquiry.updateOne({ _id: enquiryId, allocationStatus: "pending" }, { allocationFailureReason: reason });
    return { status: "pending" as const, reason };
  } finally {
    await session.endSession();
  }
}
