import { z } from "zod";

export const apacPrintSchema = z.object({
  f3_nome_paciente: z.string().trim().min(1, "Informe o nome do paciente."),
  f1_nome_estab: z.string().trim().min(1, "Informe o nome do estabelecimento."),
  f41_prof_sol: z.string().trim().min(1, "Informe o nome do profissional solicitante."),
  f18_proc: z.array(z.string()).refine(
    (arr) => arr.length === 10 && arr.every((c) => /^\d$/.test(c)),
    { message: "Informe o código completo do procedimento principal (10 dígitos)." }
  ),
});
