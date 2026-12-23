import "./globals.css";
import Link from "next/link";
export const metadata = { title: "Prowider" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body className="font-[Inter,ui-sans-serif,system-ui]">
    <header className="border-b border-slate-200 bg-white"><nav className="mx-auto flex max-w-6xl items-center gap-6 px-5 py-4 text-sm font-medium text-slate-500">
      <Link href="/request-service" className="mr-auto text-lg font-bold tracking-tight text-[#111827]">Prowider</Link>
      <Link href="/request-service" className="hover:text-[#635BFF]">Request service</Link><Link href="/dashboard" className="hover:text-[#635BFF]">Dashboard</Link><Link href="/test-tools" className="hover:text-[#635BFF]">Test tools</Link>
    </nav></header>
    <main className="mx-auto max-w-6xl px-5 py-10">{children}</main>
  </body></html>);
}
