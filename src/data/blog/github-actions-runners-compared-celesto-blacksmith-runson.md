---
author: Aniket Maurya
pubDatetime: 2026-12-03T01:00:00Z
title: "GitHub Actions Runners Compared: Celesto CI vs. GitHub, Blacksmith, and RunsOn"
featured: true
draft: false
tags:
  - CI
  - GitHub Actions
  - Developer Tools
  - DevOps
  - Celesto
description: "Side-by-side comparison of Celesto CI, GitHub Actions, Blacksmith, RunsOn, Depot, WarpBuild, and Ubicloud on matched Linux x64 hardware, total cost, caches, and trade-offs."
---

On matched **2 vCPU / 8 GB Linux x64** hardware, GitHub Actions charges **$0.006/min**, Blacksmith and WarpBuild charge **$0.004/min**, Depot charges **$0.006/min** above plan allowances, Ubicloud charges **$0.002/min** on its default premium fleet, and **Celesto CI charges $0.00067/min**. That is **9x more Linux CI runtime per dollar than GitHub** and **6x more than Blacksmith**, with no monthly subscription and no AWS stack to run.

Price per minute is only one dimension, though. Monthly free minutes, cache storage fees, non-Linux platforms, and whether jobs must stay inside your own AWS VPC all change which provider fits best.

Here is the 30-second decision table across all seven options:

| Provider           | Best fit when your CI needs                                                   | Main trade-off                                                                  |
| ------------------ | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| **GitHub Actions** | Free public-repo CI, zero vendor setup, or macOS/Windows/ARM in one bill      | Highest Linux per-minute cost on private repos (`$0.006/min` at 2 vCPU)         |
| **Blacksmith**     | Fast managed microVMs plus ARM, Windows, macOS, SSH debug, and test analytics | 6x higher Linux x64 minute rate than Celesto; GitHub orgs only                  |
| **RunsOn**         | Jobs inside your own AWS VPC, custom EC2 shapes, or AWS credit burn           | Annual license (€300 to €3,600/yr) plus AWS egress, IPv4/NAT, and spot reclaims |
| **Depot**          | Remote Docker BuildKit builders bundled with GitHub Actions runners           | Monthly subscription ($20 or $200/mo) and `$0.006/min` extra Linux usage        |
| **WarpBuild**      | 150 GB local SSDs, VM snapshots, or managed + BYOC in one vendor              | 6x higher managed Linux rate than Celesto; cache storage billed separately      |
| **Ubicloud**       | Open-source cloud runners, ARM, or low volume inside its $2.50/mo credit      | Default premium fleet costs 3x Celesto; standard x64 availability is restricted |
| **Celesto CI**     | Lowest all-in Linux x64 cost, personal or org GitHub accounts, zero AWS ops   | Linux x64 (Ubuntu 24.04) up to 8 vCPU / 32 GB only; one-time $5 trial credit    |

If you want the full per-minute rate table, the 1-million-minute workload math, and the honest pros and cons of each provider, read on.

## Matched Linux x64 prices across seven GitHub Actions runner providers

Every rate below matches **advertised vCPU and RAM** on Ubuntu Linux x64 (2 vCPU / 8 GB, 4 vCPU / 16 GB, and 8 vCPU / 32 GB). Processor models, local disks, and cache speeds still differ across providers, so treat list prices as a baseline before you run a benchmark on your own repo.

To show how list rates translate to a real bill, the rightmost column computes weekly cost on a mixed-size workload of **1,000,000 CI minutes a week**: 50% on 2 vCPU (`500,000` min), 35% on 4 vCPU (`350,000` min), and 15% on 8 vCPU (`150,000` min).

| Provider                                                                              |  2 vCPU / 8 GB | 4 vCPU / 16 GB | 8 vCPU / 32 GB | Plan / free allowance                 | Weekly cost at 1M min/wk |
| ------------------------------------------------------------------------------------- | -------------: | -------------: | -------------: | ------------------------------------- | -----------------------: |
| [GitHub Actions](https://docs.github.com/en/billing/reference/actions-runner-pricing) |     $0.006/min |     $0.012/min |     $0.022/min | 2,000 to 3,000 min/mo free (private)  |         **$10,500 / wk** |
| [Depot](https://depot.dev/pricing) (additional Linux)                                 |     $0.006/min |     $0.012/min |     $0.024/min | $20/mo (2k min) or $200/mo (20k min)  |        **$10,800 / wk*** |
| [Blacksmith](https://www.blacksmith.sh/pricing)                                       |     $0.004/min |     $0.008/min |     $0.016/min | 3,000 free min/mo                     |          **$7,200 / wk** |
| [WarpBuild](https://www.warpbuild.com/pricing) (managed)                              |     $0.004/min |     $0.008/min |     $0.016/min | Paid cache ($0.20/GB-mo) & snapshots  |          **$7,200 / wk** |
| [Ubicloud](https://www.ubicloud.com/docs/about/pricing) (premium, default)            |     $0.002/min |     $0.004/min |     $0.008/min | $2.50/mo free credit                  |          **$3,600 / wk** |
| [Ubicloud](https://www.ubicloud.com/docs/about/pricing) (standard x64)                |   $0.00125/min |    $0.0025/min |     $0.005/min | $2.50/mo credit; verify eligibility   |          **$2,250 / wk** |
| [RunsOn](https://runs-on.com/pricing/) (AWS Spot + AWS + license)                     | ~$0.0007/min** | ~$0.0013/min** | ~$0.0022/min** | €300 to €3,600/yr + your AWS bill     |         **~$1,804 / wk** |
| [Celesto CI](https://celesto.ai/docs/ci#sizes-and-prices)                             |   $0.00067/min |   $0.00133/min |   $0.00267/min | $5 one-time trial; 25 GiB cache incl. |          **$1,200 / wk** |

_\*Depot's 1M/wk column reflects its additional Linux list rate before you subtract the 2,000 or 20,000 monthly plan minutes. \*\*RunsOn's per-minute figures reflect published 7-day `us-east-1` EC2 Spot averages with a 30 GB `gp3` disk; the weekly total adds the €3,600/yr tier (~$75/wk at ~866k jobs/mo) plus estimated AWS IPv4, egress, spot rerun, and control-plane overhead. See our [AWS self-hosted CI cost breakdown](/blog/posts/aws-self-hosted-github-actions-hidden-costs/) for the line-by-line AWS math._

### What changes at small volume?

At 2,000 to 3,000 Linux minutes a month, free allowances dominate. GitHub's included private-repo minutes, Blacksmith's 3,000 monthly free minutes, and Ubicloud's `$2.50` monthly credit can cover a small project for `$0`.

Once you cross roughly **3,600 minutes a month** on 2 vCPU / 8 GB runners, Celesto CI's per-minute rate (`$0.00067/min`) beats Blacksmith's `$0.004/min` even after Blacksmith's 3,000 free monthly minutes. For light lint or unit-test jobs, Celesto also offers a **1 vCPU / 2 GB runner (`celesto-micro`) at `$0.00025/min`**, where Blacksmith, Depot, WarpBuild, and Ubicloud all start at 2 vCPU.

## Three runner architectures: why the operational burden differs

Every provider in this list falls into one of three architectural buckets. Pick the bucket first, then compare prices inside it.

![Diagram of three GitHub Actions runner models: GitHub-hosted runners, managed third-party microVM runners, and bring-your-own-AWS runners.](./images/github-actions-runner-models.svg)

1. **GitHub-hosted**: Zero vendor setup and every OS in one place, but the highest per-minute price on private Linux repos.
2. **Managed third-party runners** (Celesto CI, Blacksmith, Depot, WarpBuild managed, Ubicloud): You install a GitHub App and swap `runs-on`. The provider absorbs host hardware, image updates, cache storage, and internet egress.
3. **Bring-your-own-AWS** (RunsOn, WarpBuild BYOC, DIY): The control plane launches EC2 instances in your AWS account. You gain VPC network placement and raw EC2 choice, but you pay AWS separately for egress, NAT or public IPv4 addresses, EBS volumes, logs, and spot interruptions.

## Provider-by-provider breakdown: strengths, catches, and exact trade-offs

### GitHub Actions (GitHub-hosted)

**Where it leads:** Public repositories are free. Private repositories get 2,000 to 3,000 free Linux minutes a month, zero extra vendor contracts, Ubuntu 22.04/24.04/26.04, ARM, Windows, macOS, GPUs, and Linux runners up to 96 cores.

**The catch:** Private Linux runners start at `$0.006/min` for 2 vCPU (`ubuntu-latest`) and `$0.012/min` for 4 cores. GitHub also bills per minute rounded up per job, and includes 10 GB of cache storage per repository (compared to 25 GiB included per paid repository on Celesto).

**Keep GitHub-hosted for:** Public open-source repos, macOS/Windows builds, and teams that stay inside their monthly free minutes.

### Blacksmith

**Where it leads:** Blacksmith runs ephemeral microVMs with a one-line `runs-on` migration, includes 3,000 free minutes every month, supports ARM, Windows, macOS, and Linux up to 32 vCPU, and bundles SSH access, searchable logs, and test analytics.

**The catch:** Linux x64 runners cost `$0.004/min` at 2 vCPU, `$0.008/min` at 4 vCPU, and `$0.016/min` at 8 vCPU: **6x Celesto's per-minute rate** on matched CPU and RAM. Blacksmith also installs on GitHub organizations only, not personal GitHub accounts.

**Pick Blacksmith over Celesto when:** You need ARM/macOS/Windows, Linux runners larger than 8 vCPU, SSH access into live runners, or built-in test analytics. See the full [Celesto vs. Blacksmith comparison](https://celesto.ai/compare/blacksmith).

### RunsOn

**Where it leads:** RunsOn deploys a clean CloudFormation stack into your own AWS account and bills one flat annual license (**€300/yr** under 50k jobs/month, **€900/yr** under 200k, **€1,800/yr** under 500k, **€3,600/yr** above 500k; free for non-commercial OSS). You pick any EC2 family, region, or GPU, and jobs run inside your own AWS boundary.

**The catch:** The advertised `$0.0007/min` EC2 Spot rate is not your total bill. You also pay the annual license, AWS internet egress (`$0.09/GB` after 100 GB/month), public IPv4 (`$0.005/hr`) or NAT Gateway fees (`$0.045/hr` + `$0.045/GB`), S3 cache storage, CloudWatch logs, and spot-interruption reruns. We broke down every line item in [Why Self-Hosted GitHub Actions Runners on AWS Cost More Than the EC2 Bill](/blog/posts/aws-self-hosted-github-actions-hidden-costs/).

**Pick RunsOn over Celesto when:** Compliance or private VPC access requires jobs inside your own AWS account, or you have AWS credits to burn. See [Celesto vs. RunsOn](https://celesto.ai/compare/runs-on).

### Depot

**Where it leads:** Depot pairs GitHub Actions runners (2 to 64 vCPU, plus ARM, Windows, and macOS) with remote Docker BuildKit builders and 100 GB local disks at 2 vCPU. Paid plans bundle minutes and shared cache/registry storage (`$20/mo` Developer includes 2,000 base minutes; `$200/mo` Startup includes 20,000).

**The catch:** You pay a recurring monthly subscription plus `$0.006/min` for extra 2 vCPU Linux minutes (9x Celesto's rate), and extra cache/registry storage costs `$0.20/GB-month`.

**Pick Depot over Celesto when:** Dedicated remote Docker builders with persistent BuildKit caches cut your container build times enough to justify the subscription. See [Celesto vs. Depot](https://celesto.ai/compare/depot).

### WarpBuild

**Where it leads:** WarpBuild offers both managed runners (`$0.004/min` at 2 vCPU) and a bring-your-own-cloud mode (`$0.002/min` platform fee plus your cloud bill). Managed Linux runners include 150 GB local SSDs, ARM/Windows/macOS options, up to 32 vCPU, and paid VM snapshots.

**The catch:** Managed Linux x64 costs 6x Celesto's rate, and dependency cache storage is billed separately at `$0.20/GB-month` plus `$0.0001` per write or restore. In BYOC mode, the `$0.002/min` fee alone is already **3x Celesto's all-in 2 vCPU rate**, before you pay your cloud provider.

**Pick WarpBuild over Celesto when:** You need 150 GB local disks on small runners, VM snapshots, or BYOC across AWS/GCP/Azure. See [Celesto vs. WarpBuild](https://celesto.ai/compare/warpbuild).

### Ubicloud

**Where it leads:** Ubicloud runs GitHub Actions runners on an open-source cloud stack with a `$2.50/month` free credit, native ARM (Ampere Altra), 75 GB disks at 2 vCPU, Ubuntu 22.04/24.04/26.04, and Linux x64 up to 30 vCPU.

**The catch:** Ubicloud's default premium fleet (Ryzen) costs `$0.002/min` at 2 vCPU (3x Celesto). Its lower standard x64 tier (`$0.00125/min`, still ~1.9x Celesto) had availability restrictions for new customers in Ubicloud's 2026 price update, so confirm which fleet serves your account before you budget on standard rates.

**Pick Ubicloud over Celesto when:** Your monthly CI bill stays inside `$2.50/month`, or you need native ARM or >8 vCPU on an open-source cloud. See [Celesto vs. Ubicloud](https://celesto.ai/compare/ubicloud).

### Celesto CI

**Where it leads:** Lowest all-in managed Linux x64 price across every size:

| Celesto size | Workflow label     | vCPU |   RAM |   Disk | Per minute |
| ------------ | ------------------ | ---: | ----: | -----: | ---------: |
| Micro        | `celesto-micro`    |    1 |  2 GB |  20 GB | `$0.00025` |
| Small        | `celesto-small`    |    1 |  4 GB |  25 GB | `$0.00033` |
| Standard     | `celesto-standard` |    2 |  4 GB |  30 GB | `$0.00050` |
| Memory       | `celesto-memory`   |    2 |  8 GB |  40 GB | `$0.00067` |
| Large        | `celesto-large`    |    4 | 16 GB |  60 GB | `$0.00133` |
| XL           | `celesto-xl`       |    8 | 32 GB | 100 GB | `$0.00267` |

Every job runs in a fresh microVM on Ubuntu 24.04. Standard `actions/cache`, `setup-node`/`setup-python` caches, and Docker Buildx `type=gha` layer caches work without workflow rewrites and include up to **25 GiB per paid repository** at `$0` extra storage cost. Both personal GitHub accounts and organizations are supported, with no monthly subscription.

**Where Celesto is not the right fit:** Celesto runs Linux x64 (Ubuntu 24.04) up to 8 vCPU / 32 GB today. It does not offer ARM, macOS, Windows, GPUs, SSH access to live runners, or recurring monthly free minutes (eligible workspaces receive a one-time `$5` trial credit, good for up to 20,000 `celesto-micro` minutes).

## How to benchmark two providers on your own repo in 15 minutes

List prices can mislead if one runner finishes your build twice as fast or hits a slow cache restore. Never trust a vendor's synthetic benchmark alone; run one real workflow from your own repository on both providers:

1. **Match CPU and RAM first.** Map `ubuntu-latest` (private repo) or `blacksmith-2vcpu-ubuntu-2404` to `celesto-memory` (2 vCPU / 8 GB). Map 4-core runners to `celesto-large` (4 vCPU / 16 GB).
2. **Run one cold pass and two warm passes on the same commit.** Measure total job time from queue start to completion, not just the test step.
3. **Multiply total billed minutes by the full rate.** Include cache storage, plan fees, and AWS egress or IPv4 if you test a BYOC setup.

Because GitHub Actions selects the runner per job, you can split a single workflow across providers right away:

```yaml
jobs:
  lint:
    # 1 vCPU / 2 GB at $0.00025/min
    runs-on: celesto-micro
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci && npm run lint

  test:
    # 2 vCPU / 8 GB at $0.00067/min
    runs-on: celesto-memory
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci && npm test

  macos-package:
    # Keep non-Linux jobs on GitHub-hosted runners
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v4
      - run: ./scripts/package-macos.sh
```

To test on your own repo, install the [Celesto CI GitHub App](https://github.com/apps/celesto-ci), follow the [Celesto CI quickstart](https://celesto.ai/docs/ci), and check our live per-provider breakdowns at [celesto.ai/compare](https://celesto.ai/compare/github-actions).

## Frequently asked questions

### Which GitHub Actions runner provider is the cheapest for Linux x64 jobs?

On managed Linux x64 list prices, Celesto CI is the lowest at `$0.00025/min` for 1 vCPU / 2 GB (`celesto-micro`) and `$0.00067/min` for 2 vCPU / 8 GB (`celesto-memory`), with no monthly subscription and up to 25 GiB of cache storage included per paid repo. For very low volume (under ~3,000 minutes/month), free monthly tiers on GitHub Actions, Blacksmith, or Ubicloud can cost `$0`.

### Can I mix Celesto CI with GitHub Actions or Blacksmith in the same workflow?

Yes. GitHub resolves `runs-on` per job, not per repository. You can move Linux x64 lint, build, and test jobs to Celesto CI while macOS, Windows, ARM, or private-VPC jobs stay on GitHub-hosted, Blacksmith, or RunsOn.

### Does Celesto CI work with my existing `actions/cache` and Docker Buildx steps?

Yes. Celesto serves the GitHub Actions cache protocol directly, so `actions/cache`, `setup-node`/`setup-python` caches, and Docker Buildx `cache-from: type=gha` / `cache-to: type=gha,mode=max` work without workflow rewrites. Cache storage is included up to 25 GiB per paid repository (5 GiB on trial) with 7-day idle expiry.

### When should I choose RunsOn instead of a managed runner?

Choose RunsOn when your CI jobs must run inside your own AWS VPC (for private database or artifact access), when compliance forbids third-party compute accounts, or when you have unused AWS credits. Otherwise, add AWS egress, IPv4/NAT, spot reruns, and the annual license before you assume RunsOn beats a low-cost managed runner.
