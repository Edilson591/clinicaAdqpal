export type Answer = "" | "sim" | "nao";
export interface AtestadoData {
  patient: string; document: string; diagnoses: string[]; exams: Answer; examDetails: string;
  consequences: string; incapacity: Answer; incapacityReason: string; irreversible: Answer;
  rest: string; place: string; date: string; doctor: string; crm: string;
}

export function emptyAtestado(): AtestadoData {
  return { patient: "", document: "", diagnoses: ["", "", "", "", "", "", ""], exams: "", examDetails: "", consequences: "", incapacity: "", incapacityReason: "", irreversible: "", rest: "", place: "", date: "", doctor: "", crm: "" };
}
