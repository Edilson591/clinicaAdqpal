import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WhatsAppOperationalWarning } from "../../components/WhatsApp/WhatsAppOperationalWarning";
import { useWhatsAppOperationalStatus } from "../../hooks/useWhatsAppIntegration";

vi.mock("../../hooks/useWhatsAppIntegration", () => ({
  useWhatsAppOperationalStatus: vi.fn(),
}));

describe("WhatsAppOperationalWarning", () => {
  beforeEach(() => vi.resetAllMocks());

  it("warns about a disconnected channel without blocking the form", () => {
    vi.mocked(useWhatsAppOperationalStatus).mockReturnValue({
      data: { status: "DISCONNECTED", checkedAt: "2026-12-21T10:00:00Z" },
      isError: false,
    } as ReturnType<typeof useWhatsAppOperationalStatus>);
    render(<WhatsAppOperationalWarning />);
    expect(screen.getByText(/agendamento pode ser salvo normalmente/i)).toBeInTheDocument();
  });

  it("uses the unknown-state warning when the check fails", () => {
    vi.mocked(useWhatsAppOperationalStatus).mockReturnValue({ data: undefined, isError: true } as ReturnType<typeof useWhatsAppOperationalStatus>);
    render(<WhatsAppOperationalWarning />);
    expect(screen.getByText(/não foi possível verificar a conexão/i)).toBeInTheDocument();
  });

  it("renders no warning while connected", () => {
    vi.mocked(useWhatsAppOperationalStatus).mockReturnValue({ data: { status: "CONNECTED" }, isError: false } as ReturnType<typeof useWhatsAppOperationalStatus>);
    const { container } = render(<WhatsAppOperationalWarning />);
    expect(container).toBeEmptyDOMElement();
  });
});
