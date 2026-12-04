import { useRef, useState } from "react";

type Cliente = { nome: string; cpf: string; email: string };
type Campo = keyof Cliente;
type Erros = Partial<Record<Campo, string>>;

const ORDEM_CAMPOS: Campo[] = ["nome", "cpf", "email"];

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

export function validarCliente({ nome, cpf, email }: Cliente): Erros {
  const erros: Erros = {};
  if (!nome.trim()) erros.nome = "Informe o nome do cliente.";
  const digitos = cpf.replace(/\D/g, "");
  if (!digitos) erros.cpf = "Informe o CPF do cliente.";
  else if (digitos.length !== 11) erros.cpf = `O CPF tem 11 dígitos; foram digitados ${digitos.length}. Ex.: 123.456.789-09`;
  else if (!cpfValido(digitos)) erros.cpf = "Este CPF não existe. Confira os números com o cliente.";
  if (!email.trim()) erros.email = "Informe o e-mail do cliente.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) erros.email = "E-mail incompleto. Ex.: nome@empresa.com.br";
  return erros;
}

const estiloErro = { color: "#b00020", margin: "4px 0 0" } as const;
const estiloDica = { color: "#555", margin: "4px 0 0" } as const;

export function CadastroCliente({ onSalvar }: { onSalvar: (c: Cliente) => Promise<void> }) {
  const [valores, setValores] = useState<Cliente>({ nome: "", cpf: "", email: "" });
  const [erros, setErros] = useState<Erros>({});
  const [erroEnvio, setErroEnvio] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [enviando, setEnviando] = useState(false);

  const refs = {
    nome: useRef<HTMLInputElement>(null),
    cpf: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
  };
  const refResumo = useRef<HTMLDivElement>(null);

  function alterar(campo: Campo, valor: string) {
    setValores((v) => ({ ...v, [campo]: valor }));
    setSucesso("");
    // Ao digitar, só limpa um erro que já estava visível.
    if (erros[campo]) setErros((e) => ({ ...e, [campo]: undefined }));
  }

  function validarAoSair(campo: Campo) {
    // No blur, valida formato apenas se a pessoa digitou algo.
    if (!valores[campo].trim()) return;
    const erro = validarCliente(valores)[campo];
    setErros((e) => ({ ...e, [campo]: erro }));
  }

  async function salvar(ev: React.FormEvent) {
    ev.preventDefault();
    if (enviando) return;
    setErroEnvio("");
    setSucesso("");

    const novosErros = validarCliente(valores);
    setErros(novosErros);
    const primeiro = ORDEM_CAMPOS.find((c) => novosErros[c]);
    if (primeiro) {
      refs[primeiro].current?.focus();
      return;
    }

    setEnviando(true);
    try {
      await onSalvar({
        nome: valores.nome.trim(),
        cpf: valores.cpf, // mesmo formato de antes, para não mudar o contrato com o backend
        email: valores.email.trim(),
      });
      setSucesso(`Cliente ${valores.nome.trim()} cadastrado.`);
      setValores({ nome: "", cpf: "", email: "" });
      refs.nome.current?.focus();
    } catch (err) {
      console.error("Falha ao salvar cliente", err);
      setErroEnvio("Não foi possível salvar o cliente. Os dados digitados foram mantidos; confira a conexão e clique em \"Salvar cliente\" de novo. Se continuar, avise o suporte.");
      // Foca a mensagem para ser lida (inclusive por leitor de tela).
      requestAnimationFrame(() => refResumo.current?.focus());
    } finally {
      setEnviando(false);
    }
  }

  const camposComErro = ORDEM_CAMPOS.filter((c) => erros[c]);
  const rotulos: Record<Campo, string> = { nome: "Nome", cpf: "CPF", email: "E-mail" };

  function propsCampo(campo: Campo, dica?: string) {
    const idErro = `cliente-${campo}-erro`;
    const idDica = `cliente-${campo}-dica`;
    const descritoPor = [dica ? idDica : null, erros[campo] ? idErro : null].filter(Boolean).join(" ") || undefined;
    return {
      id: `cliente-${campo}`,
      name: campo,
      ref: refs[campo],
      value: valores[campo],
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => alterar(campo, e.target.value),
      onBlur: () => validarAoSair(campo),
      "aria-invalid": erros[campo] ? true : undefined,
      "aria-describedby": descritoPor,
    };
  }

  function mensagens(campo: Campo, dica?: string) {
    return (
      <>
        {dica && <p id={`cliente-${campo}-dica`} style={estiloDica}>{dica}</p>}
        {erros[campo] && <p id={`cliente-${campo}-erro`} style={estiloErro}>{erros[campo]}</p>}
      </>
    );
  }

  return (
    <form onSubmit={salvar} noValidate aria-busy={enviando}>
      <div ref={refResumo} tabIndex={-1} role="alert">
        {erroEnvio && <p style={estiloErro}>{erroEnvio}</p>}
        {camposComErro.length > 1 && (
          <p style={estiloErro}>
            Corrija {camposComErro.length} campos: {camposComErro.map((c) => rotulos[c]).join(", ")}.
          </p>
        )}
      </div>

      <div>
        <label htmlFor="cliente-nome">Nome</label>
        <input {...propsCampo("nome")} autoComplete="name" />
        {mensagens("nome")}
      </div>

      <div>
        <label htmlFor="cliente-cpf">CPF</label>
        <input {...propsCampo("cpf", "Com ou sem pontuação.")} inputMode="numeric" autoComplete="off" />
        {mensagens("cpf", "Com ou sem pontuação.")}
      </div>

      <div>
        <label htmlFor="cliente-email">E-mail</label>
        <input {...propsCampo("email")} type="email" autoComplete="email" />
        {mensagens("email")}
      </div>

      <button type="submit" disabled={enviando}>
        {enviando ? "Salvando…" : "Salvar cliente"}
      </button>

      <p role="status" aria-live="polite">{sucesso}</p>
    </form>
  );
}
