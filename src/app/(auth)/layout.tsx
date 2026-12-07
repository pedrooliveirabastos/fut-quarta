export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-10 pt-safe pb-safe">
      <div className="mb-8 flex flex-col items-center gap-2 text-center">
        <span aria-hidden className="text-5xl">⚽</span>
        <h1 className="text-2xl font-bold tracking-tight">Fut de Quarta</h1>
      </div>
      {children}
    </main>
  );
}
