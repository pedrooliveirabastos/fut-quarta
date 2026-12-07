export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <main className="flex min-h-dvh w-full flex-col pb-safe">{children}</main>;
}
