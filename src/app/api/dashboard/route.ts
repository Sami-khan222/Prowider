import { db, month } from "@/lib/db";
import { Enquiry, LeadAssignment, Provider, Service } from "@/models";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  try {
    await db();
    const q = new URL(req.url).searchParams;
    const page = Math.max(1, Number(q.get("page")) || 1), size = 10;
    const [providers, services] = await Promise.all([Provider.find().sort({ name: 1 }).lean<any[]>(), Service.find().lean<any[]>()]);
    const ef: any = {};
    const s = q.get("search")?.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (s) ef.$or = [{ customerName: new RegExp(s, "i") }, { mobileNumber: new RegExp(s) }];
    const service = services.find((x) => x.name === q.get("service"));
    if (service) ef.service = service._id;
    const f: any = {};
    const provider = providers.find((p) => p.name === q.get("provider"));
    if (provider) f.provider = provider._id;
    if (s || service) f.enquiry = { $in: await Enquiry.find(ef).distinct("_id") };
    const [leads, total, pending, enquiries] = await Promise.all([
      LeadAssignment.find(f).sort({ assignedAt: -1, _id: -1 }).skip((page - 1) * size).limit(size).populate({ path: "enquiry", populate: "service" }).populate("provider").lean<any[]>(),
      LeadAssignment.countDocuments(f),
      Enquiry.find({ allocationStatus: "pending" }).sort({ createdAt: -1 }).limit(20).populate("service").lean<any[]>(),
      Enquiry.countDocuments(),
    ]);
    const mine = await Promise.all(providers.map((p) => LeadAssignment.find({ provider: p._id }).sort({ assignedAt: -1 }).limit(10).populate({ path: "enquiry", populate: "service" }).lean<any[]>()));
    const totals = await Promise.all(providers.map((p) => LeadAssignment.countDocuments({ provider: p._id })));
    return Response.json({
      enquiries, total, pages: Math.max(1, Math.ceil(total / size)),
      providers: providers.map((p, i) => ({ total: totals[i], recent: mine[i].map((l) => `${l.enquiry.customerName}, ${l.enquiry.mobileNumber}, ${l.enquiry.city}, ${l.enquiry.service.name}, ${new Date(l.assignedAt).toISOString().slice(0, 10)}: ${l.enquiry.description}`), name: p.name, active: p.isActive, quota: p.monthlyQuota, used: p.quotaMonth === month() ? p.monthlyLeadCount : 0, services: services.filter((x) => p.services.some((i: any) => String(i) === String(x._id))).map((x) => x.name) })),
      leads: leads.map((l) => ({ id: String(l._id), provider: l.provider.name, name: l.enquiry.customerName, mobile: l.enquiry.mobileNumber, city: l.enquiry.city, service: l.enquiry.service.name, description: l.enquiry.description, date: l.assignedAt })),
      pending: pending.map((e) => ({ id: String(e._id), name: e.customerName, service: e.service.name, reason: e.allocationFailureReason ?? "Awaiting allocation" })),
    });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Database unavailable" }, { status: 500 });
  }
}
