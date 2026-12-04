import { useRef, useState } from "react";

type Cliente = { nome: string; cpf: string; email: string };
type Campo = keyof Cliente;
type Erros = Partial<Record<Campo, string>>;

const CAMPOS: Campo[] = ["nome", "cpf", "email"];

/** Confere tamanho e dígitos verificadores do CPF. Aceita com ou sem pontuação. */
export function cpfValido(valor: string): boolean {
  const d = valor.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

export function validarCliente(c: Cliente): Erros {
  const erros: Erros = {};
  if (!c.nome.trim()) erros.nome = "Informe o nome do cliente.";

  const digitos = c.cpf.replace(/\D/g, "");
  if (!digitos) erros.cpf = "Informe o CPF.";
  else if (digitos.length !== 11) erros.cpf = `O CPF tem 11 números; foram digitados ${digitos.length}.`;
  else if (!cpfValido(digitos)) erros.cpf = "CPF inválido. Confira os números com o documento do cliente.";

  const email = c.email.trim();
  if (!email) erros.email = "Informe o e-mail.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) erros.email = "E-mail incompleto. Use o formato nome@exemplo.com.";

  return erros;
}

export function CadastroCliente({ onSalvar }: { onSalvar: (c: Cliente) => Promise<void> }) {
  const [valores, setValores] = useState<Cliente>({ nome: "", cpf: "", email: "" });
  const [erros, setErros] = useState<Erros>({});
  const [erroEnvio, setErroEnvio] = useState<{ detalhe: string } | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [sucesso, setSucesso] = useState(false);
  const refs = {
    nome: useRef<HTMLInputElement>(null),
    cpf: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
  };

  function alterar(campo: Campo, valor: string) {
    setValores((v) => ({ ...v, [campo]: valor }));
    // Some o erro do campo assim que a pessoa começa a corrigir.
    if (erros[campo]) setErros(({ [campo]: _, ...resto }) => resto);
    setSucesso(false);
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (salvando) return;
    setErroEnvio(null);
    setSucesso(false);

    const encontrados = validarCliente(valores);
    setErros(encontrados);
    const primeiro = CAMPOS.find((c) => encontrados[c]);
    if (primeiro) {
      refs[primeiro].current?.focus();
      return;
    }

    setSalvando(true);
    try {
      await onSalvar({ nome: valores.nome.trim(), cpf: valores.cpf.trim(), email: valores.email.trim() });
      setValores({ nome: "", cpf: "", email: "" });
      setSucesso(true);
      refs.nome.current?.focus();
    } catch (err) {
      console.error("Falha ao salvar cliente", err);
      setErroEnvio({ detalhe: err instanceof Error ? err.message : String(err) });
    } finally {
      setSalvando(false);
    }
  }

  function campo(id: Campo, rotulo: string, props: React.InputHTMLAttributes<HTMLInputElement>, dica?: string) {
    const erro = erros[id];
    const descricao = erro ? `${id}-erro` : dica ? `${id}-dica` : undefined;
    return (
      <div className="campo">
        <label htmlFor={id}>{rotulo}</label>
        <input
          id={id}
          name={id}
          ref={refs[id]}
          value={valores[id]}
          onChange={(e) => alterar(id, e.target.value)}
          aria-invalid={erro ? true : undefined}
          aria-describedby={descricao}
          {...props}
        />
        {erro ? (
          <p id={`${id}-erro`} className="form-err">{erro}</p>
        ) : dica ? (
          <p id={`${id}-dica`} className="dica">{dica}</p>
        ) : null}
      </div>
    );
  }

  return (
    <form onSubmit={salvar} noValidate aria-busy={salvando}>
      {campo("nome", "Nome completo", { autoComplete: "name" })}
      {campo("cpf", "CPF", { inputMode: "numeric", autoComplete: "off" }, "Só números ou com pontos, ex.: 123.456.789-09")}
      {campo("email", "E-mail", { type: "email", autoComplete: "email" })}

      {erroEnvio && (
        <div className="form-err" role="alert">
          <p>
            Não foi possível salvar o cadastro. Os dados digitados continuam no formulário; confira a conexão e clique
            em "Cadastrar cliente" de novo. Se continuar, chame o suporte.
          </p>
          <details>
            <summary>Detalhes para o suporte</summary>
            <code>{erroEnvio.detalhe}</code>
          </details>
        </div>
      )}

      {/* Região sempre presente para leitores de tela anunciarem a confirmação. */}
      <p role="status" className="form-ok">{sucesso ? "Cliente cadastrado." : ""}</p>

      <button type="submit" disabled={salvando}>
        {salvando ? "Salvando…" : "Cadastrar cliente"}
      </button>
    </form>
  );
}
