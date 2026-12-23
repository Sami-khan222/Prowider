import { after } from "next/server";
import { send } from "@/services/notify";
import { z } from "zod";
import { db } from "@/lib/db";
import { Enquiry, Service } from "@/models";
import { allocate } from "@/services/leadDistribution";

const text = (min: number, max: number) => z.string().transform((v) => v.replace(/[<>]/g, "").trim()).pipe(z.string().min(min).max(max));
const schema = z.object({
  customerName: text(2, 80), city: text(2, 60), description: text(10, 1000),
  service: z.enum(["Service 1", "Service 2", "Service 3"]),
  mobileNumber: z.string().transform((v) => v.replace(/\D/g, "").replace(/^(91(?=\d{10}$)|0(?=\d{10}$))/, "")).pipe(z.string().regex(/^\d{10,15}$/)),
});
export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: `Check these fields: ${parsed.error.issues.map((i) => i.path[0]).join(", ")}` }, { status: 400 });
  try {
    await db();
    await Enquiry.init();
    const service = await Service.findOne({ name: parsed.data.service });
    if (!service) return Response.json({ error: "Services are not set up yet" }, { status: 503 });
    const e = await Enquiry.create({ ...parsed.data, service: service._id });
    const result = await allocate(String(e._id));
    after(() => send({ enquiry: e._id }));
    return Response.json(result, { status: 201 });
  } catch (e: any) {
    if (e.code === 11000) return Response.json({ error: "You’ve already sent a request for this service with this number." }, { status: 409 });
    console.error(e);
    return Response.json({ error: "We couldn’t save your request. Try again." }, { status: 500 });
  }
}
