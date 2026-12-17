import { useEffect, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import { Header } from "../../components/Dashboard/Header";
import { SearchableSelectGroup } from "../../components/ui/SearchableSelect";
import { usePatientSearch } from "../../hooks/usePatientSearch";
import { usePatient } from "../../hooks/usePatients";
import { useDoctors } from "../../hooks/useUsers";
import { ApacToolbar } from "./ApacToolbar";
import { AtestadoPericiaForm } from "./AtestadoPericiaForm";
import { emptyAtestado, type AtestadoData } from "./atestadoPericiaData";
import "./atestado-pericia.css";

export default function AtestadoPericiaPage() {
  const [data, setData] = useState<AtestadoData>(emptyAtestado);
  const [patientId, setPatientId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const formRef = useRef<HTMLDivElement>(null);
  const { options, setQuery, isLoading } = usePatientSearch();
  const { data: patient } = usePatient(patientId);
  const { data: doctors = [], isLoading: doctorsLoading } = useDoctors();
  const doctor = doctors.find((item) => item.id === doctorId);

  useEffect(() => {
    // Synchronize the selected patient after its details are fetched.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (patient && patient.id === patientId) setData((previous) => ({ ...previous, patient: patient.name ?? "" }));
  }, [patient, patientId]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (doctor) setData((previous) => ({ ...previous, doctor: doctor.username ?? "" }));
  }, [doctor]);

  const print = useReactToPrint({
    contentRef: formRef,
    documentTitle: `Atestado pra fins de perícia federal - ${data.patient || "ADQPAL"}`,
    pageStyle: `@page { size: A4 portrait; margin: 0; } body { margin: 0; background: white; }`,
  });

  function clear() {
    if (!window.confirm("Deseja limpar todos os campos do atestado?")) return;
    setData(emptyAtestado());
    setPatientId("");
    setDoctorId("");
  }

  return (
    <main className="flex-1 min-w-0 relative dark:bg-[#0F172A] overflow-y-auto">
      <div className="absolute inset-0 bg-[url('/bg-fundo.jpeg')] bg-no-repeat bg-cover bg-center opacity-10 z-[-1] dark:bg-none" />
      <div className="p-4 sm:p-6 lg:p-8 flex flex-col gap-6">
        <Header />
        <div className="flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F9]">Atestado pra fins de perícia federal</h1>
            <p className="text-sm text-[#94A3B8] dark:text-[#64748B] mt-1">Modelo de atestado médico para fins de perícia</p>
          </div>
          <ApacToolbar onPrint={() => print()} onClear={clear} />
        </div>
        <div className="bg-white dark:bg-[#1E293B] rounded-xl shadow-sm border border-[#E2E8F0] dark:border-[#334155] p-4 sm:p-5 flex flex-col sm:flex-row gap-4">
          <div className="flex-1"><SearchableSelectGroup label="Paciente" placeholder="Buscar paciente pelo nome..." options={options} value={patientId} onChange={(id) => { if (id !== patientId) { setPatientId(id); setData((previous) => ({ ...emptyAtestado(), doctor: previous.doctor, crm: previous.crm })); } }} onSearchChange={setQuery} isLoading={isLoading} /></div>
          <div className="flex-1"><SearchableSelectGroup label="Médico" placeholder="Selecionar médico..." options={doctors.map((item) => ({ value: item.id, label: item.username }))} value={doctorId} onChange={(id) => { setDoctorId(id); setData((previous) => ({ ...previous, doctor: "", crm: "" })); }} isLoading={doctorsLoading} /></div>
        </div>
        <AtestadoPericiaForm data={data} setData={setData} formRef={formRef} />
      </div>
    </main>
  );
}
