import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, it } from "vitest";

import { libraryKeys } from "@/hooks/queries/keys";

import { useIsMusicLibrary } from "./useIsMusicLibrary";

// Pages such as Catalog ask this on every render, including in tests and
// screens that have no signed-in profile, so it must only read the cache.
it("reads the cached library list without a signed-in profile and follows it", () => {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useIsMusicLibrary(7), { wrapper });
  expect(result.current).toBe(false);

  act(() => {
    client.setQueryData(
      [...libraryKeys.user(undefined), "origin", 1, false],
      [{ id: 7, type: "music" }],
    );
  });
  expect(result.current).toBe(true);
});
