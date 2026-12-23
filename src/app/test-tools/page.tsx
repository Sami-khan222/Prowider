"use client";
import { useEffect, useState } from "react";
export default function Page() {
  const [s, setS] = useState<any>(), [out, setOut] = useState<any>(), [busy, setBusy] = useState(false);
  const [service, setService] = useState("Service 1"), [provider, setProvider] = useState("Provider 1");
  const load = async () => { const r = await fetch("/api/test-tools"); setS(r.ok ? await r.json() : r.status === 401 ? null : { error: true }); };
  useEffect(() => { load(); }, []);
  async function post(body: object) {
    setBusy(true);
    try { const r = await fetch("/api/test-tools", { method: "POST", body: JSON.stringify({ service, provider, ...body }) }); setOut(await r.json()); await load(); }
    catch { setOut({ error: "Request failed. Check the server logs." }); }
    setBusy(false);
  }
  if (s === undefined) return <p>Loading…</p>;
  if (s === null) return (<form className="card mx-auto max-w-sm space-y-4 p-6" onSubmit={(e) => { e.preventDefault(); post({ action: "login", ...Object.fromEntries(new FormData(e.currentTarget)) }); }}>
    <h1 className="text-xl font-semibold">Admin sign in</h1><input className="field" name="email" type="email" placeholder="Email" required /><input className="field" name="password" type="password" placeholder="Password" required />
    <button className="btn w-full" disabled={busy}>Sign in</button>{out?.error && <p className="text-sm text-red-600">{out.error}</p>}</form>);
  if (s.error) return <p>Database unavailable. Check your environment settings.</p>;
  const b = (label: string, body: object) => <button key={label} className="btn" disabled={busy} onClick={() => post(body)}>{label}</button>;
  const card = (title: string, children: React.ReactNode) => <section className="card space-y-3 p-5"><h2 className="font-semibold">{title}</h2>{children}</section>;
  return (<div className="space-y-5"><h1 className="text-3xl font-semibold tracking-tight">Test tools</h1>
    <div className="grid gap-4 md:grid-cols-2">
      {card("Leads", <><select aria-label="Service" className="field" value={service} onChange={(e) => setService(e.target.value)}>{[1, 2, 3].map((i) => <option key={i}>Service {i}</option>)}</select>
        <div className="flex flex-wrap gap-2">{[1, 10, 20].map((n) => b(`Generate ${n}`, { action: "leads", count: n }))}{b("Test duplicate", { action: "duplicateLead" })}{b("Retry allocations", { action: "retryAllocations" })}{b("Retry notifications", { action: "retryNotifications" })}</div></>)}
      {card("Payments", <><select aria-label="Provider" className="field" value={provider} onChange={(e) => setProvider(e.target.value)}>{s.quotas.map((q: any) => <option key={q.name}>{q.name}</option>)}</select>
        <div className="flex flex-wrap gap-2">{b("Successful payment", { action: "success" })}{b("Failed payment", { action: "failed" })}{b("Duplicate webhook", { action: "duplicate" })}{b("Invalid signature", { action: "invalid" })}{b("Toggle provider active", { action: "toggle" })}</div></>)}
    </div>
    {card(busy ? "Running…" : "Last result", <pre aria-live="polite" className="max-h-72 overflow-auto whitespace-pre-wrap text-xs">{out ? JSON.stringify(out, null, 2) : "Run a test to see the result."}</pre>)}
    <div className="grid gap-4 md:grid-cols-2">
      {card("Provider quotas", <ul className="text-sm">{s.quotas.map((q: any) => <li key={q.name}>{q.name}: {q.used}/{q.quota}{q.active ? "" : " (inactive)"}</li>)}</ul>)}
      {([["Pending allocations", s.pending], ["Unsent notifications", s.notifications], ["Payment events", s.events]] as const).map(([t, l]) => <div key={t}>{card(t, l.length ? <ul className="space-y-1 break-words text-sm">{l.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul> : <p className="text-sm text-slate-500">None</p>)}</div>)}
    </div></div>);
}
