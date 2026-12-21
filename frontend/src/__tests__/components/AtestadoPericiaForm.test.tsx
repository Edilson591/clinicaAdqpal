import { createRef, useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { navItems } from "../../components/Dashboard/Sidebar";
import { AtestadoPericiaForm } from "../../pages/documentos/AtestadoPericiaForm";
import { emptyAtestado } from "../../pages/documentos/atestadoPericiaData";

function FormUnderTest() {
  const [data, setData] = useState(emptyAtestado);
  return <AtestadoPericiaForm data={data} setData={setData} formRef={createRef<HTMLDivElement>()} />;
}

describe("Atestado pra fins de perícia federal", () => {
  it("aparece no menu Documentos", () => {
    const documents = navItems.find((item) => item.label === "Documentos");
    expect(documents?.children).toEqual(expect.arrayContaining([expect.objectContaining({ label: "Atestado pra fins de perícia federal", path: "/documentos/atestado-pericia" })]));
  });

  it("permite preencher identificação e diagnósticos e reproduz os valores para impressão", () => {
    render(<FormUnderTest />);
    fireEvent.change(screen.getByLabelText("Nome do paciente"), { target: { value: "Maria Silva" } });
    const diagnoses = ["Dor lombar - M54.5", "Outro diagnóstico - F32", "Diabetes - E11", "Hipertensão - I10", "Asma - J45", "Enxaqueca - G43", "Anemia - D64"];
    diagnoses.forEach((diagnosis, index) => {
      fireEvent.change(screen.getByLabelText(`Diagnóstico e CID 10 ${index + 1}`), { target: { value: diagnosis } });
    });
    expect(screen.getByLabelText("Nome do paciente")).toHaveValue("Maria Silva");
    expect(screen.getByText("Maria Silva")).toBeInTheDocument();
    diagnoses.forEach((diagnosis, index) => {
      expect(screen.getByLabelText(`Diagnóstico e CID 10 ${index + 1}`)).toHaveValue(diagnosis);
      expect(screen.getByText(diagnosis, { selector: ".atestado-print-value" })).toBeInTheDocument();
    });
    fireEvent.change(screen.getByLabelText("Diagnóstico e CID 10 2"), { target: { value: "Diagnóstico atualizado - F33" } });
    expect(screen.getByLabelText("Diagnóstico e CID 10 1")).toHaveValue(diagnoses[0]);
    expect(screen.getByLabelText("Diagnóstico e CID 10 2")).toHaveValue("Diagnóstico atualizado - F33");
    expect(screen.queryByText(diagnoses[1], { selector: ".atestado-print-value" })).not.toBeInTheDocument();
    expect(screen.getByText("Diagnóstico atualizado - F33", { selector: ".atestado-print-value" })).toBeInTheDocument();
  });

  it("habilita campos condicionais e não imprime resposta incompatível", () => {
    render(<FormUnderTest />);
    const exams = screen.getByLabelText("Descrição e resultado dos exames");
    expect(exams).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Sim. Quais (descrição breve e resultado)?"));
    fireEvent.change(exams, { target: { value: "Resultado do exame" } });
    expect(screen.getByText("Resultado do exame", { selector: ".atestado-print-value" })).toBeInTheDocument();
    fireEvent.click(screen.getAllByLabelText("Não")[0]);
    expect(exams).toBeDisabled();
    expect(screen.queryByText("Resultado do exame", { selector: ".atestado-print-value" })).not.toBeInTheDocument();

    const rest = screen.getByLabelText("Tempo de repouso estimado");
    expect(rest).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Sim. Por quê?"));
    fireEvent.click(screen.getByLabelText(/Não\. Qual o tempo de repouso/));
    expect(rest).toBeEnabled();
    fireEvent.click(screen.getAllByLabelText("Não")[1]);
    expect(rest).toBeDisabled();
    expect(screen.getByLabelText("Sim.")).not.toBeChecked();
  });
});
