"use client";

import { TanstackQueryProvider } from "@/lib/tanstack-query/provider";
import type { ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  return <TanstackQueryProvider>{children}</TanstackQueryProvider>;
}
