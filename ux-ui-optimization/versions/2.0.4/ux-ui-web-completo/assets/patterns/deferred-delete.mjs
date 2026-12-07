// Exclusão lógica com desfazer. Adaptador atômico ou resultado por ID.
// void = sucesso integral (somente adaptador com contrato atômico); número = contagem integral;
// { confirmedIds: [...] } = confirmação por item. Erro/contagem parcial exige reconciliação.
// O servidor deve validar operationId/versão, permissão, tenant e idempotência.
// Expurgo não é acionado pelo relógio por padrão; retenção é política separada.
export function createDeferredDelete({
  store, windowMs = 6000, allowImmediatePurge = false,
  onChange = () => {}, onError = () => {},
  clock = { now: () => Date.now(), setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: t => clearTimeout(t) },
  newOperationId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
}) {
  if (!Number.isFinite(windowMs) || windowMs <= 0) throw new RangeError("windowMs inválido");
  let seq = 0, batch = null, queue = Promise.resolve();
  const pending = new Set();
  const enqueue = fn => { const p = queue.then(fn); queue = p.catch(() => {}); return p; };
  const remaining = () => !batch ? 0 : batch.paused ? batch.remainingMs : Math.max(0, batch.deadline - clock.now());
  const snapshot = () => ({ pendingIds: new Set(pending), batch: batch && {
    id: batch.id, ids: [...batch.ids], remainingMs: remaining(), paused: batch.paused,
  }});
  const emit = () => onChange(snapshot());
  const error = (e, op, ids, confirmedIds = []) => onError(e, {op, ids, confirmedIds, requiresReconcile: true});
  const context = b => ({operationId: b.operationId});
  function confirmed(result, ids) {
    if (result === undefined || result === ids.length) return [...ids];
    if (result && Array.isArray(result.confirmedIds)) {
      const got = result.confirmedIds;
      if (new Set(got).size !== got.length || got.some(id => !ids.includes(id))) throw new Error("confirmação por ID inválida");
      return got;
    }
    throw new Error("confirmação parcial ou desconhecida; reconcilie no armazenamento");
  }
  function arm(b) {
    clock.clearTimeout(b.timer);
    const generation = ++b.generation;
    b.timer = clock.setTimeout(() => {
      if (batch === b && !b.paused && generation === b.generation) void closeBatch(b.id);
    }, Math.max(0, b.deadline - clock.now()));
  }
  function detach(b) {
    clock.clearTimeout(b.timer); ++b.generation;
    if (batch === b) batch = null;
    emit();
  }
  function release(b) { for (const id of b.ids) pending.delete(id); b.confirmed.clear(); emit(); }
  async function closeBatch(batchId) {
    const b = batch;
    if (!b || b.id !== batchId) return;
    detach(b);
    // Mesmo após vencer o prazo, mantenha IDs reservados até as operações em voo terminarem.
    return enqueue(async () => {
      const ids = [...b.confirmed];
      try {
        // Somente adaptador explicitamente autorizado, com versão/operationId e purga atômica.
        if (allowImmediatePurge && store.purge && ids.length && !b.uncertain) await store.purge(ids, context(b));
      } catch (e) { error(e, "purge", ids); }
      finally { release(b); }
    });
  }
  async function remove(ids) {
    ids = [...new Set(ids)].filter(id => !pending.has(id));
    if (!ids.length) return batch && batch.id;
    if (batch && !batch.paused && remaining() === 0) void closeBatch(batch.id);
    if (!batch) batch = {id: ++seq, operationId: newOperationId(), ids: new Set(), confirmed: new Set(), uncertain: false,
      deadline: 0, remainingMs: windowMs, paused: false, timer: null, generation: 0};
    const b = batch;
    for (const id of ids) { pending.add(id); b.ids.add(id); }
    b.deadline = clock.now() + windowMs; b.remainingMs = windowMs;
    if (!b.paused) arm(b);
    // Enfileire antes de notificar observadores: undo síncrono também respeita a ordem.
    const task = enqueue(async () => {
      let got = [];
      try {
        got = confirmed(await store.softDelete(ids, context(b)), ids);
        for (const id of got) b.confirmed.add(id);
        if (got.length !== ids.length) throw new Error("exclusão parcial");
      } catch (e) {
        b.uncertain = true;
        // Não restaure/expurgue IDs sem confirmação. Consulte o estado real (pode ter aplicado antes da falha de rede).
        for (const id of ids) if (!b.confirmed.has(id)) { b.ids.delete(id); pending.delete(id); }
        if (batch === b && b.ids.size === 0) detach(b);
        emit(); error(e, "softDelete", ids, got);
      }
    });
    emit(); await task; return b.id;
  }
  async function undo(batchId = batch && batch.id) {
    const b = batch;
    if (!b || b.id !== batchId) return false;
    if (!b.paused && remaining() === 0) { await closeBatch(b.id); return false; }
    // Enfileire antes de emitir; o conjunto de confirmações só é lido após softDelete.
    const task = enqueue(async () => {
      const ids = [...b.confirmed]; let got = [];
      try {
        if (!ids.length) throw new Error("nenhuma exclusão confirmada para restaurar");
        got = confirmed(await store.restore(ids, context(b)), ids);
        if (got.length !== ids.length || b.uncertain) throw new Error("restauração parcial ou exclusão não confirmada");
        return true;
      } catch (e) { error(e, "restore", ids, got); return false; }
      finally { release(b); }
    });
    detach(b); return task;
  }
  function pause() {
    if (!batch || batch.paused) return;
    batch.remainingMs = remaining(); batch.paused = true; ++batch.generation;
    clock.clearTimeout(batch.timer); emit();
  }
  function resume({ minMs = 1000 } = {}) {
    if (!batch || !batch.paused) return;
    batch.paused = false; batch.deadline = clock.now() + Math.max(batch.remainingMs, minMs); arm(batch); emit();
  }
  return {remove, undo, pause, resume, commitNow: () => batch ? closeBatch(batch.id) : undefined,
    state: snapshot, isPending: id => pending.has(id)};
}

// Adaptador demonstrativo. Todo escritor deve usar o MESMO lock, inclusive criação/edição/migração.
// Navegadores sem Web Locks: falha fechada, a menos que o chamador garanta um único escritor.
// Para produção multiusuário: transações/versionamento do servidor ou IndexedDB transacional.
export function localStorageStore(key, { storage = globalThis.localStorage, now = () => Date.now(),
  retentionMs = 7 * 864e5, locks = globalThis.navigator?.locks, singleWriter = false } = {}) {
  if (!Number.isFinite(retentionMs) || retentionMs <= 0) throw new RangeError("retenção inválida");
  const validate = rows => {
    if (!Array.isArray(rows) || rows.some(x => !x || x.id == null) || new Set(rows.map(x => x.id)).size !== rows.length)
      throw new Error("armazenamento inválido; não sobrescrever");
    return rows;
  };
  const read = () => validate(JSON.parse(storage.getItem(key) ?? "[]"));
  const mutate = fn => {
    const run = () => { const [rows, result] = fn(read()); storage.setItem(key, JSON.stringify(validate(rows))); return result; };
    if (locks?.request) return locks.request(`ux-ui-storage:${key}`, run);
    if (singleWriter) return run();
    throw new Error("Web Locks indisponível: utilize transação ou garanta escritor único");
  };
  const mark = (ids, value, operationId) => mutate(rows => {
    if (!operationId) throw new Error("operationId obrigatório");
    const confirmedIds = [];
    const next = rows.map(it => {
      if (!ids.includes(it.id)) return it;
      if (value !== null && it.deletedAt == null) { confirmedIds.push(it.id); return {...it, deletedAt: value, deleteOperationId: operationId}; }
      if (value !== null && it.deletedAt != null && it.deleteOperationId === operationId) confirmedIds.push(it.id);
      if (value === null && it.deletedAt != null && it.deleteOperationId === operationId) {
        confirmedIds.push(it.id); return {...it, deletedAt: null, deleteOperationId: null};
      }
      return it;
    });
    return [next, {confirmedIds}];
  });
  return { all: read, visible: () => read().filter(it => it.deletedAt == null), mutate,
    softDelete: (ids, {operationId} = {}) => mark(ids, now(), operationId),
    restore: (ids, {operationId} = {}) => mark(ids, null, operationId),
    // Sem purge imediato. Expurgo explícito, fora do aviso, somente após política de retenção e autorização.
    purgeExpired: () => mutate(rows => [rows.filter(it => it.deletedAt == null || it.deletedAt > now() - retentionMs), undefined]),
  };
}
