import { subscribe } from "@/services/payment";
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (typeof body?.provider !== "string") return Response.json({ error: "provider is required" }, { status: 400 });
  const data = await subscribe(body.provider);
  return data ? Response.json(data, { status: 201 }) : Response.json({ error: "Provider not found" }, { status: 404 });
}
