import { useEffect, useRef, useState } from "react";

type Cliente = { nome: string; cpf: string; email: string };
type Campo = keyof Cliente;
type Erros = Partial<Record<Campo, string>>;

const ORDEM: Campo[] = ["nome", "cpf", "email"];

export function cpfValido(cpf: string): boolean {
  const d = cpf.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

export function validar({ nome, cpf, email }: Cliente): Erros {
  const erros: Erros = {};
  if (!nome.trim()) erros.nome = "Informe o nome do cliente.";
  const digitos = cpf.replace(/\D/g, "");
  if (!digitos) erros.cpf = "Informe o CPF.";
  else if (digitos.length !== 11) erros.cpf = `O CPF tem 11 números; foram digitados ${digitos.length}.`;
  else if (!cpfValido(digitos)) erros.cpf = "Esse CPF não existe. Confira os números com o cliente.";
  if (!email.trim()) erros.email = "Informe o e-mail.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) erros.email = "E-mail incompleto. Ex.: maria@exemplo.com";
  return erros;
}

/** Traduz a falha de onSalvar para algo que o atendimento consiga resolver. */
function mensagemDoServidor(err: unknown): { campo?: Campo; texto: string } {
  const e = err as { status?: number; response?: { status?: number }; campo?: Campo; field?: Campo; message?: string };
  const status = e?.status ?? e?.response?.status;
  const campo = e?.campo ?? e?.field;
  if (campo && ORDEM.includes(campo) && e?.message) return { campo, texto: e.message };
  if (status === 409) return { campo: "cpf", texto: "Já existe um cliente com esse CPF. Busque o cadastro existente em vez de criar outro." };
  if (status === 401) return { texto: "Sua sessão expirou. Entre de novo e tente salvar." };
  if (err instanceof TypeError || (typeof navigator !== "undefined" && navigator.onLine === false))
    return { texto: "Sem conexão com o servidor. Confira a internet e clique em Salvar de novo. Os dados digitados foram mantidos." };
  return { texto: "Não foi possível salvar agora. Os dados digitados foram mantidos; tente de novo em instantes. Se continuar, avise o suporte." };
}

export function CadastroCliente({ onSalvar }: { onSalvar: (c: Cliente) => Promise<void> }) {
  const [valores, setValores] = useState<Cliente>({ nome: "", cpf: "", email: "" });
  const [erros, setErros] = useState<Erros>({});
  const [erroGeral, setErroGeral] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const refs = { nome: useRef<HTMLInputElement>(null), cpf: useRef<HTMLInputElement>(null), email: useRef<HTMLInputElement>(null) };
  const refErroGeral = useRef<HTMLDivElement>(null);

  // Após cada envio com erro, leva o foco ao primeiro campo inválido (ou ao aviso geral).
  useEffect(() => {
    if (!tentativa) return;
    const primeiro = ORDEM.find((c) => erros[c]);
    if (primeiro) refs[primeiro].current?.focus();
    else if (erroGeral) refErroGeral.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tentativa]);

  function alterar(campo: Campo, valor: string) {
    setValores((v) => ({ ...v, [campo]: valor }));
    setSucesso("");
    // Some com o erro do campo assim que a pessoa começa a corrigir.
    if (erros[campo]) setErros((e) => ({ ...e, [campo]: undefined }));
  }

  function aoSair(campo: Campo) {
    // Valida ao sair do campo só se já houve tentativa ou se o campo foi preenchido.
    if (!valores[campo] && !tentativa) return;
    setErros((e) => ({ ...e, [campo]: validar(valores)[campo] }));
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setErroGeral("");
    setSucesso("");
    const novos = validar(valores);
    setErros(novos);
    if (Object.values(novos).some(Boolean)) {
      setTentativa((t) => t + 1);
      return;
    }
    setEnviando(true);
    try {
      await onSalvar({ nome: valores.nome.trim(), cpf: valores.cpf, email: valores.email.trim() });
      setSucesso(`Cliente ${valores.nome.trim()} cadastrado.`);
      setValores({ nome: "", cpf: "", email: "" });
      setTentativa(0);
      refs.nome.current?.focus();
    } catch (err) {
      console.error("Falha ao salvar cliente", err);
      const { campo, texto } = mensagemDoServidor(err);
      if (campo) setErros({ [campo]: texto });
      else setErroGeral(texto);
      setTentativa((t) => t + 1);
    } finally {
      setEnviando(false);
    }
  }

  const campo = (id: Campo, rotulo: string, props: React.InputHTMLAttributes<HTMLInputElement>, dica?: string) => {
    const erro = erros[id];
    const idDesc = erro ? `${id}-erro` : dica ? `${id}-dica` : undefined;
    return (
      <div className="campo">
        <label htmlFor={id}>{rotulo}</label>
        <input
          id={id}
          name={id}
          ref={refs[id]}
          value={valores[id]}
          onChange={(e) => alterar(id, e.target.value)}
          onBlur={() => aoSair(id)}
          aria-invalid={!!erro || undefined}
          aria-describedby={idDesc}
          {...props}
        />
        {erro ? (
          <p id={`${id}-erro`} className="form-err">{erro}</p>
        ) : dica ? (
          <p id={`${id}-dica`} className="dica">{dica}</p>
        ) : null}
      </div>
    );
  };

  return (
    <form onSubmit={salvar} noValidate aria-busy={enviando}>
      {erroGeral && (
        <div ref={refErroGeral} tabIndex={-1} role="alert" className="form-err form-err-geral">
          {erroGeral}
        </div>
      )}

      {campo("nome", "Nome", { autoComplete: "name" })}
      {campo("cpf", "CPF", { inputMode: "numeric", autoComplete: "off", maxLength: 14 }, "Só números ou com pontos e traço. Ex.: 123.456.789-09")}
      {campo("email", "E-mail", { type: "email", autoComplete: "email" })}

      <button type="submit" disabled={enviando}>
        {enviando ? "Salvando…" : "Salvar cliente"}
      </button>

      <p role="status" aria-live="polite" className="form-ok">{sucesso}</p>
    </form>
  );
}
