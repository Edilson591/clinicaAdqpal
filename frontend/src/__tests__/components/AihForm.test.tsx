import { createRef, useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AihForm } from "../../pages/documentos/AihForm";
import { emptyAihData, type AihData } from "../../hooks/useAihLaudoPage";

function FormUnderTest() {
  const [data, setData] = useState(emptyAihData);
  const update = (key: keyof AihData, value: AihData[keyof AihData]) => {
    setData((previous) => ({ ...previous, [key]: value }));
  };

  return (
    <AihForm
      data={data}
      formRef={createRef<HTMLDivElement>()}
      update={update}
      cidOptions={[]}
      onCidSelect={() => {}}
    />
  );
}

describe("AihForm", () => {
  it("mantém a edição dos campos e das opções da AIH", () => {
    render(<FormUnderTest />);

    const patient = screen.getByLabelText("5 - NOME DO PACIENTE");
    fireEvent.change(patient, { target: { value: "Maria Silva" } });
    expect(patient).toHaveValue("Maria Silva");

    const symptoms = screen.getByLabelText("17 - PRINCIPAIS SINAIS E SINTOMAS CLÍNICOS");
    fireEvent.change(symptoms, { target: { value: "Descrição clínica" } });
    expect(symptoms).toHaveValue("Descrição clínica");

    const accident = screen.getByLabelText("33 - ACIDENTE DE TRÂNSITO");
    fireEvent.click(accident);
    expect(accident).toBeChecked();
    fireEvent.click(accident);
    expect(accident).not.toBeChecked();

    const day = screen.getByLabelText("8 - DATA DE NASCIMENTO dia");
    fireEvent.change(day, { target: { value: "12" } });
    expect(day).toHaveValue("12");
  });
});
