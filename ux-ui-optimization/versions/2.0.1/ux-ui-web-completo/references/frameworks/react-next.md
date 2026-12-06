# React e Next.js

Use o que o projeto já tem: React Hook Form/Formik, Zod/Yup, Sonner/react-hot-toast, Radix/shadcn/React Aria/MUI, TanStack Query/SWR. Corrija dentro dessas bibliotecas; não adicione outra.

## Erro de campo (estado existente, sem biblioteca)
```tsx
type Erros = Partial<Record<"nome" | "cpf" | "email", string>>;
const [erros, setErros] = useState<Erros>({});
const refs = { nome: useRef<HTMLInputElement>(null), cpf: useRef<HTMLInputElement>(null), email: useRef<HTMLInputElement>(null) };

function validar(): Erros {
  const e: Erros = {};
  if (!nome.trim()) e.nome = "Informe o nome completo.";
  if (cpf.replace(/\D/g, "").length !== 11) e.cpf = "Informe os 11 dígitos do CPF. Ex.: 123.456.789-09";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = "Informe um e-mail válido. Ex.: nome@empresa.com.br";
  return e;
}
async function salvar(ev: React.FormEvent) {
  ev.preventDefault();
  const e = validar(); setErros(e);
  const primeiro = (Object.keys(e) as (keyof Erros)[])[0];
  if (primeiro) { refs[primeiro].current?.focus(); return; }   // foco no 1º inválido
  setEnviando(true);
  try { await onSalvar({ nome, cpf, email }); setStatus("Cliente salvo."); }
  catch { setErroGeral("Não foi possível salvar. Confira a conexão e tente de novo."); }
  finally { setEnviando(false); }
}
// Campo:
<label htmlFor="cpf">CPF</label>
<input id="cpf" ref={refs.cpf} inputMode="numeric" autoComplete="off" value={cpf}
  onChange={(e) => { setCpf(e.target.value); if (erros.cpf) setErros({ ...erros, cpf: undefined }); }}
  aria-invalid={erros.cpf ? true : undefined} aria-describedby={erros.cpf ? "cpf-erro" : "cpf-dica"} />
{erros.cpf ? <p id="cpf-erro" className="form-err">{erros.cpf}</p> : <p id="cpf-dica">Só números ou com pontuação.</p>}
```
- O foco é chamado depois de validar; não precisa de `useEffect` porque o elemento já existe. Se o campo só aparece depois do render, use `flushSync` ou foque num `useEffect` que depende do erro.
- `role="alert"` em cada erro de campo gera vários anúncios simultâneos; com foco no campo e `aria-describedby`, o leitor lê o erro. Use um resumo com `role="alert"` quando houver vários erros.
- React Hook Form: `setFocus(campo)`, `errors[campo]?.message`, `aria-invalid={!!errors.campo}`; `shouldFocusError` já foca o primeiro.
- Nunca `alert()` para erro de validação; nunca mostre `String(err)` para a pessoa.

## Exclusão com desfazer
Use `assets/patterns/deferred-delete.mjs` dentro de um hook (`useRef` para a instância, `onChange` atualiza estado). Filtre a lista por `pendingIds`; chaves de lista são o `id` (nunca o índice). Com TanStack Query: `onMutate` salva o snapshot, `onError` reverte, `onSettled` invalida.

## Toast
Provider no topo renderiza sempre `<div role="status" aria-live="polite">`. Sonner e similares já fazem isso; confira `aria-live` e pausa em hover/foco.

## Next.js
- App Router: Server Components buscam dados; erro por segmento com `error.tsx`, carregamento com `loading.tsx`, vazio com `not-found.tsx`.
- Server Actions: valide no servidor (Zod) e devolva erros por campo; `useActionState` para mostrar; revalide caminhos depois de mutar.
- `next/image` com `width`/`height`/`sizes`; `priority` só na imagem principal; `next/font` para evitar CLS.
- Troca de rota: anuncie a página (foco no `h1` ou região `aria-live`); Next já anuncia o título por padrão no App Router — confira.
- Não leia `window`/data local durante render do servidor (diferença de hidratação).

## Composição
Evite componente com muitas props booleanas (`<Botao primario grande perigo />`); prefira `variant` explícito ou componentes compostos. Estado no lugar mais baixo possível; derive em vez de duplicar; `key` estável.

## Performance
`React.memo`/`useMemo` só depois de medir com o Profiler; listas grandes com virtualização; Suspense para dividir carregamento; evite contextos que mudam a cada tecla.
