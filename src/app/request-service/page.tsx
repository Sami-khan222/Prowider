"use client";
import { useState, FormEvent } from "react";
export default function Page() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget; setBusy(true); setMsg(undefined);
    try {
      const r = await fetch("/api/enquiries", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      const d = await r.json();
      setMsg({ ok: r.ok, text: !r.ok ? d.error : d.status === "allocated" ? "Request sent to three providers." : "Request saved. We’ll match you with providers as soon as they’re available." });
      if (r.ok) form.reset();
    } catch { setMsg({ ok: false, text: "No connection. Check your network and try again." }); }
    setBusy(false);
  }
  const input = (name: string, label: string, min: number, max: number, type = "text") => (
    <label className="block text-sm font-medium">{label}<input className="field mt-1.5" name={name} type={type} required minLength={min} maxLength={max} /></label>);
  return (<div className="grid overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-indigo-950/5 md:grid-cols-[2fr_3fr]">
    <section className="bg-[#1E1B4B] p-8 text-white md:p-10">
      <h1 className="text-4xl font-semibold leading-tight tracking-tight">One request. Three providers.</h1>
      <p className="mt-4 text-indigo-200">Tell us what you need once. We pass it to three providers who handle that service.</p>
      <svg viewBox="0 0 240 160" className="mt-10 w-full max-w-xs" aria-hidden="true" fill="none" stroke="#8B85FF" strokeWidth="2">
        <path d="M30 80C110 80 110 20 205 20M30 80H205M30 80c80 0 80 60 175 60" />
        <circle cx="30" cy="80" r="14" fill="#fff" />{[20, 80, 140].map((y) => <circle key={y} cx="212" cy={y} r="11" fill="#635BFF" />)}
      </svg>
    </section>
    <form onSubmit={submit} className="space-y-4 p-8 md:p-10">
      <div className="grid gap-4 sm:grid-cols-2">{input("customerName", "Your name", 2, 80)}{input("mobileNumber", "Mobile number", 10, 18, "tel")}{input("city", "City", 2, 60)}
        <label className="block text-sm font-medium">Service<select className="field mt-1.5" name="service" required defaultValue=""><option value="" disabled>Choose a service</option>{[1, 2, 3].map((i) => <option key={i}>Service {i}</option>)}</select></label></div>
      <label className="block text-sm font-medium">What do you need?<textarea className="field mt-1.5" name="description" rows={4} required minLength={10} maxLength={1000} placeholder="Describe the job, timing and anything providers should know" /></label>
      <button className="btn w-full" disabled={busy}>{busy ? "Sending request…" : "Send request"}</button>
      {msg && <p role="status" className={`rounded-lg p-3 text-sm ${msg.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}
    </form>
  </div>);
}
