---
author: Celesto AI
pubDatetime: 2026-12-11T12:00:00Z
title: "Speed up Rust CI: cut a 21-minute build to 7 minutes with a remote cache"
slug: speed-up-rust-ci-remote-cache
featured: true
draft: true
tags:
  - CI
  - Rust
  - Bazel
  - Caching
  - GitHub Actions
description: "A remote build cache cut OpenAI's Codex CLI build from 21 minutes to 7 on a 4-vCPU CI runner. Here is the setup, the numbers, and the two settings that matter most."
---

Rust CI is slow because every job starts from zero. A fresh runner has no compiled crates, so it rebuilds your whole dependency tree on every push, even when you changed one line.

A remote build cache fixes that. The first build stores each compiled step; every later build downloads the steps it already has and compiles only what changed. On [OpenAI's Codex CLI](https://github.com/openai/codex), a large open-source Rust project, that cut a clean CI build from **21 minutes to about 7** on a 4-vCPU runner, with no change to the code.

| Codex CLI (`//codex-rs/cli:codex`) |    4 vCPU | 8 vCPU |
| ---------------------------------- | --------: | -----: |
| No cache (median of 3 runs)        |   1,245 s |  831 s |
| Remote cache, warm                 | 439–505 s |  433 s |
| Cache hits on the warm runs        | 99.7–100% |    97% |

Each build runs 12,151 actions. About 9,000 of them compile C and C++ (the LLVM toolchain runtimes, OpenSSL and SQLite); the Rust crates come after. Dependency download is not timed. The [benchmark workflow](https://github.com/CelestoAI/ci-benchmarks/blob/main/.github/workflows/cache-bazel-rust.yml) is public, so you can rerun it.

## Why a folder cache falls short

Most Rust projects save `target/` and `~/.cargo` with `actions/cache`, often through `Swatinem/rust-cache`. That helps, and you should do it. On one of our own Rust jobs it cut 255 seconds to 144.

A folder cache has limits, though. The whole archive downloads before the build starts. It grows until you rotate the key, and a new key throws everything away. Two pull requests can't share each other's work.

A remote cache works one compile step at a time. The build tool hashes each step's inputs (source, compiler, flags), asks the cache for that hash, and downloads only the outputs it needs. Codex builds with [Bazel](https://bazel.build/) and [`rules_rust`](https://github.com/bazelbuild/rules_rust), and Bazel has this built in.

Two stores make it work. The action cache maps a step's hash to a short record of its outputs. The content store maps a SHA-256 to file bytes. Bazel runs each step in a sandbox with only its declared inputs, so the same hash means the same output on any machine.

## The setup

The configuration is a few lines in `.bazelrc`. Only trusted builds write: a pull request runs whatever code it contains, so it should never upload outputs that `main` later trusts.

```
# ci.bazelrc
build --remote_cache=https://cache.example.com
build --remote_download_toplevel
build --jobs=HOST_CPUS*8
# set to true only on default-branch pushes
build --remote_upload_local_results=false
```

`--remote_download_toplevel` skips intermediate files that nobody needs on disk. Pull requests still hit on everything they didn't touch, since most of their build graph matches `main`.

## Raise `--jobs` well above your CPU count

By default `--jobs` matches the CPU count. That suits compilation, where each step keeps a CPU busy. A cache hit uses almost no CPU: it is a network round trip and a download.

On a smaller C++ project ([abseil-cpp](https://github.com/abseil/abseil-cpp)), the same cache took a warm build from 527–548 seconds cold to 131–140 seconds at the default `--jobs=4`. With `--jobs=HOST_CPUS*8`, the same warm build took **19–29 seconds**. Bazel still limits local work by its own CPU and RAM accounting, so cold builds don't overload the machine.

The Codex result shows the other side. Its warm builds run 10,000 lookups, and in our profile each one averaged 1.7 seconds. The remaining 7 minutes is network round trips, not compilation, which is also why 8 vCPUs barely beat 4 once the cache is warm. On a large graph, cache latency sets the floor.

## Give the cache room on a slow first request

One afternoon, warm runs that usually hit 100% dropped to 70–79% hits and took 85–87 seconds instead of about 20. The cache had lost nothing.

A new cache server instance had started with cold database connections. Clients saw 2–3.8 seconds of latency, a 2-second client timeout counted those lookups as misses, and after three misses in a row a circuit breaker skipped the cache for 30 seconds. Each of those safeguards made sense alone. Together they turned a few slow seconds into half a minute of local compilation.

The fix was a startup probe that opens connections before the instance takes traffic. If you put anything between Bazel and the cache, give it the patience of Bazel's own `--remote_timeout`, which defaults to 60 seconds.

## Check your hit rate

Bazel prints the hit rate at the end of every build:

```
INFO: 12151 processes: 10172 remote cache hit, 1978 internal, 1 linux-sandbox.
```

Chart it next to wall time. When one step keeps a miss, compare `--execution_log_compact_file` from two builds to see which input changed. The usual cause is an undeclared environment variable, a timestamp, or a toolchain taken from the host.

## Try it on Celesto CI

Celesto CI runs a Bazel remote cache next to every runner, with the trusted-write rule above built in. Add one line to your `.bazelrc`:

```
try-import /run/celesto/bazel.bazelrc
```

The file exists only on Celesto runners, so the line does nothing on laptops or other CI. Pushes to your default branch fill the cache, and every other job reads it. Cargo projects get the same `actions/cache` speedup through `rust-cache`, with no configuration change.

[Install the Celesto CI App](https://github.com/apps/celesto-ci), point a workflow at a Celesto runner, and run it twice. The second run shows what your Rust build costs once the cache is warm.
