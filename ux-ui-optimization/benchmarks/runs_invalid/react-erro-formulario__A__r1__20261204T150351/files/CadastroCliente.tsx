import { useState } from "react";

export function CadastroCliente({ onSalvar }: { onSalvar: (c: { nome: string; cpf: string; email: string }) => Promise<void> }) {
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [email, setEmail] = useState("");

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!nome || cpf.replace(/\D/g, "").length !== 11 || !email.includes("@")) {
      alert("Dados inválidos");
      return;
    }
    try { await onSalvar({ nome, cpf, email }); }
    catch (err) { alert("Erro 500: " + String(err)); }
  }

  return (
    <form onSubmit={salvar}>
      <input placeholder="Nome" value={nome} onChange={(e) => setNome(e.target.value)} />
      <input placeholder="CPF" value={cpf} onChange={(e) => setCpf(e.target.value)} />
      <input placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
      <button>OK</button>
    </form>
  );
}
