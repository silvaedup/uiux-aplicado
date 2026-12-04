import { useId, useRef, useState } from "react";

type Cliente = { nome: string; cpf: string; email: string };
type Campo = keyof Cliente;
type Erros = Partial<Record<Campo, string>>;

function validar(c: Cliente): Erros {
  const e: Erros = {};
  if (!c.nome.trim()) e.nome = "Informe o nome completo.";
  if (c.cpf.replace(/\D/g, "").length !== 11) e.cpf = "O CPF precisa ter 11 dígitos. Exemplo: 529.982.247-25.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())) e.email = "Informe um e-mail no formato nome@exemplo.com.";
  return e;
}

export function CadastroCliente({ onSalvar }: { onSalvar: (c: Cliente) => Promise<void> }) {
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [email, setEmail] = useState("");
  const [erros, setErros] = useState<Erros>({});
  const [falha, setFalha] = useState("");
  const [enviando, setEnviando] = useState(false);
  const id = useId();
  const refs = { nome: useRef<HTMLInputElement>(null), cpf: useRef<HTMLInputElement>(null), email: useRef<HTMLInputElement>(null) };

  async function salvar(ev: React.FormEvent) {
    ev.preventDefault();
    const dados = { nome, cpf, email };
    const e = validar(dados);
    setErros(e);
    setFalha("");
    const primeiro = (["nome", "cpf", "email"] as Campo[]).find((k) => e[k]);
    if (primeiro) { refs[primeiro].current?.focus(); return; }
    setEnviando(true);
    try { await onSalvar(dados); }
    catch { setFalha("Não foi possível salvar agora. Seus dados continuam aqui; tente novamente em instantes."); }
    finally { setEnviando(false); }
  }

  const campo = (k: Campo, rotulo: string, valor: string, set: (v: string) => void, extra: object = {}) => (
    <div>
      <label htmlFor={`${id}-${k}`}>{rotulo}</label>
      <input id={`${id}-${k}`} ref={refs[k]} value={valor} onChange={(ev) => set(ev.target.value)}
        aria-invalid={erros[k] ? true : undefined} aria-describedby={erros[k] ? `${id}-${k}-erro` : undefined} {...extra} />
      {erros[k] && <p id={`${id}-${k}-erro`}>{erros[k]}</p>}
    </div>
  );

  return (
    <form onSubmit={salvar} noValidate>
      {campo("nome", "Nome completo", nome, setNome, { autoComplete: "name" })}
      {campo("cpf", "CPF", cpf, setCpf, { inputMode: "numeric" })}
      {campo("email", "E-mail", email, setEmail, { type: "email", autoComplete: "email" })}
      <div role="alert">{falha}</div>
      <button type="submit" disabled={enviando}>{enviando ? "Salvando…" : "Salvar cliente"}</button>
    </form>
  );
}
