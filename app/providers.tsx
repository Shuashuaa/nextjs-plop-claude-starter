"use client";

import { ConfigProvider, App } from "antd";
import { TanstackQueryProvider } from "@/lib/tanstack-query/provider";
import { antdTheme } from "@/lib/antd/theme";
import type { ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ConfigProvider theme={antdTheme}>
      {/* `display: contents` keeps App layout-transparent (no extra box in the
          body flex layout) while still rendering a real element so AntD's cssVar
          class attaches. component={false} renders a Fragment that drops the
          cssVar class, breaking SSR/CSR style hydration (antd #48802). */}
      <App className="contents">
        <TanstackQueryProvider>{children}</TanstackQueryProvider>
      </App>
    </ConfigProvider>
  );
}
