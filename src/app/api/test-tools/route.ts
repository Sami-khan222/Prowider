import { createHash, createHmac, randomInt, randomUUID, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { db, month } from "@/lib/db";
import { Enquiry, Notification, PaymentEvent, Provider } from "@/models";
import { allocate } from "@/services/leadDistribution";
import { send } from "@/services/notify";
import { sign, subscribe } from "@/services/payment";
import { POST as enquiry } from "../enquiries/route";
import { POST as webhook } from "../webhook/payment-success/route";

const mac = (v: string) => createHmac("sha256", process.env.SESSION_SECRET!).update(v).digest("hex");
const same = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
async function admin() {
  const [exp, m] = ((await cookies()).get("admin")?.value ?? "").split(".");
  return !!process.env.SESSION_SECRET && !!m && +exp > Date.now() && same(m, mac(exp));
}
const quotas = async () => (await Provider.find().sort({ name: 1 })).map((p) => ({ name: p.name as string, active: p.isActive as boolean, used: p.quotaMonth === month() ? (p.monthlyLeadCount as number) : 0, quota: p.monthlyQuota as number }));
const state = async () => ({
  quotas: await quotas(),
  pending: (await Enquiry.find({ allocationStatus: "pending" }).limit(30)).map((e) => `${e.customerName} (${e.mobileNumber}): ${e.allocationFailureReason}`),
  notifications: (await Notification.find({ status: { $ne: "sent" } }).sort({ updatedAt: -1 }).limit(10).populate("provider")).map((n) => `${n.provider.name}: ${n.status}, ${n.attempts} attempts. ${n.lastError ?? ""}`),
  events: (await PaymentEvent.find().sort({ createdAt: -1 }).limit(10)).map((e) => `${e.eventType ?? "unsigned"}: ${e.processingStatus}`),
});
export async function GET() {
  if (!(await admin())) return Response.json({ error: "Sign in required" }, { status: 401 });
  await db();
  return Response.json(await state());
}
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  if (b.action === "login") {
    const { ADMIN_EMAIL, ADMIN_PASSWORD, SESSION_SECRET } = process.env;
    if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !SESSION_SECRET || !same(String(b.email), ADMIN_EMAIL) || !same(String(b.password), ADMIN_PASSWORD))
      return Response.json({ error: "Wrong email or password" }, { status: 401 });
    const exp = String(Date.now() + 8 * 36e5);
    (await cookies()).set("admin", `${exp}.${mac(exp)}`, { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", maxAge: 28800, path: "/" });
    return Response.json({ ok: true });
  }
  if (!(await admin())) return Response.json({ error: "Sign in required" }, { status: 401 });
  await db();
  const start = Date.now(), before = await quotas();
  const lead = (mobileNumber: string) => enquiry(new Request("http://x", { method: "POST", body: JSON.stringify({ customerName: "Test customer", mobileNumber, city: "Delhi", description: "Test requirement from panel", service: b.service }) }));
  const mobile = () => `9${randomInt(1e8, 1e9)}`;
  const hook = async (body: string, signature = sign(body)) => { const r = await webhook(new Request("http://x", { method: "POST", body, headers: { "x-signature": signature } })); return `${r.status} ${(await r.json()).result}`; };
  let details: unknown;
  if (b.action === "leads" || b.action === "duplicateLead") {
    const one = mobile();
    const res = await Promise.all(Array.from({ length: b.action === "leads" ? Math.min(20, Number(b.count) || 1) : 2 }, async () => { const r = await lead(b.action === "leads" ? mobile() : one); return { code: r.status, ...(await r.json()) }; }));
    details = { total: res.length, successful: res.filter((r) => r.code === 201).length, failed: res.filter((r) => r.code >= 400 && r.code !== 409).length, duplicates: res.filter((r) => r.code === 409).length, pending: res.filter((r) => r.status === "pending").length, errors: [...new Set(res.map((r) => r.error ?? r.reason).filter(Boolean))] };
  } else if (["success", "failed", "duplicate", "invalid"].includes(b.action)) {
    const p = await subscribe(b.provider);
    const body = JSON.stringify({ eventId: randomUUID(), type: b.action === "failed" ? "payment.failed" : "payment.success", ...p });
    details = b.action === "invalid" ? [await hook(body, "bad")] : b.action === "duplicate" ? await Promise.all([hook(body), hook(body)]) : [await hook(body)];
  } else if (b.action === "retryAllocations") {
    const res: string[] = [];
    for (const e of await Enquiry.find({ allocationStatus: "pending" }).sort({ createdAt: 1 }).limit(30)) {
      const r = await allocate(String(e._id));
      if (r.status === "allocated") await send({ enquiry: e._id });
      res.push(r.status === "allocated" ? "allocated" : r.reason);
    }
    details = res;
  } else if (b.action === "retryNotifications") details = await send({});
  else if (b.action === "toggle") await Provider.updateOne({ name: b.provider }, [{ $set: { isActive: { $not: "$isActive" } } }]);
  else return Response.json({ error: "Unknown action" }, { status: 400 });
  const changes = (await quotas()).flatMap((q, i) => q.used !== before[i].used ? [`${q.name}: ${before[i].used} to ${q.used}`] : []);
  return Response.json({ action: b.action, ms: Date.now() - start, details, quotaChanges: changes });
}
