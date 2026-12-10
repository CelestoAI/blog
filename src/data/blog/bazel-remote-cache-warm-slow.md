---
author: Celesto AI
pubDatetime: 2026-12-10T12:00:00Z
title: "From 9 minutes to 20 seconds: a warm Bazel cache that was still slow"
slug: bazel-remote-cache-warm-slow
featured: false
draft: true
tags:
  - CI
  - Bazel
  - Caching
description: "A shared remote cache cut our Bazel CI build from about 9 minutes to about 20 seconds. Two settings, --jobs and client timeouts, made most of the difference."
---

A shared remote cache cut our Bazel CI build from **527–548 seconds to 19–29 seconds**. The first version of that cache hit on every action and still took 140 seconds. Two settings closed the gap: `--jobs`, and the timeouts between Bazel and the cache.

| Setup                              | Remote cache hits | Wall time |
| ---------------------------------- | ----------------: | --------: |
| No cache                           |                0% | 527–548 s |
| Remote cache, `--jobs=4`           |              100% | 131–140 s |
| Cache server scaled up mid-run     |            70–79% |   85–87 s |
| Remote cache, `--jobs=HOST_CPUS*8` |              100% |   19–29 s |

Our jobs run on 4-vCPU ephemeral runners that start empty every time.

## Why CI needs a remote cache

On a laptop, Bazel remembers every action it has run. On CI, each job gets a fresh VM with an empty output base, so every push rebuilds the whole graph. For us that meant about nine minutes per job.

A saved `--disk_cache` folder in `actions/cache` helps a little. The whole folder downloads before the build starts, it grows without limit, and it stops at branch boundaries. A remote cache works one action at a time instead. Bazel hashes the declared inputs of each action, asks the cache for that digest, and downloads only what it needs.

Two stores make that work. The action cache (AC) maps an action digest to a result that lists output hashes. The content-addressable store (CAS) maps a SHA-256 to file bytes. Bazel actions are hermetic, so the same digest means the same outputs on any machine. That lets `main`, pull requests and every runner share one cache.

## The setup

Only trusted builds write. A pull request runs whatever code it contains, and a poisoned entry under a digest that `main` trusts is a bad day. Pushes to the default branch upload, and everything else only reads:

```
# ci.bazelrc
build --remote_cache=https://cache.example.com
build --remote_download_toplevel
# set to true only on default-branch pushes
build --remote_upload_local_results=false
```

`--remote_download_toplevel` skips the download of intermediate outputs that nobody needs on disk. Pull requests still hit on everything they didn't touch, since most of their graph matches `main`.

With that in place, we got 100% hits. And 140 seconds.

## A cache hit is a network wait

`--jobs` caps how many actions Bazel runs at once, and by default it matches the CPU count: 4 on our runners. That suits compilation, where each action keeps a CPU busy. A cache hit barely uses a CPU. It's a round trip and a download, so four at a time left the machine idle.

We changed one line:

```
build --jobs=HOST_CPUS*8
```

Same build, same cache: 19 to 29 seconds. An explicit `--jobs=64` landed at 20 to 23 seconds, so eight jobs per CPU was already enough. Misses stay safe, because Bazel still limits local actions by its own CPU and RAM accounting.

If your warm cache feels slow, check `--jobs` before you blame the cache.

## A slow server became a storm of misses

A few days later, runs that usually hit 100% came in at 70 to 79% hits and took 85 to 87 seconds. The cache hadn't lost anything, and its own handlers reported under 1.5 seconds per request.

The cause was a chain of reasonable decisions:

1. The cache service scaled up. A fresh instance with no warm database or connection pools took 60 to 100 concurrent requests at once.
2. Clients saw 2 to 3.8 seconds of latency.
3. The lookup timeout in front of Bazel was 2 seconds, so those lookups counted as misses.
4. Three failures in a row tripped a circuit breaker that skipped the cache for 30 seconds.

Each piece protects the build from a dead cache. Together they turned a few slow seconds into half a minute of local compilation.

The fix was boring. New instances now open their database and storage connections in a startup probe, before they take traffic. After that change, one instance went from 6 requests to about 1,900, and no request took longer than 1.5 seconds. We also ignore build times from the first five minutes after a deploy, since those measure the rollout and not the cache.

Bazel's own `--remote_timeout` defaults to 60 seconds. Anything between Bazel and the cache deserves the same patience on a first request.

## HTTP or gRPC

Bazel speaks both. HTTP is just `GET` and `PUT` on `/ac/<hash>` and `/cas/<hash>`. On our build, with identical flags, we saw the same hit rate and the same warm read times either way.

Writes are where they differ. gRPC asks the cache which blobs it already has (`FindMissingBlobs`). HTTP can't, so a writer uploads every output it produces: 2.5 GB over HTTP against 0.67 GB over gRPC on our build. HTTP also ignores `--remote_cache_compression` without a warning. Only `main` writes in our setup, so we kept HTTP for its simplicity. With many writers or a metered link, we'd pick gRPC.

## How we watch it

Bazel prints the hit rate at the end of every build:

```
INFO: 2992 processes: 1666 remote cache hit, 1329 internal.
```

We chart that next to wall time. The storm of misses showed up the same afternoon as hit rate down and time up. When one action keeps a miss, run `--execution_log_compact_file` on two builds and compare them to see which input changed. The usual cause is an undeclared environment variable, a timestamp, or a toolchain from the host.

## Checklist

1. Use a remote cache, not a restored `--disk_cache` folder.
2. Let only default-branch builds write; everything else reads.
3. Turn on `--remote_download_toplevel`.
4. Raise `--jobs` well above the CPU count.
5. Give every timeout between Bazel and the cache room for a slow first request, and warm new server instances before they take traffic.
6. Pick gRPC if many jobs write; HTTP is fine if few do.
7. Track hit rate next to wall time.

Nine minutes down to about 20 seconds. The cache worked from day one, but the last big wins came from a hit treated as network I/O, and a cold server given a few seconds of grace.

What's the slowest "fully cached" build you've seen?
