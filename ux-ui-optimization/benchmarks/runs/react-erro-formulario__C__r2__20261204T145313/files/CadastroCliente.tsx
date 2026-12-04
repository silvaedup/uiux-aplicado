import { useId, useRef, useState } from "react";

type Cliente = { nome: string; cpf: string; email: string };
type Campo = keyof Cliente;
type Erros = Partial<Record<Campo, string>>;

const ORDEM_CAMPOS: Campo[] = ["nome", "cpf", "email"];

/** Aceita CPF com ou sem pontuação e confere os dígitos verificadores. */
export function cpfValido(valor: string): boolean {
  const d = valor.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const digito = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return digito(9) === Number(d[9]) && digito(10) === Number(d[10]);
}

export function validarCampo(campo: Campo, valor: string): string | undefined {
  const v = valor.trim();
  switch (campo) {
    case "nome":
      return v ? undefined : "Informe o nome do cliente.";
    case "cpf": {
      if (!v) return "Informe o CPF do cliente.";
      const qtd = v.replace(/\D/g, "").length;
      if (qtd !== 11) return `O CPF tem 11 números; você digitou ${qtd}. Ex.: 123.456.789-09`;
      return cpfValido(v) ? undefined : "Este CPF não é válido. Confira os números com o documento do cliente.";
    }
    case "email":
      if (!v) return "Informe o e-mail do cliente.";
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? undefined : "Confira o e-mail. Ex.: nome@empresa.com.br";
  }
}

function mensagemErroEnvio(err: unknown): string {
  // fetch lança TypeError quando não há conexão com o servidor
  if (err instanceof TypeError || (typeof navigator !== "undefined" && !navigator.onLine)) {
    return "Sem conexão com o servidor. Confira a internet e clique em “Salvar cliente” de novo. Os dados digitados foram mantidos.";
  }
  return "Não foi possível salvar o cliente agora. Os dados digitados foram mantidos; tente de novo em instantes. Se continuar, avise o suporte.";
}

export function CadastroCliente({ onSalvar }: { onSalvar: (c: Cliente) => Promise<void> }) {
  const [valores, setValores] = useState<Cliente>({ nome: "", cpf: "", email: "" });
  const [erros, setErros] = useState<Erros>({});
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const enviandoRef = useRef(false);

  const id = useId();
  const refs = {
    nome: useRef<HTMLInputElement>(null),
    cpf: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
  };
  const erroEnvioRef = useRef<HTMLDivElement>(null);

  function alterar(campo: Campo, valor: string) {
    setValores((v) => ({ ...v, [campo]: valor }));
    setSucesso(null);
    // Ao digitar, só limpa um erro já mostrado; não acusa erro novo no meio da digitação.
    if (erros[campo] && !validarCampo(campo, valor)) {
      setErros((e) => ({ ...e, [campo]: undefined }));
    }
  }

  function sairDoCampo(campo: Campo) {
    const valor = valores[campo];
    if (!valor.trim()) return; // não acusa campo vazio só porque a pessoa passou por ele
    setErros((e) => ({ ...e, [campo]: validarCampo(campo, valor) }));
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (enviandoRef.current) return;
    setErroEnvio(null);
    setSucesso(null);

    const novosErros: Erros = {};
    for (const campo of ORDEM_CAMPOS) {
      const msg = validarCampo(campo, valores[campo]);
      if (msg) novosErros[campo] = msg;
    }
    setErros(novosErros);
    const primeiroInvalido = ORDEM_CAMPOS.find((c) => novosErros[c]);
    if (primeiroInvalido) {
      refs[primeiroInvalido].current?.focus();
      return;
    }

    enviandoRef.current = true;
    setEnviando(true);
    try {
      await onSalvar({
        nome: valores.nome.trim(),
        cpf: valores.cpf.trim(), // mesmo formato que já era enviado antes
        email: valores.email.trim(),
      });
      setSucesso(`Cliente ${valores.nome.trim()} cadastrado.`);
      setValores({ nome: "", cpf: "", email: "" });
      setErros({});
      refs.nome.current?.focus();
    } catch (err) {
      console.error("Falha ao salvar cliente", err);
      setErroEnvio(mensagemErroEnvio(err));
      requestAnimationFrame(() => erroEnvioRef.current?.focus());
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  }

  function campo(nome: Campo, rotulo: string, dica: string, props: React.InputHTMLAttributes<HTMLInputElement>) {
    const inputId = `${id}-${nome}`;
    const dicaId = `${inputId}-dica`;
    const erroId = `${inputId}-erro`;
    const erro = erros[nome];
    return (
      <div className="campo">
        <label htmlFor={inputId}>{rotulo}</label>
        <span id={dicaId} className="campo-dica">{dica}</span>
        <input
          id={inputId}
          ref={refs[nome]}
          name={nome}
          value={valores[nome]}
          onChange={(e) => alterar(nome, e.target.value)}
          onBlur={() => sairDoCampo(nome)}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? `${dicaId} ${erroId}` : dicaId}
          required
          {...props}
        />
        {erro && (
          <span id={erroId} className="campo-erro" style={{ color: "#b3261e" }}>
            {erro}
          </span>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={salvar} noValidate aria-busy={enviando}>
      {erroEnvio && (
        <div ref={erroEnvioRef} role="alert" tabIndex={-1} className="form-erro">
          <p>{erroEnvio}</p>
          <button type="button" onClick={() => setErroEnvio(null)}>Fechar aviso</button>
        </div>
      )}

      {campo("nome", "Nome completo", "Como está no documento.", { type: "text", autoComplete: "name" })}
      {campo("cpf", "CPF", "Só números ou com pontuação. Ex.: 123.456.789-09", {
        type: "text",
        inputMode: "numeric",
        autoComplete: "off",
      })}
      {campo("email", "E-mail", "Ex.: nome@empresa.com.br", { type: "email", autoComplete: "email" })}

      <button type="submit" disabled={enviando}>
        {enviando ? "Salvando…" : "Salvar cliente"}
      </button>

      <p role="status" className="form-sucesso">{sucesso}</p>
    </form>
  );
}
