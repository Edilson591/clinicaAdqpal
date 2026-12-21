import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useWhatsAppIntegrationStatus } from "../../hooks/useWhatsAppIntegration";
import { whatsappIntegrationService } from "../../services/WhatsAppIntegration";

vi.mock("../../services/WhatsAppIntegration", () => ({
  whatsappIntegrationService: {
    getStatus: vi.fn(),
    connect: vi.fn(),
    disconnect: vi.fn(),
    getOperationalStatus: vi.fn(),
  },
}));

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("useWhatsAppIntegrationStatus", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => vi.useRealTimers());

  it("polls every five seconds while disconnected", async () => {
    vi.mocked(whatsappIntegrationService.getStatus).mockResolvedValue({ status: "DISCONNECTED" });
    renderHook(() => useWhatsAppIntegrationStatus(), { wrapper });
    await waitFor(() => expect(whatsappIntegrationService.getStatus).toHaveBeenCalledTimes(1));

    await act(() => vi.advanceTimersByTimeAsync(5_000));
    await waitFor(() => expect(whatsappIntegrationService.getStatus).toHaveBeenCalledTimes(2));
  });

  it("stops polling after a connected response", async () => {
    vi.mocked(whatsappIntegrationService.getStatus).mockResolvedValue({ status: "CONNECTED" });
    renderHook(() => useWhatsAppIntegrationStatus(), { wrapper });
    await waitFor(() => expect(whatsappIntegrationService.getStatus).toHaveBeenCalledTimes(1));

    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(whatsappIntegrationService.getStatus).toHaveBeenCalledTimes(1);
  });
});
