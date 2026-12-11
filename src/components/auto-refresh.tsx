"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Quem só acompanha vê o placar atualizar sozinho. */
export function AutoRefresh({ seconds = 5 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return null;
}
