import { Dashboard } from '@/components/dashboard';

// This page is rendered on the server. The data is loaded by Dashboard in the browser.
export default function Home() {
  return (
    <main className="mx-auto max-w-7xl p-6">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">FactoryPulse – Produktionsüberwachung</h1>
        <p className="text-slate-600">Fünf simulierte Maschinen</p>
      </header>
      <Dashboard />
    </main>
  );
}
