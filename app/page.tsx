export default function HomePage() {
  return (
    <main className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Dashboard</h1>
            <p className="text-sm text-slate-500">Welcome to your app.</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-1">Get started</h2>
          <p className="text-sm text-slate-500 mb-4">
            Run <code className="font-mono text-xs bg-slate-100 border border-slate-200 rounded px-2 py-1">npm run plop</code> to scaffold a new feature, form, table, or page.
          </p>
          <ul className="space-y-2 text-sm text-slate-700">
            <li><span className="font-medium">Resource</span> — Zod schema + wretch service + TanStack Query hooks</li>
            <li><span className="font-medium">Form</span> — RHF + Zod form component</li>
            <li><span className="font-medium">Table</span> — TanStack Query list table component</li>
            <li><span className="font-medium">Page</span>  — Thin Next.js page shell</li>
            <li><span className="font-medium">Feature</span> — All of the above in one shot</li>
            —
            <li><span className="font-medium">Auth</span> — Amplify auth flow (login, signup, session)</li>
          </ul>
        </div>
      </div>
    </main>
  );
}
