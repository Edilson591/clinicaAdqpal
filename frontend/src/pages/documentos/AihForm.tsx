import type { RefObject, ReactNode } from "react";
import type { AihData } from "../../hooks/useAihLaudoPage";
import {
  SearchableSelectGroup,
  type SearchableOption,
} from "../../components/ui/SearchableSelect";
import { CharBoxGrid } from "./CharBoxGrid";

interface AihFormProps {
  data: AihData;
  formRef: RefObject<HTMLDivElement | null>;
  update: (key: keyof AihData, value: AihData[keyof AihData]) => void;
  cidOptions: SearchableOption[];
  onCidSelect: (code: string) => void;
}

type Update = AihFormProps["update"];

function Section({
  title,
  className,
  children,
}: {
  title: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <section className={`aih-section ${className}`}>
      <h3><span>{title}</span></h3>
      <div className="aih-section-body">{children}</div>
    </section>
  );
}

function Field({
  data,
  update,
  name,
  label,
  className = "",
  maxLength,
}: {
  data: AihData;
  update: Update;
  name: keyof AihData;
  label: string;
  className?: string;
  maxLength?: number;
}) {
  return (
    <label className={`aih-field ${className}`}>
      <span>{label}</span>
      <input
        value={String(data[name] ?? "")}
        maxLength={maxLength}
        onChange={(event) => update(name, event.target.value)}
      />
    </label>
  );
}

function TextField({
  data,
  update,
  name,
  label,
  className = "",
}: {
  data: AihData;
  update: Update;
  name: keyof AihData;
  label: string;
  className?: string;
}) {
  return (
    <label className={`aih-field aih-text ${className}`}>
      <span>{label}</span>
      <textarea
        value={String(data[name] ?? "")}
        onChange={(event) => update(name, event.target.value)}
      />
    </label>
  );
}

function BoxField({
  data,
  update,
  name,
  label,
  length,
  className = "",
}: {
  data: AihData;
  update: Update;
  name: keyof AihData;
  label: string;
  length: number;
  className?: string;
}) {
  const digits = String(data[name] ?? "").replace(/\D/g, "");
  const values = Array.from({ length }, (_, index) => digits[index] ?? "");

  return (
    <div className={`aih-field ${className}`}>
      <span>{label}</span>
      <CharBoxGrid
        values={values}
        onChange={(next) => update(name, next.join(""))}
        length={length}
        className="aih-box-grid"
        boxClassName="aih-box"
      />
    </div>
  );
}

function DateField({
  data,
  update,
  name,
  label,
  className = "",
}: {
  data: AihData;
  update: Update;
  name: keyof AihData;
  label: string;
  className?: string;
}) {
  const digits = String(data[name] ?? "").replace(/\D/g, "").slice(0, 8);
  const parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)];
  const changePart = (index: number, value: string) => {
    const next = [...parts];
    next[index] = value.replace(/\D/g, "").slice(0, index === 2 ? 4 : 2);
    update(name, next.join(""));
  };

  return (
    <div className={`aih-field ${className}`}>
      <span>{label}</span>
      <div className="aih-date">
        <input value={parts[0]} onChange={(e) => changePart(0, e.target.value)} aria-label={`${label} dia`} />
        <b>/</b>
        <input value={parts[1]} onChange={(e) => changePart(1, e.target.value)} aria-label={`${label} mês`} />
        <b>/</b>
        <input className="year" value={parts[2]} onChange={(e) => changePart(2, e.target.value)} aria-label={`${label} ano`} />
      </div>
    </div>
  );
}

function Choice({
  selected,
  onSelect,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <label className="aih-choice">
      <input type="checkbox" checked={selected} onChange={onSelect} />
      <span>{children}</span>
    </label>
  );
}

function DocumentType({
  data,
  update,
  name,
  number,
}: {
  data: AihData;
  update: Update;
  name: "f28DocumentoTipo" | "f45DocumentoTipo";
  number: number;
}) {
  return (
    <div className="aih-field aih-document-type">
      <span>{number} - DOCUMENTO</span>
      <div>
        <Choice selected={data[name] === "CNS"} onSelect={() => update(name, "CNS")}>CNS</Choice>
        <Choice selected={data[name] === "CPF"} onSelect={() => update(name, "CPF")}>CPF</Choice>
      </div>
    </div>
  );
}

export function AihForm({
  data,
  formRef,
  update,
  cidOptions,
  onCidSelect,
}: AihFormProps) {
  return (
    <div className="bg-white dark:bg-[#1E293B] rounded-xl shadow-sm border border-[#E2E8F0] dark:border-[#334155] p-3 sm:p-6 overflow-hidden">
      <div className="no-print mb-5">
        <SearchableSelectGroup
          label="Buscar CID / diagnóstico"
          placeholder="Código ou descrição do CID..."
          options={cidOptions}
          value={data.f21CidPrincipal}
          onChange={onCidSelect}
          helperText="Preenche o diagnóstico inicial e o CID principal."
        />
      </div>

      <div className="max-h-[calc(100dvh-18rem)] w-full overflow-auto print:max-h-none print:overflow-visible">
        <div className="flex min-w-max justify-center pb-2 print:min-w-0 print:pb-0">
          <div ref={formRef} id="aih-form" className="aih-page">
            <header className="aih-header">
              <div className="aih-brand">
                <div className="aih-sus-symbol"><span>SUS</span></div>
                <div>Sistema<br />Único de<br />Saúde</div>
                <div>Ministério<br />da<br />Saúde</div>
              </div>
              <h2><span>LAUDO PARA SOLICITAÇÃO DE AUTORIZAÇÃO<br />DE INTERNAÇÃO HOSPITALAR</span></h2>
              <div className="aih-annex">Anexo I</div>
            </header>

            <Section title="Identificação do Estabelecimento de Saúde" className="aih-establishment">
              <div className="aih-row">
                <Field data={data} update={update} name="f1EstabelecimentoSolicitante" label="1 - NOME DO ESTABELECIMENTO SOLICITANTE" className="w-[82%]" />
                <BoxField data={data} update={update} name="f2CnesSolicitante" label="2 - CNES" length={7} className="w-[18%]" />
              </div>
              <div className="aih-row">
                <Field data={data} update={update} name="f3EstabelecimentoExecutante" label="3 - NOME DO ESTABELECIMENTO EXECUTANTE" className="w-[82%]" />
                <BoxField data={data} update={update} name="f4CnesExecutante" label="4 - CNES" length={7} className="w-[18%]" />
              </div>
            </Section>

            <Section title="Identificação do Paciente" className="aih-patient">
              <div className="aih-row">
                <Field data={data} update={update} name="f5Paciente" label="5 - NOME DO PACIENTE" className="w-[82%]" />
                <Field data={data} update={update} name="f6Prontuario" label="6 - Nº DO PRONTUÁRIO" className="w-[18%]" />
              </div>
              <div className="aih-row">
                <BoxField data={data} update={update} name="f7Cns" label="7 - CARTÃO NACIONAL DE SAÚDE (CNS)" length={15} className="w-[51%]" />
                <DateField data={data} update={update} name="f8Nascimento" label="8 - DATA DE NASCIMENTO" className="w-[21%]" />
                <div className="aih-field aih-sex w-[28%]"><span>9 - SEXO</span><div><label>Masc. <button type="button" onClick={() => update("f9Sexo", "M")}>{data.f9Sexo === "M" ? "X" : "1"}</button></label><label>Fem. <button type="button" onClick={() => update("f9Sexo", "F")}>{data.f9Sexo === "F" ? "X" : "3"}</button></label></div></div>
              </div>
              <div className="aih-row">
                <Field data={data} update={update} name="f10MaeResponsavel" label="10 - NOME DA MÃE OU RESPONSÁVEL" className="w-[70%]" />
                <BoxField data={data} update={update} name="f11Ddd" label="11 - TELEFONE DE CONTATO / DDD" length={2} className="w-[7%]" />
                <BoxField data={data} update={update} name="f11Telefone" label="Nº DO TELEFONE" length={9} className="w-[23%]" />
              </div>
              <div className="aih-row"><Field data={data} update={update} name="f12Endereco" label="12 - ENDEREÇO (RUA, Nº, BAIRRO)" /></div>
              <div className="aih-row">
                <Field data={data} update={update} name="f13Municipio" label="13 - MUNICÍPIO DE RESIDÊNCIA" className="w-[59%]" />
                <BoxField data={data} update={update} name="f14Ibge" label="14 - CÓD. IBGE MUNICÍPIO" length={7} className="w-[15%]" />
                <Field data={data} update={update} name="f15Uf" label="15 - UF" className="w-[6%]" maxLength={2} />
                <BoxField data={data} update={update} name="f16Cep" label="16 - CEP" length={8} className="w-[20%]" />
              </div>
            </Section>

            <Section title="JUSTIFICATIVA DA INTERNAÇÃO" className="aih-justification-section">
              <TextField data={data} update={update} name="f17SinaisSintomas" label="17 - PRINCIPAIS SINAIS E SINTOMAS CLÍNICOS" className="aih-signs" />
              <TextField data={data} update={update} name="f18Condicoes" label="18 - CONDIÇÕES QUE JUSTIFICAM A INTERNAÇÃO" className="aih-conditions" />
              <TextField data={data} update={update} name="f19Resultados" label="19 - PRINCIPAIS RESULTADOS DE PROVAS DIAGNÓSTICAS (RESULTADOS DE EXAMES REALIZADOS)" className="aih-results" />
              <div className="aih-row aih-diagnosis-row">
                <Field data={data} update={update} name="f20Diagnostico" label="20 - DIAGNÓSTICO INICIAL" className="w-[44%]" />
                <Field data={data} update={update} name="f21CidPrincipal" label="21 - CID 10 PRINCIPAL" className="w-[17%]" />
                <Field data={data} update={update} name="f22CidSecundario" label="22 - CID 10 SECUNDÁRIO" className="w-[18%]" />
                <Field data={data} update={update} name="f23CidAssociado" label="23 - CID 10 CAUSAS ASSOCIADAS" className="w-[21%]" />
              </div>
            </Section>

            <Section title="PROCEDIMENTO SOLICITADO" className="aih-procedure">
              <div className="aih-row">
                <Field data={data} update={update} name="f24Procedimento" label="24 - DESCRIÇÃO DO PROCEDIMENTO SOLICITADO" className="w-[75%]" />
                <Field data={data} update={update} name="f25CodigoProcedimento" label="25 - CÓDIGO DO PROCEDIMENTO" className="w-[25%]" maxLength={10} />
              </div>
              <div className="aih-row">
                <Field data={data} update={update} name="f26Clinica" label="26 - CLÍNICA" className="w-[20%]" />
                <Field data={data} update={update} name="f27CaraterInternacao" label="27 - CARÁTER DA INTERNAÇÃO" className="w-[20%]" />
                <DocumentType data={data} update={update} name="f28DocumentoTipo" number={28} />
                <BoxField data={data} update={update} name="f29DocumentoProfissional" label="29 - Nº DOCUMENTO (CNS/CPF) DO PROFISSIONAL SOLICITANTE/ASSISTENTE" length={data.f28DocumentoTipo === "CPF" ? 11 : 15} className="w-[43%]" />
              </div>
              <div className="aih-row">
                <Field data={data} update={update} name="f30ProfissionalSolicitante" label="30 - NOME DO PROFISSIONAL SOLICITANTE/ASSISTENTE" className="w-[48%]" />
                <DateField data={data} update={update} name="f31DataSolicitacao" label="31 - DATA DA SOLICITAÇÃO" className="w-[16%]" />
                <div className="aih-field w-[36%]"><span>32-A - ASSINATURA E CARIMBO (Nº DO REGISTRO DO CONSELHO)</span></div>
              </div>
            </Section>

            <Section title="PREENCHER EM CASO DE CAUSAS EXTERNAS (ACIDENTES OU VIOLÊNCIAS)" className="aih-external">
              <div className="aih-external-main">
                <div className="aih-accidents">
                  <Choice selected={data.f33AcidenteTransito} onSelect={() => update("f33AcidenteTransito", !data.f33AcidenteTransito)}>33 - ACIDENTE DE TRÂNSITO</Choice>
                  <Choice selected={data.f34AcidenteTrabalhoTipico} onSelect={() => update("f34AcidenteTrabalhoTipico", !data.f34AcidenteTrabalhoTipico)}>34 - ACIDENTE TRABALHO TÍPICO</Choice>
                  <Choice selected={data.f35AcidenteTrabalhoTrajeto} onSelect={() => update("f35AcidenteTrabalhoTrajeto", !data.f35AcidenteTrabalhoTrajeto)}>35 - ACIDENTE TRABALHO TRAJETO</Choice>
                </div>
                <div className="aih-external-fields">
                  <div className="aih-row"><BoxField data={data} update={update} name="f36CnpjSeguradora" label="36 - CNPJ DA SEGURADORA" length={14} className="w-[56%]" /><Field data={data} update={update} name="f37Bilhete" label="37 - Nº DO BILHETE" className="w-[29%]" /><Field data={data} update={update} name="f38Serie" label="38 - SÉRIE" className="w-[15%]" /></div>
                  <div className="aih-row"><BoxField data={data} update={update} name="f39CnpjEmpresa" label="39 - CNPJ DA EMPRESA" length={14} className="w-[56%]" /><Field data={data} update={update} name="f40Cnae" label="40 - CNAE DA EMPRESA" className="w-[29%]" /><Field data={data} update={update} name="f41Cbor" label="41 - CBOR" className="w-[15%]" /></div>
                </div>
              </div>
              <div className="aih-previdencia"><span>42 - VÍNCULO COM A PREVIDÊNCIA</span>{["EMPREGADO", "EMPREGADOR", "AUTÔNOMO", "DESEMPREGADO", "APOSENTADO", "NÃO SEGURADO"].map((option) => <Choice key={option} selected={data.f42VinculoPrevidencia === option} onSelect={() => update("f42VinculoPrevidencia", option)}>{option}</Choice>)}</div>
            </Section>

            <Section title="AUTORIZAÇÃO" className="aih-authorization">
              <div className="aih-auth-left">
                <div className="aih-row"><Field data={data} update={update} name="f43ProfissionalAutorizador" label="43 - NOME DO PROFISSIONAL AUTORIZADOR" className="w-[72%]" /><Field data={data} update={update} name="f44OrgaoEmissor" label="44 - CÓD. ÓRGÃO EMISSOR" className="w-[28%]" /></div>
                <div className="aih-row"><DocumentType data={data} update={update} name="f45DocumentoTipo" number={45} /><BoxField data={data} update={update} name="f46DocumentoAutorizador" label="46 - Nº DOCUMENTO (CNS/CPF) DO PROFISSIONAL AUTORIZADOR" length={data.f45DocumentoTipo === "CPF" ? 11 : 15} className="w-[79%]" /></div>
                <div className="aih-row"><DateField data={data} update={update} name="f47DataAutorizacao" label="47 - DATA DA AUTORIZAÇÃO" className="w-[27%]" /><div className="aih-field w-[73%]"><span>48 - ASSINATURA E CARIMBO (Nº DO REGISTRO DO CONSELHO)</span></div></div>
              </div>
              <Field data={data} update={update} name="f49NumeroAih" label="49 - Nº DA AUTORIZAÇÃO DE INTERNAÇÃO HOSPITALAR" className="aih-number-aih" />
            </Section>
          </div>
        </div>
      </div>

      <style>{`
        .aih-page { width: 210mm; flex-shrink: 0; background: #fff; color: #000; padding: 3mm; font: 10pt Arial, Helvetica, sans-serif; box-shadow: 0 1px 5px #ddd; }
        .aih-header { min-height: 13mm; display: flex; border: 1px solid #000; }
        .aih-brand { display: flex; align-items: center; gap: 2mm; flex-shrink: 0; border-right: 1px solid #000; padding: 1mm 1.5mm; font-size: 7pt; line-height: 1.4; }
        .aih-sus-symbol { border: 2px solid #000; padding: .5mm 1.25mm; font-size: 13pt; font-weight: 700; line-height: 1; }
        .aih-header h2 { flex: 1; display: flex; align-items: center; justify-content: center; margin: 0; padding: 1mm 2mm; text-align: center; font-size: 11pt; font-style: italic; font-weight: 700; line-height: 1.4; }
        .aih-annex { min-width: 11mm; border-left: 1px solid #000; padding: 1mm; text-align: right; font-size: 7pt; font-style: italic; white-space: nowrap; }
        .aih-section { display: flex; flex-direction: column; }
        .aih-section h3 { flex: none; margin: 0; padding: .5mm 1mm; background: #000; color: #fff; text-align: center; text-transform: uppercase; font-size: 10pt; line-height: 1.1; font-weight: 700; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .aih-section-body { flex: 1; min-height: 0; border-left: 1px solid #000; border-right: 1px solid #000; border-bottom: 1px solid #000; }
        .aih-establishment { height: 22mm; }
        .aih-patient { height: 47mm; }
        .aih-justification-section { height: 78mm; }
        .aih-procedure { height: 34mm; }
        .aih-external { height: 32mm; }
        .aih-authorization { height: 34mm; }
        .aih-establishment .aih-section-body, .aih-patient .aih-section-body, .aih-procedure .aih-section-body, .aih-justification-section .aih-section-body { display: flex; flex-direction: column; }
        .aih-row { display: flex; flex: 1; min-height: 0; border-top: 1px solid #000; }
        .aih-section-body > .aih-row:first-child { border-top: 0; }
        .aih-field { flex: 1; min-width: 0; display: flex; flex-direction: column; border-right: 1px solid #000; padding: .35mm .6mm; overflow: hidden; }
        .aih-field[class*="w-["] { flex: none; }
        .aih-field:last-child { border-right: 0; }
        .aih-field > span { flex-shrink: 0; font-size: 7pt; line-height: 1.1; white-space: nowrap; overflow: hidden; }
        .aih-field > input, .aih-field > textarea { flex: 1; min-width: 0; min-height: 0; width: 100%; border: 0; outline: 0; background: transparent; color: #000; font: 700 10pt Arial, Helvetica, sans-serif; padding: 1px 2px; resize: none; }
        .aih-field > input:focus, .aih-field > textarea:focus { background: #fffde7; }
        .aih-box-grid { display: flex; flex: 1; align-items: center; gap: 1px; width: 100%; }
        .aih-box { flex: 1; min-width: 0; max-width: 16px; height: 17px; border: 1px solid #000; text-align: center; font: 700 10pt Arial, sans-serif; outline: 0; padding: 0; background: transparent; color: #000; }
        .aih-box:focus { background: #fffde7; }
        .aih-date { flex: 1; display: flex; align-items: center; gap: 1px; }
        .aih-date input { flex: 1; width: 8mm; min-width: 0; max-width: 8mm; height: 17px; border: 1px solid #000; outline: 0; text-align: center; background: transparent; color: #000; font: 700 10pt Arial, sans-serif; }
        .aih-date input.year { flex: 1.5; width: 13mm; max-width: 13mm; }
        .aih-date input:focus { background: #fffde7; }
        .aih-date b { font-size: 10pt; }
        .aih-sex > div { flex: 1; display: flex; align-items: center; justify-content: space-around; font-size: 7pt; }
        .aih-sex label { display: flex; align-items: center; gap: 1mm; }
        .aih-sex button { width: 14px; height: 14px; border: 1px solid #000; background: #fff; font: 700 9pt Arial; padding: 0; }
        .aih-text { border-top: 1px solid #000; border-right: 0; }
        .aih-signs { flex: 2; border-top: 0; }
        .aih-conditions, .aih-results { flex: 1; }
        .aih-diagnosis-row { flex: none; height: 9mm; }
        .aih-document-type { width: 17%; flex: none; }
        .aih-document-type > div { flex: 1; display: flex; align-items: center; justify-content: space-around; }
        .aih-choice { display: flex; align-items: center; gap: .5mm; white-space: nowrap; cursor: pointer; font-size: 6.5pt; }
        .aih-choice input { appearance: none; position: relative; flex: none; width: 12px; height: 12px; margin: 0; border: 1px solid #333; background: #fff; cursor: pointer; }
        .aih-choice input:checked::before { content: "X"; position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); font: 700 10px Arial, sans-serif; }
        .aih-choice input:focus-visible { outline: 2px solid #1565c0; outline-offset: 1px; }
        .aih-external-main { height: 18mm; display: flex; }
        .aih-accidents { width: 25%; display: flex; flex-direction: column; justify-content: space-around; padding: .5mm 1mm; border-right: 1px solid #000; }
        .aih-external-fields { width: 75%; display: flex; flex-direction: column; }
        .aih-external-fields .aih-row:first-child { border-top: 0; }
        .aih-previdencia { min-height: 8mm; display: flex; align-items: center; justify-content: space-around; gap: 1mm; border-top: 1px solid #000; padding: 0 1mm; }
        .aih-previdencia > span { font-size: 6.5pt; font-weight: 700; }
        .aih-authorization .aih-section-body { display: flex; }
        .aih-auth-left { width: 67%; display: flex; flex-direction: column; border-right: 1px solid #000; }
        .aih-auth-left .aih-row:first-child { border-top: 0; }
        .aih-number-aih { width: 33%; flex: none; border: 0; }
        @media print { .aih-page { box-shadow: none; } input:focus, textarea:focus { background: transparent !important; } }
      `}</style>
    </div>
  );
}
