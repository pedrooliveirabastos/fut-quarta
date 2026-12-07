export function StatusBadge({ status }: { status: "open" | "closed" }) {
  return status === "open" ? (
    <span className="shrink-0 rounded-full bg-brand/15 px-2.5 py-1 text-xs font-semibold text-brand">Aberta</span>
  ) : (
    <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
      Encerrada
    </span>
  );
}
