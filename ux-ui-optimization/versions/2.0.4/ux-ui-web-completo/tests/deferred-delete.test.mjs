// node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { createDeferredDelete, localStorageStore } from "../assets/patterns/deferred-delete.mjs";

// Relógio falso determinístico
function fakeClock() {
  let t = 0, id = 0;
  const timers = new Map();
  return {
    now: () => t,
    setTimeout: (f, ms) => { timers.set(++id, { at: t + ms, f }); return id; },
    clearTimeout: (h) => timers.delete(h),
    async advance(ms) {
      const end = t + ms;
      for (;;) {
        const next = [...timers.entries()].filter(([, v]) => v.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        t = next[1].at; timers.delete(next[0]); next[1].f();
        await flush();
      }
      t = end; await flush();
    },
  };
}
const flush = async () => { for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 2)); };

// "Servidor" em memória com latência controlável e registro de chegada
function fakeServer(ids) {
  const rows = new Map(ids.map((id) => [id, { id, deletedAt: null, purged: false }]));
  const log = [];
  let fail = new Set();
  let latency = { softDelete: 0, restore: 0, purge: 0 };
  const op = (name, fn) => async (list) => {
    await new Promise((r) => setTimeout(r, latency[name]));
    if (fail.has(name)) throw new Error(`${name} falhou (rede)`);
    log.push([name, [...list]]);
    list.forEach(fn);
  };
  return {
    rows, log,
    setFail: (names) => { fail = new Set(names); },
    setLatency: (l) => { latency = { ...latency, ...l }; },
    store: {
      softDelete: op("softDelete", (id) => { rows.get(id).deletedAt = 1; }),
      restore: op("restore", (id) => { rows.get(id).deletedAt = null; }),
      purge: op("purge", (id) => { if (rows.get(id).deletedAt) rows.get(id).purged = true; }),
    },
    alive: () => [...rows.values()].filter((r) => !r.deletedAt).map((r) => r.id),
  };
}

test("exclusões consecutivas removem exatamente os itens clicados (regressão do bug de índice)", async () => {
  const clock = fakeClock(); const srv = fakeServer(["A", "B", "C"]);
  const dd = createDeferredDelete({ store: srv.store, allowImmediatePurge: true, clock });
  await dd.remove(["A"]);
  await dd.remove(["B"]);
  assert.deepEqual(srv.alive(), ["C"]);
  await clock.advance(6000);
  assert.deepEqual([...srv.rows.values()].filter((r) => r.purged).map((r) => r.id).sort(), ["A", "B"]);
  assert.equal(srv.rows.get("C").purged, false);
});

test("desfazer restaura o lote inteiro de exclusões consecutivas", async () => {
  const clock = fakeClock(); const srv = fakeServer(["A", "B", "C"]);
  const dd = createDeferredDelete({ store: srv.store, allowImmediatePurge: true, clock });
  await dd.remove(["A"]); await clock.advance(2000); await dd.remove(["C"]);
  assert.equal(await dd.undo(), true);
  assert.deepEqual(srv.alive(), ["A", "B", "C"]);
  await clock.advance(10000);
  assert.ok(![...srv.rows.values()].some((r) => r.purged));
});

test("exclusão simultânea de vários ids e ids duplicados é idempotente", async () => {
  const clock = fakeClock(); const srv = fakeServer(["A", "B"]);
  const dd = createDeferredDelete({ store: srv.store, allowImmediatePurge: true, clock });
  await Promise.all([dd.remove(["A", "A"]), dd.remove(["A"]), dd.remove(["B"])]);
  const softs = srv.log.filter(([n]) => n === "softDelete").flatMap(([, l]) => l);
  assert.deepEqual(softs.sort(), ["A", "B"], "cada id é enviado uma única vez");
});

test("desfazer duas vezes ou depois do prazo não faz nada (idempotente)", async () => {
  const clock = fakeClock(); const srv = fakeServer(["A"]);
  const dd = createDeferredDelete({ store: srv.store, allowImmediatePurge: true, clock });
  const b = await dd.remove(["A"]);
  await clock.advance(6000);
  assert.equal(await dd.undo(b), false);
  assert.equal(srv.rows.get("A").purged, true);
  const srv2 = fakeServer(["X"]); const dd2 = createDeferredDelete({ store: srv2.store, allowImmediatePurge: true, clock });
  const b2 = await dd2.remove(["X"]);
  assert.equal(await dd2.undo(b2), true);
  assert.equal(await dd2.undo(b2), false);
  assert.equal(srv2.log.filter(([n]) => n === "restore").length, 1);
});

test("pausa idempotente: mouseenter + focusin não encurtam o prazo; o prazo real acompanha a interface", async () => {
  const clock = fakeClock(); const srv = fakeServer(["A"]);
  const dd = createDeferredDelete({ store: srv.store, allowImmediatePurge: true, clock });
  await dd.remove(["A"]);
  await clock.advance(2000);
  dd.pause(); dd.pause(); // dois eventos
  assert.equal(dd.state().batch.remainingMs, 4000);
  await clock.advance(60000); // pausado por 1 minuto: nada pode ser removido de fato
  assert.equal(srv.rows.get("A").purged, false);
  dd.resume();
  await clock.advance(3999);
  assert.equal(srv.rows.get("A").purged, false);
  await clock.advance(1);
  assert.equal(srv.rows.get("A").purged, true);
});

test("resposta fora de ordem: desfazer durante softDelete lento não deixa o item apagado", async () => {
  const clock = fakeClock(); const srv = fakeServer(["A"]);
  srv.setLatency({ softDelete: 30, restore: 0 });
  const dd = createDeferredDelete({ store: srv.store, allowImmediatePurge: true, clock });
  const p = dd.remove(["A"]);       // ainda em voo
  const u = dd.undo();              // pessoa clica Desfazer imediatamente
  await Promise.all([p, u]);
  assert.deepEqual(srv.log.map(([n]) => n), ["softDelete", "restore"], "restore chega depois do softDelete");
  assert.deepEqual(srv.alive(), ["A"]);
});

test("falha de rede ao excluir: item volta a aparecer e a pessoa é avisada", async () => {
  const clock = fakeClock(); const srv = fakeServer(["A"]); srv.setFail(["softDelete"]);
  const erros = []; let estado;
  const dd = createDeferredDelete({ store: srv.store, allowImmediatePurge: true, clock, onError: (e, ctx) => erros.push(ctx.op), onChange: (s) => { estado = s; } });
  await dd.remove(["A"]);
  assert.deepEqual(erros, ["softDelete"]);
  assert.equal(estado.pendingIds.has("A"), false);
  assert.equal(estado.batch, null);
  assert.deepEqual(srv.alive(), ["A"]);
});

test("falha de rede ao desfazer: item continua excluído logicamente (recuperável), sem purge, e há aviso", async () => {
  const clock = fakeClock(); const srv = fakeServer(["A"]);
  const erros = [];
  const dd = createDeferredDelete({ store: srv.store, allowImmediatePurge: true, clock, onError: (e, ctx) => erros.push(ctx.op) });
  await dd.remove(["A"]); srv.setFail(["restore"]);
  assert.equal(await dd.undo(), false);
  assert.deepEqual(erros, ["restore"]);
  assert.equal(srv.rows.get("A").deletedAt, 1);
  assert.equal(srv.rows.get("A").purged, false, "não remove definitivamente o que a pessoa tentou desfazer");
});

test("falha no purge não perde nem ressuscita dados", async () => {
  const clock = fakeClock(); const srv = fakeServer(["A"]); srv.setFail(["purge"]);
  const erros = [];
  const dd = createDeferredDelete({ store: srv.store, allowImmediatePurge: true, clock, onError: (e, ctx) => erros.push(ctx.op) });
  await dd.remove(["A"]); await clock.advance(6000);
  assert.deepEqual(erros, ["purge"]);
  assert.deepEqual(srv.alive(), [], "segue excluído logicamente; um job do servidor pode concluir depois");
});

test("fechar a página durante o prazo: estado persistido já é consistente (localStorage)", async () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  storage.setItem("gastos", JSON.stringify([{ id: "a", desc: "A" }, { id: "b", desc: "B" }]));
  const clock = fakeClock();
  const store = localStorageStore("gastos", { storage, singleWriter: true, now: clock.now });
  const dd = createDeferredDelete({ store, clock });
  await dd.remove(["a"]);
  // página fecha aqui: nenhum evento de saída é executado
  const reaberto = localStorageStore("gastos", { storage, singleWriter: true });
  assert.deepEqual(reaberto.visible().map((g) => g.id), ["b"], "item excluído não ressuscita");
  assert.equal(reaberto.all().length, 2, "nada foi perdido antes do prazo");
  reaberto.purgeExpired();
  assert.deepEqual(reaberto.all().map((g) => g.id), ["b"]);
});

test("commitNow (logout, fechar o aviso) conclui sem depender de pagehide", async () => {
  const clock = fakeClock(); const srv = fakeServer(["A", "B"]);
  const dd = createDeferredDelete({ store: srv.store, allowImmediatePurge: true, clock });
  await dd.remove(["A"]); await dd.commitNow();
  assert.equal(srv.rows.get("A").purged, true);
  assert.equal(srv.rows.get("B").purged, false);
});

// --- Regressões encontradas na revisão adversarial (2026-12-04) ---

test("softDelete lento que falha depois do prazo NÃO é expurgado (revisão #1)", async () => {
  const log = []; const db = new Map([[1, { id: 1 }]]);
  const store = {
    softDelete: (ids) => new Promise((_, rej) => setTimeout(() => { log.push("soft-falhou"); rej(new Error("rede")); }, 80)),
    restore: async () => {},
    purge: async (ids) => { log.push("purge:" + ids.join(",")); ids.forEach((i) => db.delete(i)); },
  };
  const errors = [];
  const dd = createDeferredDelete({ store, allowImmediatePurge: true, windowMs: 30, onError: (e, ctx) => errors.push(ctx.op) });
  dd.remove([1]);
  await new Promise((r) => setTimeout(r, 200));
  assert.ok(errors.includes("softDelete"));
  assert.equal(db.has(1), true, "item cuja exclusão lógica falhou não pode ser apagado de vez: " + log.join(" "));
  assert.ok(!log.some((l) => l.startsWith("purge:1")));
});

// Várias abas: cada aba tem sua própria instância de store; o navegador serializa as gravações pelo
// mesmo nome de lock (Web Locks). Este mock reproduz isso: uma fila por nome, compartilhada entre as abas.
function sharedLocks() {
  const queues = new Map();
  return { request: (name, fn) => { const q = (queues.get(name) || Promise.resolve()).then(fn); queues.set(name, q.catch(() => {})); return q; } };
}

test("várias abas com lock: expurgo de outra aba respeita a retenção e o desfazer funciona (revisão #2)", async () => {
  const mem = new Map(); const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const locks = sharedLocks();
  let t = 1_000_000;
  storage.setItem("g", JSON.stringify([{ id: 1 }, { id: 2 }]));
  const aba1 = localStorageStore("g", { storage, locks, now: () => t });
  const aba2 = localStorageStore("g", { storage, locks, now: () => t + 1000, retentionMs: 7 * 864e5 });
  const dd = createDeferredDelete({ store: { ...aba1, purge: undefined }, windowMs: 6000 });
  await dd.remove([1]);
  // aba2 expurga e grava ao mesmo tempo que aba1 desfaz: o lock serializa, nada se perde
  const [, desfeito] = await Promise.all([aba2.purgeExpired(), dd.undo(), aba2.mutate((rows) => [[...rows, { id: 3 }], null])]);
  assert.equal(desfeito, true);
  assert.deepEqual(aba1.visible().map((i) => i.id).sort(), [1, 2, 3], "o item desfeito volta e a gravação da outra aba fica");
  // depois da retenção, a lápide sai
  await dd.remove([2]);
  const aba3 = localStorageStore("g", { storage, locks, now: () => t + 8 * 864e5, retentionMs: 7 * 864e5 });
  await aba3.purgeExpired();
  assert.deepEqual(aba3.all().map((i) => i.id).sort(), [1, 3]);
});

test("várias abas sem lock: gravação é recusada em vez de arriscar sobrescrita", () => {
  const mem = new Map(); const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  storage.setItem("g", JSON.stringify([{ id: 1 }]));
  const aba = localStorageStore("g", { storage, locks: null });
  assert.throws(() => aba.softDelete([1], { operationId: "x" }), /Web Locks/);
  assert.equal(storage.getItem("g"), JSON.stringify([{ id: 1 }]));
});

test("undo devolve false se o restore não encontrou nada (item já expurgado)", async () => {
  const mem = new Map(); const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const s = localStorageStore("g", { storage, singleWriter: true, now: () => 1 });
  storage.setItem("g", JSON.stringify([{ id: 1 }]));
  const errors = [];
  const dd = createDeferredDelete({ store: { ...s, purge: undefined }, windowMs: 6000, onError: (e, c) => errors.push(c.op) });
  await dd.remove([1]);
  storage.setItem("g", "[]"); // expurgado por fora
  assert.equal(await dd.undo(), false);
  assert.deepEqual(errors, ["restore"]);
});

test("sem autorização explícita, fechar lote jamais expurga", async () => {
  const clock = fakeClock(); const srv = fakeServer(["A"]);
  const dd = createDeferredDelete({store:srv.store, clock});
  await dd.remove(["A"]); await clock.advance(6000);
  assert.equal(srv.rows.get("A").purged,false);
  assert.equal(srv.rows.get("A").deletedAt,1);
  assert.equal(dd.isPending("A"),false);
});
test("restore parcial numérico nunca informa sucesso", async () => {
  const clock = fakeClock(); const errors = [];
  const dd = createDeferredDelete({clock, store:{softDelete:async()=>2, restore:async()=>1}, onError:(e,c)=>errors.push(c)});
  await dd.remove(["a","b"]); assert.equal(await dd.undo(),false);
  assert.equal(errors[0].requiresReconcile,true);
  assert.equal(dd.state().pendingIds.size,0);
});
test("exclusão parcial por ID restaura somente itens confirmados", async () => {
  const calls = []; const errors=[];
  const dd=createDeferredDelete({clock:fakeClock(),store:{softDelete:async()=>({confirmedIds:["a"]}), restore:async ids=>{calls.push(ids);return {confirmedIds:ids};}},onError:(e,c)=>errors.push(c)});
  await dd.remove(["a","b"]); assert.equal(await dd.undo(),false);
  assert.deepEqual(calls,[["a"]]); assert.equal(errors.length,2);
});
test("falha de rede após commit não autoriza expurgo", async()=>{
  const clock=fakeClock(); let purged=0, marked=false;
  const dd=createDeferredDelete({clock,allowImmediatePurge:true,store:{softDelete:async()=>{marked=true;throw Error("resposta perdida");}, restore:async()=>{}, purge:async()=>purged++}});
  await dd.remove(["a"]); await clock.advance(6000);
  assert.equal(marked,true);assert.equal(purged,0);
});
test("operação antiga não restaura tombstone de outra aba", async()=>{
  const mem=new Map();const storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
  storage.setItem("g",JSON.stringify([{id:"a"}]));
  const locks=sharedLocks();
  const s=localStorageStore("g",{storage,locks,now:()=>1});
  const outra=localStorageStore("g",{storage,locks,now:()=>2}); // outra aba, instância própria
  const dd=createDeferredDelete({store:s,clock:fakeClock(),newOperationId:()=>"old"});
  await dd.remove(["a"]);
  await outra.restore(["a"],{operationId:"old"});await outra.softDelete(["a"],{operationId:"new"});
  assert.equal(await dd.undo(),false);assert.equal(s.visible().length,0);assert.equal(s.all()[0].deleteOperationId,"new");
});
test("lock serializa todos os escritores cooperativos e protege contra armazenamento corrompido", async()=>{
  const mem=new Map();const storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
  let queue=Promise.resolve();const names=[];const locks={request:(key,fn)=>{names.push(key);const p=queue.then(fn);queue=p.catch(()=>{});return p;}};
  storage.setItem("g",JSON.stringify([{id:"a"},{id:"b"}]));
  const a=localStorageStore("g",{storage,locks}), b=localStorageStore("g",{storage,locks});
  await Promise.all([a.softDelete(["a"],{operationId:"1"}),b.mutate(rows=>[[...rows,{id:"c"}],null]),b.softDelete(["b"],{operationId:"2"})]);
  assert.deepEqual(a.visible().map(x=>x.id),["c"]);assert.equal(new Set(names).size,1);
  storage.setItem("g","broken");await assert.rejects(a.softDelete(["a"],{operationId:"3"}));assert.equal(storage.getItem("g"),"broken");
  const unsafe=localStorageStore("g",{storage,locks:null});assert.throws(()=>unsafe.mutate(rows=>[rows,null]),/Web Locks/);
});


test("mutação não grava IDs duplicados", async()=>{
  const mem=new Map();const storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
  storage.setItem("g",JSON.stringify([{id:"a"}]));
  const store=localStorageStore("g",{storage,singleWriter:true});
  assert.throws(()=>store.mutate(rows=>[[...rows,{id:"a"}],null]),/inválido/);
  assert.deepEqual(store.all(),[{id:"a"}]);
});
