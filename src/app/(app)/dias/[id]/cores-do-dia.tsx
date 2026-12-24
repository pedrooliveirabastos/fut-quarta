"use client";

import { createContext, useContext, type ReactNode } from "react";
import { type CoresDosTimes } from "@/lib/jornada/cores";

const CoresContext = createContext<CoresDosTimes>({});

/** Entrega às telas do dia as cores escolhidas para os times (o ponto do <Colete> usa CSS). */
export function CoresDoDia({ cores, children }: { cores: CoresDosTimes; children: ReactNode }) {
  return <CoresContext value={cores}>{children}</CoresContext>;
}

export const useCoresDoDia = () => useContext(CoresContext);
