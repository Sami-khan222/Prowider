"use client";
import { useEffect, useState } from "react";
const empty = { search: "", service: "", provider: "" };
export default function Page() {
  const [f, setF] = useState(empty), [page, setPage] = useState(1), [d, setD] = useState<any>(), [error, setError] = useState("");
  useEffect(() => {
    let live = true, t: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const r = await fetch(`/api/dashboard?${new URLSearchParams({ ...f, page: String(page) })}`), j = await r.json();
        if (!r.ok) throw new Error(j.error);
        if (live) { setD(j); setError(""); }
      } catch (e: any) { if (live) setError(e.message); }
      if (live) t = setTimeout(load, 4000);
    }
    load();
    return () => { live = false; clearTimeout(t); };
  }, [f, page]);
  const set = (k: string, v: string) => { setF({ ...f, [k]: v }); setPage(1); };
  if (!d) return error ? <p className="card p-6 text-red-700">{error}. Retrying…</p> : <div className="grid animate-pulse gap-4 sm:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="h-36 rounded-xl bg-slate-200" />)}</div>;
  return (<div className="space-y-8">
    <div><h1 className="text-3xl font-semibold tracking-tight">Lead dashboard</h1>
      <p className="mt-1 text-slate-500">{d.enquiries} enquiries, {d.providers.reduce((a: number, p: any) => a + p.used, 0)} assignments this month. {error ? <span className="text-red-600">Updates paused: {error}</span> : "Updates every 4 seconds."}</p></div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{d.providers.map((p: any) => (
      <div key={p.name} className="space-y-2"><button aria-pressed={f.provider === p.name} onClick={() => set("provider", f.provider === p.name ? "" : p.name)} className={`card w-full p-4 text-left hover:border-[#635BFF] ${f.provider === p.name ? "ring-2 ring-[#635BFF]" : ""}`}>
        <div className="flex justify-between font-semibold">{p.name}<span className={`text-xs ${p.active ? "text-green-600" : "text-red-600"}`}>{p.active ? "Active" : "Inactive"}</span></div>
        <div className="text-xs text-slate-500">{p.services.join(", ")}</div>
        <div className="my-3 flex gap-1" role="img" aria-label={`${p.used} of ${p.quota} used`}>{Array.from({ length: p.quota }, (_, i) => <i key={i} className={`h-6 flex-1 rounded-sm ${i < p.used ? (p.used >= p.quota ? "bg-amber-500" : "bg-[#635BFF]") : "bg-slate-100"}`} />)}</div>
        <div className="text-sm"><b>{p.used}</b> received, <b>{p.quota - p.used}</b> remaining</div>
      </button>
      <details className="card p-3 text-sm"><summary className="cursor-pointer font-medium">Received leads ({p.total}, latest 10)</summary><ul className="mt-2 space-y-2 break-words text-slate-600">{p.recent.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></details></div>))}</div>
    {d.pending.length > 0 && <section className="rounded-xl border border-amber-200 bg-amber-50 p-5"><h2 className="font-semibold">Waiting for allocation (latest {d.pending.length})</h2>
      <ul className="mt-2 space-y-1 text-sm">{d.pending.map((p: any) => <li key={p.id}><b>{p.name}</b>, {p.service}: {p.reason}</li>)}</ul></section>}
    <section className="card overflow-hidden">
      <div className="grid gap-3 border-b border-slate-200 p-4 sm:grid-cols-[1fr_auto_auto_auto]">
        <input className="field" aria-label="Search" placeholder="Search name or mobile" value={f.search} onChange={(e) => set("search", e.target.value)} />
        {(["service", "provider"] as const).map((k) => <select key={k} aria-label={k} className="field" value={f[k]} onChange={(e) => set(k, e.target.value)}><option value="">All {k}s</option>{(k === "service" ? ["Service 1", "Service 2", "Service 3"] : d.providers.map((p: any) => p.name)).map((o: string) => <option key={o}>{o}</option>)}</select>)}
        <button className="px-3 text-sm font-medium text-[#635BFF]" onClick={() => { setF(empty); setPage(1); }}>Clear filters</button>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left text-sm">
        <thead className="bg-slate-50 text-slate-500"><tr>{["Provider", "Customer", "City", "Service", "Requirement", "Received"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100">{d.leads.map((l: any) => <tr key={l.id} className="align-top hover:bg-slate-50">
          <td className="px-4 py-3 font-medium">{l.provider}</td><td className="px-4 py-3">{l.name}<div className="text-slate-500">{l.mobile}</div></td><td className="px-4 py-3">{l.city}</td>
          <td className="px-4 py-3"><span className="whitespace-nowrap rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">{l.service}</span></td>
          <td className="max-w-xs break-words px-4 py-3 text-slate-600">{l.description}</td><td className="px-4 py-3 text-slate-500">{new Date(l.date).toLocaleString()}</td></tr>)}</tbody>
      </table></div>
      {!d.leads.length && <p className="p-10 text-center text-slate-500">No leads here yet. Send a request or clear the filters.</p>}
      <div className="flex items-center justify-between border-t border-slate-200 p-4 text-sm"><span>Page {page} of {d.pages} ({d.total} leads)</span>
        <span className="flex gap-2"><button className="btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><button className="btn" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>Next</button></span></div>
    </section>
  </div>);
}
