// A identidade pede o estado escrito, sem selo colorido.
export function StatusBadge({ status }: { status: "open" | "closed" }) {
  return status === "open" ? (
    <span className="tipo-apoio shrink-0 font-semibold">Aberta</span>
  ) : (
    <span className="tipo-apoio shrink-0 text-texto-apoio">Encerrada</span>
  );
}
