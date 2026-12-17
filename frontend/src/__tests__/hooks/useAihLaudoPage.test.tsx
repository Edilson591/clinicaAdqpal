import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAihLaudoPage } from "../../hooks/useAihLaudoPage";

const { print } = vi.hoisted(() => ({ print: vi.fn() }));
vi.mock("react-to-print", () => ({ useReactToPrint: () => print }));

describe("useAihLaudoPage", () => {
  beforeEach(() => print.mockClear());

  it("valida os campos obrigatórios antes de imprimir", () => {
    const { result } = renderHook(() => useAihLaudoPage());

    act(() => result.current.handlePrint());
    expect(print).not.toHaveBeenCalled();
    expect(result.current.errors).toHaveLength(3);

    act(() => {
      result.current.update("f5Paciente", "Maria Silva");
      result.current.update("f30ProfissionalSolicitante", "Profissional");
      result.current.update("f24Procedimento", "Internação");
      result.current.update("f25CodigoProcedimento", "0301010001");
    });
    act(() => result.current.handlePrint());
    expect(print).toHaveBeenCalledOnce();
    expect(result.current.errors).toHaveLength(0);
  });
});
