import { Header } from "../../components/Dashboard/Header";
import { FormContent } from "../../components/Form/FormContent";
import { WhatsAppEvolutionCard } from "../../components/WhatsApp/WhatsAppEvolutionCard";

export default function ImplementacoesPage() {
  return (
    <FormContent>
      <Header isSearchAvaliable={false} />
      <header className="mb-2">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-600 dark:text-emerald-400">Configurações</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100 sm:text-3xl">Implementações</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Gerencie os serviços que conectam a clínica aos seus canais externos.</p>
      </header>
      <WhatsAppEvolutionCard />
    </FormContent>
  );
}
