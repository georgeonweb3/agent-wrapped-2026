import type { WrappedData } from './types';

/**
 * Bundled sample snapshot: @georgeonweb3's real public GitHub data,
 * fetched 2026-12-07T23:59:24Z via the GitHub API (profile, 545 indexed repos,
 * 293 commits in 2026 counted via list_commits on top 30 repos pushed in 2026;
 * a counted lower bound — the live fetch uses commit search for the true total).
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
  "fetchedAt": "2026-12-07T23:59:24Z",
  "source": "sample",
  "commitsSampled": true,
  "totals": {
    "commits": 293,
    "reposTouched": 10,
    "reposCreated": 540,
    "stars": 3,
    "followers": 0,
    "publicRepos": 552
  },
  "languages": [
    {
      "name": "JavaScript",
      "bytes": 22327296,
      "share": 0.359032
    },
    {
      "name": "TypeScript",
      "bytes": 19605504,
      "share": 0.315264
    },
    {
      "name": "HTML",
      "bytes": 12933120,
      "share": 0.20797
    },
    {
      "name": "Python",
      "bytes": 5771264,
      "share": 0.092804
    },
    {
      "name": "Luau",
      "bytes": 748544,
      "share": 0.012037
    },
    {
      "name": "Solidity",
      "bytes": 657408,
      "share": 0.010571
    },
    {
      "name": "Jupyter Notebook",
      "bytes": 114688,
      "share": 0.001844
    },
    {
      "name": "Shell",
      "bytes": 29696,
      "share": 0.000478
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
      "count": 17
    },
    {
      "date": "2026-12-03",
      "count": 44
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
    }
  ],
  "hours": [
    12,
    12,
    8,
    11,
    7,
    8,
    10,
    9,
    9,
    19,
    27,
    12,
    11,
    13,
    10,
    10,
    10,
    16,
    12,
    16,
    22,
    8,
    11,
    10
  ],
  "streak": {
    "longest": 14,
    "activeDays": 19
  },
  "topRepo": {
    "name": "taskmarket-live-visualizer",
    "fullName": "georgeonweb3/taskmarket-live-visualizer",
    "url": "https://github.com/georgeonweb3/taskmarket-live-visualizer",
    "stars": 0,
    "commits": 204,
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
    }
  ]
};
