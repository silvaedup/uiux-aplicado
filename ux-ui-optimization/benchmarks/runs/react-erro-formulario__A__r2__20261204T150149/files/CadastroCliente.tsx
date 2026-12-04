import { useRef, useState } from "react";

type Cliente = { nome: string; cpf: string; email: string };
type Campo = keyof Cliente;
type Erros = Partial<Record<Campo, string>>;

const ORDEM_CAMPOS: Campo[] = ["nome", "cpf", "email"];

function cpfValido(cpf: string): boolean {
  const d = cpf.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const digito = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return digito(9) === Number(d[9]) && digito(10) === Number(d[10]);
}

function validarCampo(campo: Campo, valor: string): string | undefined {
  const v = valor.trim();
  switch (campo) {
    case "nome":
      if (!v) return "Informe o nome do cliente.";
      return undefined;
    case "cpf": {
      const digitos = v.replace(/\D/g, "");
      if (!digitos) return "Informe o CPF.";
      if (digitos.length !== 11) return `O CPF deve ter 11 dígitos (foram digitados ${digitos.length}).`;
      if (!cpfValido(digitos)) return "CPF inválido. Confira os números com o cliente.";
      return undefined;
    }
    case "email":
      if (!v) return "Informe o e-mail.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return "E-mail inválido. Exemplo: nome@empresa.com.br";
      return undefined;
  }
}

function validar(c: Cliente): Erros {
  const erros: Erros = {};
  for (const campo of ORDEM_CAMPOS) {
    const msg = validarCampo(campo, c[campo]);
    if (msg) erros[campo] = msg;
  }
  return erros;
}

function formatarCpf(valor: string): string {
  const d = valor.replace(/\D/g, "").slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1-$2");
}

const estilos = {
  campo: { display: "flex", flexDirection: "column", gap: 4, marginBottom: 12 } as const,
  inputErro: { borderColor: "#c62828", outlineColor: "#c62828" },
  msgErro: { color: "#c62828", fontSize: "0.875rem", margin: 0 },
  alerta: {
    background: "#fdecea",
    border: "1px solid #c62828",
    color: "#611a15",
    padding: "8px 12px",
    borderRadius: 4,
    marginBottom: 12,
  },
  sucesso: {
    background: "#edf7ed",
    border: "1px solid #2e7d32",
    color: "#1e4620",
    padding: "8px 12px",
    borderRadius: 4,
    marginBottom: 12,
  },
};

export function CadastroCliente({ onSalvar }: { onSalvar: (c: Cliente) => Promise<void> }) {
  const [valores, setValores] = useState<Cliente>({ nome: "", cpf: "", email: "" });
  const [erros, setErros] = useState<Erros>({});
  const [tocados, setTocados] = useState<Partial<Record<Campo, boolean>>>({});
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const refs: Record<Campo, React.RefObject<HTMLInputElement>> = {
    nome: useRef<HTMLInputElement>(null),
    cpf: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
  };

  function alterar(campo: Campo, valor: string) {
    const novo = campo === "cpf" ? formatarCpf(valor) : valor;
    setValores((v) => ({ ...v, [campo]: novo }));
    setSalvo(false);
    // Revalida em tempo real só depois que o campo já foi visitado, para não "brigar" com quem está digitando.
    if (tocados[campo]) setErros((e) => ({ ...e, [campo]: validarCampo(campo, novo) }));
  }

  function sair(campo: Campo) {
    setTocados((t) => ({ ...t, [campo]: true }));
    setErros((e) => ({ ...e, [campo]: validarCampo(campo, valores[campo]) }));
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setErroEnvio(null);
    setSalvo(false);

    const novosErros = validar(valores);
    setErros(novosErros);
    setTocados({ nome: true, cpf: true, email: true });
    const primeiroInvalido = ORDEM_CAMPOS.find((c) => novosErros[c]);
    if (primeiroInvalido) {
      refs[primeiroInvalido].current?.focus();
      return;
    }

    setEnviando(true);
    try {
      await onSalvar({
        nome: valores.nome.trim(),
        cpf: valores.cpf,
        email: valores.email.trim(),
      });
      setSalvo(true);
      setValores({ nome: "", cpf: "", email: "" });
      setTocados({});
      setErros({});
    } catch (err) {
      console.error("Falha ao salvar cliente:", err);
      setErroEnvio(
        "Não foi possível salvar o cliente agora. Os dados digitados foram mantidos — tente novamente em instantes. " +
          "Se o problema continuar, avise o suporte."
      );
    } finally {
      setEnviando(false);
    }
  }

  function renderCampo(campo: Campo, rotulo: string, props: React.InputHTMLAttributes<HTMLInputElement>) {
    const id = `cadastro-cliente-${campo}`;
    const erro = tocados[campo] ? erros[campo] : undefined;
    return (
      <div style={estilos.campo}>
        <label htmlFor={id}>{rotulo}</label>
        <input
          {...props}
          id={id}
          ref={refs[campo]}
          value={valores[campo]}
          onChange={(e) => alterar(campo, e.target.value)}
          onBlur={() => sair(campo)}
          disabled={enviando}
          aria-invalid={!!erro}
          aria-describedby={erro ? `${id}-erro` : undefined}
          style={erro ? estilos.inputErro : undefined}
        />
        {erro && (
          <p id={`${id}-erro`} style={estilos.msgErro}>
            {erro}
          </p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={salvar} noValidate aria-busy={enviando}>
      {erroEnvio && (
        <div role="alert" style={estilos.alerta}>
          {erroEnvio}
        </div>
      )}
      {salvo && (
        <div role="status" style={estilos.sucesso}>
          Cliente cadastrado com sucesso.
        </div>
      )}

      {renderCampo("nome", "Nome", { placeholder: "Nome completo", autoComplete: "name" })}
      {renderCampo("cpf", "CPF", { placeholder: "000.000.000-00", inputMode: "numeric", maxLength: 14 })}
      {renderCampo("email", "E-mail", { placeholder: "nome@empresa.com.br", type: "email", autoComplete: "email" })}

      <button type="submit" disabled={enviando}>
        {enviando ? "Salvando..." : "Salvar cliente"}
      </button>
    </form>
  );
}
