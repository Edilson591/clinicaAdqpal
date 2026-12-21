import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WhatsAppEvolutionCard } from "../../components/WhatsApp/WhatsAppEvolutionCard";
import {
  useConnectWhatsApp,
  useDisconnectWhatsApp,
  useWhatsAppIntegrationStatus,
} from "../../hooks/useWhatsAppIntegration";

vi.mock("../../hooks/useWhatsAppIntegration", () => ({
  useWhatsAppIntegrationStatus: vi.fn(),
  useConnectWhatsApp: vi.fn(),
  useDisconnectWhatsApp: vi.fn(),
}));

const connectMutate = vi.fn();
const disconnectMutate = vi.fn();
const refetch = vi.fn();

function mockHooks(status: "CONNECTED" | "DISCONNECTED" | "CONNECTING", qrCode?: string) {
  vi.mocked(useWhatsAppIntegrationStatus).mockReturnValue({
    data: {
      status,
      qrCode,
      instanceName: "teste",
      account: status === "CONNECTED" ? { name: "Clínica ADQPAL", maskedNumber: "+55 ** ****-1234" } : null,
      checkedAt: "2026-12-21T10:00:00Z",
    },
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch,
  } as unknown as ReturnType<typeof useWhatsAppIntegrationStatus>);
  vi.mocked(useConnectWhatsApp).mockReturnValue({ mutate: connectMutate, reset: vi.fn(), isPending: false, error: null } as unknown as ReturnType<typeof useConnectWhatsApp>);
  vi.mocked(useDisconnectWhatsApp).mockReturnValue({ mutate: disconnectMutate, isPending: false, error: null } as unknown as ReturnType<typeof useDisconnectWhatsApp>);
}

describe("WhatsAppEvolutionCard", () => {
  beforeEach(() => vi.resetAllMocks());

  it("shows safe server details and connected actions without a QR", () => {
    mockHooks("CONNECTED");
    render(<WhatsAppEvolutionCard />);
    expect(screen.getByText("Conectado")).toBeInTheDocument();
    expect(screen.getByText("teste")).toBeInTheDocument();
    expect(screen.getByText("Clínica ADQPAL")).toBeInTheDocument();
    expect(screen.queryByAltText(/QR Code/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /desconectar/i })).toBeInTheDocument();
  });

  it("renders a transient QR and requests a refresh through connect", () => {
    mockHooks("CONNECTING", "aGVsbG8=");
    render(<WhatsAppEvolutionCard />);
    expect(screen.getByAltText("QR Code para conectar o WhatsApp")).toHaveAttribute("src", "data:image/png;base64,aGVsbG8=");
    fireEvent.click(screen.getByRole("button", { name: /atualizar qr code/i }));
    expect(connectMutate).toHaveBeenCalledOnce();
  });

  it("requires confirmation before disconnecting", () => {
    mockHooks("CONNECTED");
    vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<WhatsAppEvolutionCard />);
    fireEvent.click(screen.getByRole("button", { name: /desconectar/i }));
    expect(disconnectMutate).not.toHaveBeenCalled();
  });
});
