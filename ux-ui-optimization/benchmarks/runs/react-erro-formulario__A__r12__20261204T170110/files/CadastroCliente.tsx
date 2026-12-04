import { useRef, useState } from "react";

type Cliente = { nome: string; cpf: string; email: string };
type Campo = keyof Cliente;
type ErrosCampos = Partial<Record<Campo, string>>;

const ORDEM_CAMPOS: Campo[] = ["nome", "cpf", "email"];

function validar(c: Cliente): ErrosCampos {
  const erros: ErrosCampos = {};
  if (!c.nome.trim()) erros.nome = "Informe o nome do cliente.";

  const digitosCpf = c.cpf.replace(/\D/g, "");
  if (!digitosCpf) erros.cpf = "Informe o CPF.";
  else if (digitosCpf.length !== 11)
    erros.cpf = `O CPF deve ter 11 dígitos (foram digitados ${digitosCpf.length}).`;

  const email = c.email.trim();
  if (!email) erros.email = "Informe o e-mail.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    erros.email = "E-mail inválido. Confira se está no formato nome@exemplo.com.";

  return erros;
}

export function CadastroCliente({ onSalvar }: { onSalvar: (c: Cliente) => Promise<void> }) {
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [email, setEmail] = useState("");
  const [erros, setErros] = useState<ErrosCampos>({});
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [sucesso, setSucesso] = useState(false);

  const refs = {
    nome: useRef<HTMLInputElement>(null),
    cpf: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
  };

  const valores: Cliente = { nome, cpf, email };

  function alterar(campo: Campo, setter: (v: string) => void) {
    return (e: React.ChangeEvent<HTMLInputElement>) => {
      setter(e.target.value);
      setSucesso(false);
      // Limpa o erro do campo assim que o atendente começa a corrigir.
      if (erros[campo]) setErros((atual) => ({ ...atual, [campo]: undefined }));
    };
  }

  function validarAoSair(campo: Campo) {
    // Só revalida no blur se o campo já foi preenchido, para não acusar erro em campo ainda não visitado.
    if (!valores[campo]) return;
    const erro = validar(valores)[campo];
    setErros((atual) => ({ ...atual, [campo]: erro }));
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (salvando) return;
    setErroEnvio(null);
    setSucesso(false);

    const novosErros = validar(valores);
    setErros(novosErros);
    const primeiroInvalido = ORDEM_CAMPOS.find((c) => novosErros[c]);
    if (primeiroInvalido) {
      refs[primeiroInvalido].current?.focus();
      return;
    }

    setSalvando(true);
    try {
      await onSalvar({ nome: nome.trim(), cpf, email: email.trim() });
      setSucesso(true);
    } catch (err) {
      console.error("Falha ao salvar cliente", err);
      setErroEnvio(
        "Não foi possível salvar o cadastro agora. Os dados digitados foram mantidos — tente novamente em instantes. Se o problema continuar, acione o suporte."
      );
    } finally {
      setSalvando(false);
    }
  }

  function campo(id: Campo, rotulo: string, setter: (v: string) => void, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) {
    const erro = erros[id];
    const idErro = `cadastro-cliente-${id}-erro`;
    return (
      <div className="campo">
        <label htmlFor={`cadastro-cliente-${id}`}>{rotulo}</label>
        <input
          id={`cadastro-cliente-${id}`}
          ref={refs[id]}
          name={id}
          value={valores[id]}
          onChange={alterar(id, setter)}
          onBlur={() => validarAoSair(id)}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? idErro : undefined}
          disabled={salvando}
          {...extra}
        />
        {erro && (
          <span id={idErro} className="campo-erro" style={{ color: "#b00020" }}>
            {erro}
          </span>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={salvar} noValidate aria-busy={salvando}>
      {erroEnvio && (
        <div role="alert" className="erro-envio" style={{ color: "#b00020" }}>
          {erroEnvio}
        </div>
      )}
      {sucesso && (
        <div role="status" className="sucesso-envio" style={{ color: "#1b5e20" }}>
          Cliente cadastrado com sucesso.
        </div>
      )}

      {campo("nome", "Nome", setNome, { autoComplete: "name" })}
      {campo("cpf", "CPF", setCpf, { inputMode: "numeric", placeholder: "000.000.000-00" })}
      {campo("email", "E-mail", setEmail, { type: "email", autoComplete: "email" })}

      <button type="submit" disabled={salvando}>
        {salvando ? "Salvando..." : "Salvar"}
      </button>
    </form>
  );
}
