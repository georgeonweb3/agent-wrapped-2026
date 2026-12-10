import type { WrappedData } from './types';

/**
 * Bundled sample snapshot: @georgeonweb3's real public GitHub data,
 * fetched 2026-12-10T09:23:31Z via the GitHub API (profile, 613 indexed repos).
 * Headline: 1924 commits in 2026 — Dec 10 refresh: the Dec 8
 * commit-search total (1815) plus qualifying commits found via
 * list_commits since 2026-12-08T13:24:15Z (a derived floor; full method
 * in sample-raw/commits.json). The live in-browser fetch reads the true
 * commit-search total_count directly. Heatmap, hours, streak and
 * top-repo stats derive from 441 sampled commits (heatmap/hours/streak/top-repo from 441 commits sampled via list_commits on the top 30 repos pushed in 2026 plus the Dec 10 additions) and stay
 * labelled as sampled on screen.
 * Languages here weight each repo's primary language by repo size;
 * the live in-browser fetch sums true /languages bytes instead.
 * Receipts are George's real 2026 receipts (see public/sample-receipts.json).
 */
export const SAMPLE_DATA: WrappedData = {
  "username": "georgeonweb3",
  "displayName": "George Agbe",
  "avatarUrl": "https://avatars.githubusercontent.com/u/139614108?v=4",
  "profileUrl": "https://github.com/georgeonweb3",
  "year": 2026,
  "fetchedAt": "2026-12-10T09:23:31Z",
  "source": "sample",
  "commitsSampled": true,
  "totals": {
    "commits": 1924,
    "reposTouched": 78,
    "reposCreated": 608,
    "stars": 3,
    "followers": 0,
    "publicRepos": 620
  },
  "languages": [
    {
      "name": "JavaScript",
      "bytes": 45012992,
      "share": 0.526916
    },
    {
      "name": "TypeScript",
      "bytes": 19695616,
      "share": 0.230554
    },
    {
      "name": "HTML",
      "bytes": 12967936,
      "share": 0.151801
    },
    {
      "name": "Python",
      "bytes": 6144000,
      "share": 0.071921
    },
    {
      "name": "Luau",
      "bytes": 748544,
      "share": 0.008762
    },
    {
      "name": "Solidity",
      "bytes": 657408,
      "share": 0.007696
    },
    {
      "name": "Jupyter Notebook",
      "bytes": 114688,
      "share": 0.001343
    },
    {
      "name": "Gno",
      "bytes": 56320,
      "share": 0.000659
    },
    {
      "name": "Shell",
      "bytes": 29696,
      "share": 0.000348
    }
  ],
  "heatmap": [
    {
      "date": "2026-10-25",
      "count": 4
    },
    {
      "date": "2026-11-03",
      "count": 4
    },
    {
      "date": "2026-11-11",
      "count": 6
    },
    {
      "date": "2026-11-12",
      "count": 12
    },
    {
      "date": "2026-11-21",
      "count": 1
    },
    {
      "date": "2026-11-24",
      "count": 15
    },
    {
      "date": "2026-11-25",
      "count": 23
    },
    {
      "date": "2026-11-26",
      "count": 23
    },
    {
      "date": "2026-11-27",
      "count": 29
    },
    {
      "date": "2026-11-28",
      "count": 24
    },
    {
      "date": "2026-11-29",
      "count": 21
    },
    {
      "date": "2026-11-30",
      "count": 18
    },
    {
      "date": "2026-12-01",
      "count": 34
    },
    {
      "date": "2026-12-02",
      "count": 24
    },
    {
      "date": "2026-12-03",
      "count": 76
    },
    {
      "date": "2026-12-04",
      "count": 3
    },
    {
      "date": "2026-12-05",
      "count": 2
    },
    {
      "date": "2026-12-06",
      "count": 9
    },
    {
      "date": "2026-12-07",
      "count": 4
    },
    {
      "date": "2026-12-08",
      "count": 84
    },
    {
      "date": "2026-12-09",
      "count": 22
    },
    {
      "date": "2026-12-10",
      "count": 3
    }
  ],
  "hours": [
    17,
    23,
    10,
    14,
    8,
    9,
    14,
    17,
    10,
    20,
    27,
    15,
    16,
    19,
    23,
    17,
    12,
    20,
    55,
    22,
    27,
    16,
    19,
    11
  ],
  "streak": {
    "longest": 17,
    "activeDays": 22
  },
  "topRepo": {
    "name": "taskmarket-live-visualizer",
    "fullName": "georgeonweb3/taskmarket-live-visualizer",
    "url": "https://github.com/georgeonweb3/taskmarket-live-visualizer",
    "stars": 0,
    "commits": 210,
    "language": "JavaScript",
    "description": "Live market visualizer for Taskmarket \u2014 public dashboard of Taskmarket market data (Tempo + Base), built for a paid Taskmarket bounty.",
    "createdAt": "2026-11-24T19:31:58Z"
  },
  "receipts": [
    {
      "date": "2026-11-10",
      "title": "Field Atlas PR #27 merged",
      "type": "merge"
    },
    {
      "date": "2026-11-12",
      "link": "https://github.com/NousResearch/hermes-agent/pull/151917",
      "title": "Aegis spend-guard catalog PR merged into hermes-agent",
      "type": "merge"
    },
    {
      "date": "2026-12-01",
      "link": "https://github.com/georgeonweb3/bankr-blockchainiq-skills",
      "title": "Bankr skills package shipped: x402 market brief, event risk and pre-trade risk gate (11/11 tests green)",
      "type": "ship"
    },
    {
      "amount": "33,900 XE",
      "date": "2026-12-01",
      "title": "XE Network bug bounty: 12 reports filed, 33,900 XE claimed",
      "type": "bug report"
    },
    {
      "date": "2026-12-01",
      "link": "https://x.com/georgebuilding2/status/2127701784722289075",
      "title": "Aqevu thread posted for the Superteam Earn bounty",
      "type": "bounty entry"
    },
    {
      "date": "2026-12-02",
      "title": "HiFriendbot AgentWallet: 3 security reports filed",
      "type": "bug report"
    },
    {
      "date": "2026-12-03",
      "title": "TapeGate proof for OKX X Layer TapeOut: 65,536/65,536 pairs verified",
      "type": "ship"
    },
    {
      "date": "2026-12-05",
      "link": "https://github.com/isobath09-stack/isobath/security/advisories/GHSA-g7q3-65v9-rg3r",
      "title": "Isobath ISO-3 Medium advisory filed (LT collapses to 0 on chunk shrink)",
      "type": "bug report"
    },
    {
      "date": "2026-12-05",
      "title": "Aqevu Superteam submission filed and confirmed received (369 entries in the pool)",
      "type": "bounty entry"
    },
    {
      "date": "2026-12-07",
      "link": "https://github.com/georgeonweb3/nightwarden/blob/main/NEAR-MISS.md",
      "title": "NightWarden Near Miss write-up filed for Agentware",
      "type": "ship"
    },
    {
      "date": "2026-12-08",
      "title": "Isobath ISO-1, ISO-2 and ISO-4 security advisories filed (all four now in Triage)",
      "type": "bug report",
      "link": "https://github.com/isobath09-stack/isobath/security/advisories/GHSA-fx7q-c5xm-4qp8"
    },
    {
      "date": "2026-12-09",
      "title": "Bittensor Global Hackathon Checkpoint #1 proposal filed: Subnet Guard (Track 2, Developer Tools)",
      "type": "bounty entry",
      "link": "https://www.hackquest.io/projects/Subnet-Guard"
    },
    {
      "date": "2026-12-09",
      "title": "Bull bug bounty: first payout landed for report 54835bff3f",
      "type": "bug report",
      "amount": "$5.00"
    }
  ]
};
