# 0001 — Monólito modular organizado por domínio

Status: proposto · Data: 2026-12-04

## Contexto
3 devs, lançamento em 16 semanas, volume estimado baixo (cerca de 0,25 escrita/s com 500 clínicas), domínio ainda em descoberta.

## Opções
- A. Monólito modular (módulos: identity, registry, scheduling, medical, billing, notifications, platform)
- B. Microsserviços por módulo

## Decisão
A. Um deploy, um banco. Módulos donos das próprias tabelas, comunicação por interface pública e eventos in-process via outbox. Lint de arquitetura no CI bloqueia import proibido.

## Consequências
+ Menos infraestrutura, mais tempo para produto; refatorar entre módulos é barato.
− A disciplina de fronteira depende do lint e da revisão; um deploy derruba tudo.

## Gatilho para revisitar
Um módulo precisa escalar ou ser publicado de forma independente (ex.: notificações > 50% da CPU), OU a equipe passa de ~10 devs com times separados por módulo.
