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
    fireEvent.change(screen.getByLabelText("Diagnósticos e CID 10"), { target: { value: "Dor lombar - M54.5\nOutro diagnóstico - F32" } });
    expect(screen.getByLabelText("Nome do paciente")).toHaveValue("Maria Silva");
    expect(screen.getByText("Maria Silva")).toBeInTheDocument();
    expect(screen.getByLabelText("Diagnósticos e CID 10")).toHaveAttribute("rows", "4");
    expect(screen.getByText(/1\)/).textContent).toContain("4)");
    expect(screen.getByText(/Outro diagnóstico - F32/, { selector: ".atestado-print-value" })).toBeInTheDocument();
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
