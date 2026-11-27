export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
        ToolMate Starter Ready
      </h1>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        STACK 2026 Hackathon PWA Skeleton
      </p>
      <a
        href="/api/technicians"
        className="rounded-lg bg-[#0E7C74] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
      >
        Health Check: /api/technicians
      </a>
    </main>
  );
}
