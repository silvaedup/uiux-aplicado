// deferred-delete.mjs — exclusão com "Desfazer" sem perda de dados.
// Sem dependências. Testado em tests/deferred-delete.test.mjs.
//
// PRINCÍPIOS (ver references/usability/destructive-actions.md)
// 1. Identidade estável: tudo é por `id`, nunca por posição no array.
// 2. A exclusão é LÓGICA e PERSISTIDA na hora (tombstone / soft delete no servidor).
//    Fechar a aba, travar o navegador ou perder a rede não perde nem "ressuscita" nada:
//    o estado salvo já diz "excluído, ainda recuperável". Não dependemos de
//    pagehide/beforeunload/fetch keepalive para concluir nada.
// 3. Um único relógio: o prazo de "Desfazer" pertence ao controlador. A interface
//    pausa e retoma ESTE prazo; pausar o aviso nunca deixa a remoção definitiva
//    acontecer antes do que a pessoa vê. pause() é idempotente.
// 4. Lotes: exclusões feitas enquanto o aviso está aberto entram no mesmo lote;
//    "Desfazer" restaura o lote inteiro. Restaurar é idempotente.
// 5. A remoção definitiva (purge) é separada e pode nem existir na interface
//    (o servidor pode reter na lixeira por N dias).
//
// ADAPTADOR (store) — você implementa conforme o armazenamento:
//   softDelete(ids)  -> Promise|void   marca como excluído (ex.: deletedAt = agora)
//   restore(ids)     -> Promise|void|number  desmarca; se devolver número, 0 = nada restaurado (undo falha)
//   purge(ids)       -> Promise|void   remove definitivamente (opcional; servidor pode reter).
//                       Só é chamado com ids cujo softDelete foi CONFIRMADO; o adaptador deve, além
//                       disso, só remover o que estiver marcado como excluído.
// Erros do adaptador são repassados a onError e o estado visual é revertido.

export function createDeferredDelete({
  store,
  windowMs = 6000,
  onChange = () => {},       // (estado) => re-render: { pendingIds:Set, batch:{id,ids,remainingMs,paused}|null }
  onError = () => {},        // (erro, {op, ids})
  clock = { now: () => Date.now(), setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: (t) => clearTimeout(t) },
}) {
  let seq = 0;
  let batch = null;          // lote aberto (com aviso visível)
  // Operações do adaptador são SERIALIZADAS: "Desfazer" clicado enquanto o softDelete
  // ainda está em voo só envia restore depois que ele termina (evita chegada fora de ordem).
  let queue = Promise.resolve();
  const enqueue = (fn) => { const p = queue.then(fn); queue = p.catch(() => {}); return p; };
  const pending = new Set(); // ids escondidos aguardando prazo ou operação em curso
  const persisted = new Set(); // ids cujo softDelete foi confirmado (únicos que podem ser expurgados)

  const snapshot = () => ({
    pendingIds: new Set(pending),
    batch: batch && { id: batch.id, ids: [...batch.ids], remainingMs: remaining(), paused: batch.paused },
  });
  const emit = () => onChange(snapshot());

  function remaining() {
    if (!batch) return 0;
    if (batch.paused) return batch.remainingMs;
    return Math.max(0, batch.deadline - clock.now());
  }
  function arm() {
    clock.clearTimeout(batch.timer);
    batch.timer = clock.setTimeout(() => closeBatch(batch.id), Math.max(0, batch.deadline - clock.now()));
  }

  async function closeBatch(batchId) {
    if (!batch || batch.id !== batchId) return;
    const ids = [...batch.ids];
    clock.clearTimeout(batch.timer);
    batch = null;
    ids.forEach((id) => pending.delete(id));
    emit();
    if (store.purge) {
      // A fila é serial: quando esta função roda, todo softDelete anterior já terminou.
      // Expurga só o que foi confirmado (revisão adversarial #1: softDelete lento que falha
      // depois do prazo não pode virar exclusão definitiva).
      let ok = [];
      try {
        await enqueue(() => {
          ok = ids.filter((id) => persisted.has(id));
          return ok.length ? store.purge(ok) : undefined;
        });
        ok.forEach((id) => persisted.delete(id));
      } catch (e) { onError(e, { op: "purge", ids: ok }); } // continua excluído logicamente: nada se perde
    }
  }

  async function remove(ids) {
    ids = [...new Set(ids)].filter((id) => !pending.has(id)); // duplo clique / repetição: idempotente
    if (!ids.length) return batch && batch.id;
    ids.forEach((id) => pending.add(id));
    if (batch) {
      ids.forEach((id) => batch.ids.add(id));
      // novo item no lote: o prazo recomeça para o lote todo (a pessoa acabou de agir)
      batch.deadline = clock.now() + windowMs; batch.remainingMs = windowMs;
      if (!batch.paused) arm();
    } else {
      batch = { id: ++seq, ids: new Set(ids), deadline: clock.now() + windowMs, remainingMs: windowMs, paused: false, timer: null };
      arm();
    }
    const batchId = batch.id;
    emit();
    try {
      await enqueue(() => store.softDelete(ids));
      ids.forEach((id) => persisted.add(id));
    } catch (e) {
      // falhou ao persistir: o item volta a aparecer e a pessoa é avisada
      ids.forEach((id) => { pending.delete(id); batch && batch.ids.delete(id); });
      if (batch && batch.ids.size === 0) { clock.clearTimeout(batch.timer); batch = null; }
      emit();
      onError(e, { op: "softDelete", ids });
    }
    return batchId;
  }

  async function undo(batchId = batch && batch.id) {
    if (!batch || batch.id !== batchId) return false; // já fechado: idempotente
    const ids = [...batch.ids];
    clock.clearTimeout(batch.timer);
    batch = null;
    try {
      const n = await enqueue(() => store.restore(ids));
      if (typeof n === "number" && n === 0) throw new Error("nada foi restaurado (item já removido definitivamente?)");
      ids.forEach((id) => { pending.delete(id); persisted.delete(id); });
      emit();
      return true;
    } catch (e) {
      // não conseguiu restaurar: continua excluído (logicamente) e a pessoa é avisada
      ids.forEach((id) => pending.delete(id));
      emit();
      onError(e, { op: "restore", ids });
      return false;
    }
  }

  function pause() {
    if (!batch || batch.paused) return; // idempotente: mouseenter + focusin não descontam duas vezes
    batch.remainingMs = remaining();
    batch.paused = true;
    clock.clearTimeout(batch.timer);
    emit();
  }
  function resume({ minMs = 1000 } = {}) {
    if (!batch || !batch.paused) return;
    batch.paused = false;
    batch.deadline = clock.now() + Math.max(batch.remainingMs, minMs);
    arm();
    emit();
  }
  // Fecha o lote agora (ex.: pessoa fechou o aviso, logout). Não depende do evento de saída da página.
  function commitNow() { if (batch) return closeBatch(batch.id); }

  return { remove, undo, pause, resume, commitNow, state: snapshot, isPending: (id) => pending.has(id) };
}

// Adaptador para localStorage com tombstones. A lista visível filtra deletedAt.
// purgeExpired() (ex.: na carga da página) remove só lápides mais antigas que retentionMs.
// Remover todas apagaria o que outra aba aberta ainda pode desfazer (revisão adversarial #2).
export function localStorageStore(key, { storage = globalThis.localStorage, now = () => Date.now(), retentionMs = 7 * 24 * 3600 * 1000 } = {}) {
  const read = () => JSON.parse(storage.getItem(key) || "[]");
  const write = (items) => storage.setItem(key, JSON.stringify(items));
  const mark = (ids, value) => {
    let n = 0;
    write(read().map((it) => (ids.includes(it.id) && (value == null ? it.deletedAt != null : true) ? (n++, { ...it, deletedAt: value }) : it)));
    return n; // quantos registros foram afetados
  };
  return {
    all: read,
    visible: () => read().filter((it) => it.deletedAt == null),
    softDelete: (ids) => mark(ids, now()),
    restore: (ids) => mark(ids, null),
    purge: (ids) => write(read().filter((it) => !(ids.includes(it.id) && it.deletedAt != null))),
    purgeExpired: () => write(read().filter((it) => it.deletedAt == null || it.deletedAt > now() - retentionMs)),
  };
}
