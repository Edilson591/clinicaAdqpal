import type { Dispatch, RefObject, SetStateAction } from "react";
import type { Answer, AtestadoData } from "./atestadoPericiaData";

type TextKey = "patient" | "document" | "examDetails" | "consequences" | "incapacityReason" | "rest" | "place" | "date" | "doctor" | "crm";
type Props = { data: AtestadoData; setData: Dispatch<SetStateAction<AtestadoData>>; formRef: RefObject<HTMLDivElement | null> };

function fitsInput(input: HTMLInputElement) {
  if (!input.clientWidth) return true;
  const style = getComputedStyle(input);
  const measure = document.createElement("span");
  measure.style.cssText = "position:absolute;visibility:hidden;white-space:pre;pointer-events:none";
  measure.style.font = style.font;
  measure.style.letterSpacing = style.letterSpacing;
  measure.style.wordSpacing = style.wordSpacing;
  measure.textContent = input.value;
  input.parentElement!.appendChild(measure);
  const scale = input.getBoundingClientRect().width / input.offsetWidth;
  const availableWidth = (input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)) * scale;
  const fits = measure.getBoundingClientRect().width <= availableWidth;
  measure.remove();
  return fits;
}

export function AtestadoPericiaForm({ data, setData, formRef }: Props) {
  function setText(key: TextKey, value: string) { setData((previous) => ({ ...previous, [key]: value })); }
  function field(label: string, key: TextKey, disabled = false) {
    return <><input aria-label={label} value={data[key]} disabled={disabled} onChange={(event) => { if (fitsInput(event.currentTarget)) setText(key, event.currentTarget.value); }} /><span className="atestado-print-value">{disabled ? "" : data[key]}</span></>;
  }
  function text(label: string, key: TextKey, rows: number, disabled = false) {
    return <div className="atestado-multiline" style={{ height: `${rows * 5}mm` }}><div className="atestado-lines" aria-hidden="true">{Array.from({ length: rows }, (_, index) => <div key={index} />)}</div><textarea aria-label={label} rows={rows} value={data[key]} disabled={disabled} onChange={(event) => { const input = event.currentTarget; if (!input.clientHeight || input.scrollHeight <= input.clientHeight + 1) setText(key, input.value); }} /><div className="atestado-print-value">{disabled ? "" : data[key]}</div></div>;
  }
  function choice(name: "exams" | "incapacity" | "irreversible", value: "sim" | "nao", label: string, disabled = false) {
    return <label className="atestado-choice"><input type="radio" aria-label={label} name={name} checked={data[name] === value} disabled={disabled} onChange={() => setData((previous) => ({ ...previous, [name]: value, ...(name === "incapacity" && value === "nao" ? { irreversible: "" as Answer } : {}) }))} /><span aria-hidden="true" className="atestado-choice-mark">({data[name] === value && !disabled ? "X" : " "})</span><span>{label}</span></label>;
  }

  return <div className="atestado-scroll"><div ref={formRef} className="atestado-paper" aria-label="Atestado médico para fins de perícia">
    <header><h2>MODELO DE ATESTADO MÉDICO PARA FINS DE PERÍCIA</h2><p>(Elaborado de acordo com a Resolução CFM n.º 1.658/2002, com alterações feitas pela Resolução CFM 1.851/2008)<sup>1</sup></p></header>
    <p>Atesto, para fins de comprovação junto à Perícia Oficial da Previdência Social ou do Poder Judiciário, que examinei o paciente abaixo indicado, cuja identidade foi por mim conferida, nos termos do art. 4º da Resolução CFM n.º 1.658/2002, e constatei que o examinado é portador da(s) patologia(s) relacionada(s) adiante, com as consequências descritas a seguir:</p>
    <div className="atestado-section atestado-identificacao"><label>Nome do paciente: {field("Nome do paciente", "patient")}</label><label>Número do documento de identificação (documento com foto): {field("Número do documento de identificação", "document")}</label></div>
    <section><p>- Diagnóstico: patologias verificadas e respectiva classificação CID 10</p><div className="atestado-diagnosticos">{data.diagnoses.map((diagnosis, index) => <label className="atestado-diagnostico" key={index}><span aria-hidden="true">{index + 1})</span><input aria-label={`Diagnóstico e CID 10 ${index + 1}`} value={diagnosis} onChange={(event) => { if (!fitsInput(event.currentTarget)) return; const value = event.currentTarget.value; setData((previous) => ({ ...previous, diagnoses: previous.diagnoses.map((item, itemIndex) => itemIndex === index ? value : item) })); }} /><span className="atestado-print-value">{diagnosis}</span></label>)}</div></section>
    <section><p>- O paciente se submeteu ou apresentou resultados de exames complementares?</p>{choice("exams", "nao", "Não")}{choice("exams", "sim", "Sim. Quais (descrição breve e resultado)?")}{text("Descrição e resultado dos exames", "examDetails", 3, data.exams !== "sim")}</section>
    <section><p>- Quais as consequências da(s) patologia(s) constatada(s) para a saúde do paciente?<br />Quais as funções ou sentidos de que está o paciente privado ou limitado em virtude das patologias verificadas?</p>{text("Consequências e limitações", "consequences", 3)}</section>
    <section><p>A(s) patologia(s) constatada(s) o incapacita(m) para o trabalho?</p>{choice("incapacity", "nao", "Não")}{choice("incapacity", "sim", "Sim. Por quê?")}{text("Justificativa da incapacidade", "incapacityReason", 4, data.incapacity !== "sim")}</section>
    <section><p>- Em caso de resposta positiva à pergunta anterior, a incapacidade é irreversível?</p>{choice("irreversible", "sim", "Sim.", data.incapacity !== "sim")}{choice("irreversible", "nao", "Não. Qual o tempo de repouso estimado para a recuperação do paciente, considerando que o mesmo siga o tratamento indicado para a patologia?", data.incapacity !== "sim")}{text("Tempo de repouso estimado", "rest", 2, data.incapacity !== "sim" || data.irreversible !== "nao")}</section>
    <p className="atestado-declaracao">Informo, por fim, que o fornecimento do presente atestado, com o respectivo diagnóstico, foi solicitado e autorizado pelo próprio paciente ou seu representante legal, conforme assinatura (ou identificação digital) ao final, em obediência ao art. 5º da Resolução CFM n.º 1.658/2002.</p>
    <div className="atestado-local-data"><label>{field("Local", "place")}<span>(local)</span></label><label>{field("Data", "date")}<span>(data)</span></label></div>
    <div className="atestado-medico-assinatura" aria-label="Assinatura do médico" />
    <div className="atestado-medico"><label>{field("Nome do médico", "doctor")}<span>NOME DO MÉDICO</span></label><label>{field("Número do CRM", "crm")}<span>N. CRM</span></label></div>
    <p>Eu (nome do paciente ou representante legal) autorizo o fornecimento de atestado médico ao Poder Judiciário, com a identificação das patologias constatadas e informações a ela relacionadas.</p>
    <div className="atestado-assinatura" aria-label="Assinatura do paciente ou representante legal" />
    <footer><div /><p><sup>1</sup> Art. 1º O atestado médico é parte integrante do ato médico, sendo seu fornecimento direito inalienável do paciente, não podendo importar em qualquer majoração de honorários.<br />Art. 2º Ao fornecer o atestado, deverá o médico registrar em ficha própria e/ou prontuário médico os dados dos exames e tratamentos realizados, de maneira que possa atender às pesquisas de informações dos médicos peritos das empresas ou dos órgãos públicos da Previdência Social e da Justiça.<br />Art. 3º (...)<br />III – registrar os dados de maneira legível;</p></footer>
  </div></div>;
}
