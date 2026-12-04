import { useRef, useState } from "react";

type Cliente = { nome: string; cpf: string; email: string };
type Campo = keyof Cliente;
type Erros = Partial<Record<Campo, string>>;

const ORDEM_CAMPOS: Campo[] = ["nome", "cpf", "email"];
const COR_ERRO = "#b3261e";

function validarCampo(campo: Campo, valor: string): string | undefined {
  switch (campo) {
    case "nome":
      return valor.trim() ? undefined : "Informe o nome do cliente.";
    case "cpf":
      return valor.replace(/\D/g, "").length === 11
        ? undefined
        : "Informe os 11 dígitos do CPF. Ex.: 123.456.789-09";
    case "email":
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor.trim())
        ? undefined
        : "Informe um e-mail válido. Ex.: nome@empresa.com.br";
  }
}

function validar(dados: Cliente): Erros {
  const erros: Erros = {};
  for (const campo of ORDEM_CAMPOS) {
    const msg = validarCampo(campo, dados[campo]);
    if (msg) erros[campo] = msg;
  }
  return erros;
}

export function CadastroCliente({ onSalvar }: { onSalvar: (c: Cliente) => Promise<void> }) {
  const [dados, setDados] = useState<Cliente>({ nome: "", cpf: "", email: "" });
  const [erros, setErros] = useState<Erros>({});
  const [erroEnvio, setErroEnvio] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [enviando, setEnviando] = useState(false);
  const refs = {
    nome: useRef<HTMLInputElement>(null),
    cpf: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
  };

  function alterar(campo: Campo, valor: string) {
    setDados((d) => ({ ...d, [campo]: valor }));
    setSucesso("");
    // Ao digitar, só limpa um erro já mostrado; não acusa erro no meio da digitação.
    if (erros[campo] && !validarCampo(campo, valor)) {
      setErros((e) => ({ ...e, [campo]: undefined }));
    }
  }

  function aoSair(campo: Campo) {
    // No blur, valida formato apenas se a pessoa já digitou algo.
    if (!dados[campo]) return;
    setErros((e) => ({ ...e, [campo]: validarCampo(campo, dados[campo]) }));
  }

  async function salvar(ev: React.FormEvent) {
    ev.preventDefault();
    if (enviando) return;
    setErroEnvio("");
    setSucesso("");

    const novosErros = validar(dados);
    setErros(novosErros);
    const primeiro = ORDEM_CAMPOS.find((c) => novosErros[c]);
    if (primeiro) {
      refs[primeiro].current?.focus();
      return;
    }

    setEnviando(true);
    try {
      await onSalvar({ ...dados, nome: dados.nome.trim(), email: dados.email.trim() });
      setSucesso(`Cliente ${dados.nome.trim()} cadastrado.`);
      setDados({ nome: "", cpf: "", email: "" });
    } catch (err) {
      // Detalhe técnico fica no console para suporte; a pessoa vê o que fazer.
      console.error("Falha ao salvar cliente", err);
      setErroEnvio(
        "Não foi possível salvar o cliente. Os dados digitados foram mantidos. Confira a conexão e tente de novo; se o problema continuar, avise o suporte."
      );
    } finally {
      setEnviando(false);
    }
  }

  function propsCampo(campo: Campo, dicaId?: string) {
    const erroId = `cliente-${campo}-erro`;
    const descritores = [erros[campo] ? erroId : undefined, dicaId].filter(Boolean).join(" ");
    return {
      id: `cliente-${campo}`,
      name: campo,
      ref: refs[campo],
      value: dados[campo],
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => alterar(campo, e.target.value),
      onBlur: () => aoSair(campo),
      "aria-invalid": erros[campo] ? true : undefined,
      "aria-describedby": descritores || undefined,
      style: erros[campo] ? { borderColor: COR_ERRO } : undefined,
    };
  }

  function mensagemErro(campo: Campo) {
    return erros[campo] ? (
      <p id={`cliente-${campo}-erro`} className="campo-erro" style={{ color: COR_ERRO, margin: "4px 0 0" }}>
        {erros[campo]}
      </p>
    ) : null;
  }

  return (
    <form onSubmit={salvar} noValidate aria-busy={enviando || undefined}>
      {erroEnvio && (
        <div role="alert" className="form-erro-envio" style={{ color: COR_ERRO, border: `1px solid ${COR_ERRO}`, padding: 8, marginBottom: 12 }}>
          {erroEnvio}
        </div>
      )}

      <div>
        <label htmlFor="cliente-nome">Nome</label>
        <input {...propsCampo("nome")} type="text" autoComplete="name" />
        {mensagemErro("nome")}
      </div>

      <div>
        <label htmlFor="cliente-cpf">CPF</label>
        <input {...propsCampo("cpf", "cliente-cpf-dica")} type="text" inputMode="numeric" autoComplete="off" />
        <p id="cliente-cpf-dica" className="campo-dica" style={{ margin: "4px 0 0" }}>
          Com ou sem pontuação.
        </p>
        {mensagemErro("cpf")}
      </div>

      <div>
        <label htmlFor="cliente-email">E-mail</label>
        <input {...propsCampo("email")} type="email" autoComplete="email" />
        {mensagemErro("email")}
      </div>

      <button type="submit" disabled={enviando}>
        {enviando ? "Salvando…" : "Salvar cliente"}
      </button>

      <p role="status" aria-live="polite" className="form-sucesso">
        {sucesso}
      </p>
    </form>
  );
}
