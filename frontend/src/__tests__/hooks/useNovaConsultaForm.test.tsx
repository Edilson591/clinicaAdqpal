import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useNovaConsultaForm } from "../../hooks/useNovaConsultaForm";

const navigate = vi.fn();
const createAppointment = vi.fn();
const sendWhatsApp = vi.fn();
const reset = vi.fn();

vi.mock("react-router-dom", () => ({ useNavigate: () => navigate }));
vi.mock("../../hooks/useAppointments", () => ({
  useAppointmentsByDateAndTime: () => ({ data: [] }),
  useCreateAppointment: () => ({ mutate: createAppointment, isPending: false }),
  useSendWhatsApp: () => ({ mutateAsync: sendWhatsApp }),
}));
vi.mock("../../hooks/usePatients", () => ({
  usePatient: () => ({ data: { phone: "(11) 99999-9999" } }),
}));
vi.mock("../../hooks/useZodForm", () => ({
  useZodForm: () => ({
    watch: (field: string) => field === "data" ? new Date("2026-12-22T12:00:00") : field === "hora" ? new Date("2026-12-22T08:00:00") : "patient-1",
    handleSubmit: (handler: (data: Record<string, unknown>) => void) => () => handler({
      doctorId: "doctor-1",
      patientId: "patient-1",
      data: new Date("2026-12-22T12:00:00"),
      hora: new Date("2026-12-22T08:00:00"),
      type: "IN_PERSON",
      specialtyId: "specialty-1",
      roomId: "1",
      meetingLink: "",
      address: "",
      notes: "Retorno",
    }),
    setError: vi.fn(),
    reset,
  }),
}));

describe("useNovaConsultaForm", () => {
  beforeEach(() => vi.resetAllMocks());

  it("keeps the created appointment successful when WhatsApp sending fails", async () => {
    sendWhatsApp.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useNovaConsultaForm());

    act(() => result.current.onSubmit());
    const callbacks = createAppointment.mock.calls[0][1];
    await act(async () => callbacks.onSuccess({ id: "appointment-1" }));

    expect(sendWhatsApp).toHaveBeenCalledWith(expect.objectContaining({ id: "appointment-1" }));
    expect(reset).toHaveBeenCalled();
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/agenda", {
      state: { whatsappNotificationError: "A consulta foi agendada, mas a notificação por WhatsApp não foi enviada." },
    }));
  });
});
