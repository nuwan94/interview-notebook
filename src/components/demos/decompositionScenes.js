// Frame data for the decomposition and migration walk-through, drawn by MsBoardStage:
// services and modules as cards, databases as cylinders, and event streams as strips of cells.

import { MsBoardStage } from './MsBoardStage.jsx';

const boundaries = [
  {
    "h": 270,
    "line": "one application, one database",
    "result": {
      "text": "simple to run, hard to change",
      "tone": "warn"
    },
    "cards": [
      {
        "id": "m",
        "x": 20,
        "y": 100,
        "w": 270,
        "title": "Banking monolith",
        "lines": [
          "accounts, payments,",
          "cards, notifications"
        ],
        "tone": "warn",
        "badge": "one deployable"
      },
      {
        "id": "d",
        "x": 440,
        "y": 100,
        "w": 220,
        "title": "Shared database",
        "lines": [
          "one schema, every table"
        ],
        "tone": "warn",
        "shape": "db"
      }
    ],
    "arrows": [
      {
        "from": "m",
        "to": "d",
        "label": "joins across everything",
        "tone": "warn",
        "ly": -10
      }
    ],
    "note": "A bank starts with one application and one database. Accounts, payments, cards and notifications are modules of the same program, and they can read each other's tables. It is simple to run, but every change touches shared code."
  },
  {
    "h": 270,
    "line": "split by technical layer",
    "result": {
      "text": "the common mistake",
      "tone": "bad"
    },
    "cards": [
      {
        "id": "l",
        "x": 14,
        "y": 100,
        "w": 190,
        "title": "Web layer service",
        "lines": [
          "screens for everything"
        ],
        "tone": "bad",
        "badge": "by layer"
      },
      {
        "id": "g",
        "x": 245,
        "y": 100,
        "w": 190,
        "title": "Logic layer service",
        "lines": [
          "rules for everything"
        ],
        "tone": "bad",
        "badge": "by layer"
      },
      {
        "id": "t",
        "x": 476,
        "y": 100,
        "w": 190,
        "title": "Data layer service",
        "lines": [
          "tables for everything"
        ],
        "tone": "bad",
        "badge": "by layer"
      }
    ],
    "arrows": [
      {
        "from": "l",
        "to": "g",
        "label": "every feature",
        "tone": "bad",
        "ly": -12
      },
      {
        "from": "g",
        "to": "t",
        "label": "every feature",
        "tone": "bad",
        "ly": -12
      }
    ],
    "note": "Splitting by technical layer (a web service, a logic service, a data service) is the common mistake: every feature still needs all three, so teams cannot work or deploy alone. Split by business capability instead: what the business does, such as holding accounts or moving money."
  },
  {
    "h": 270,
    "line": "one word, three meanings",
    "result": {
      "text": "each bounded context has its own model",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "a",
        "x": 14,
        "y": 100,
        "w": 204,
        "title": "Accounts context",
        "lines": [
          "Customer =",
          "verified identity"
        ],
        "tone": "ok"
      },
      {
        "id": "c",
        "x": 238,
        "y": 100,
        "w": 204,
        "title": "Cards context",
        "lines": [
          "Customer =",
          "cardholder with limits"
        ],
        "tone": "ok"
      },
      {
        "id": "k",
        "x": 462,
        "y": 100,
        "w": 204,
        "title": "Marketing context",
        "lines": [
          "Customer =",
          "segment and consent"
        ],
        "tone": "ok"
      }
    ],
    "note": "Domain-driven design gives a way to find the boundaries: a bounded context is the area inside which a word has one precise meaning. \"Customer\" is a verified identity to Accounts, a cardholder with limits to Cards, and a segment for marketing. Each context gets its own model."
  },
  {
    "h": 330,
    "line": "context map",
    "result": {
      "text": "API, event and anti-corruption layer",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "p",
        "x": 20,
        "y": 125,
        "w": 190,
        "title": "Payments context",
        "lines": [
          "moves money"
        ],
        "tone": "new"
      },
      {
        "id": "a",
        "x": 480,
        "y": 125,
        "w": 180,
        "title": "Accounts context",
        "lines": [
          "owns balances"
        ],
        "tone": "ok"
      },
      {
        "id": "n",
        "x": 20,
        "y": 245,
        "w": 190,
        "title": "Notifications context",
        "lines": [
          "sends messages"
        ],
        "tone": "none"
      },
      {
        "id": "c",
        "x": 480,
        "y": 245,
        "w": 180,
        "title": "Cards context",
        "lines": [
          "anti-corruption layer"
        ],
        "tone": "ok",
        "badge": "translates"
      }
    ],
    "arrows": [
      {
        "from": "p",
        "to": "a",
        "label": "API call",
        "tone": "ok",
        "ly": -10
      },
      {
        "from": "p",
        "to": "n",
        "label": "event",
        "tone": "ok",
        "ly": 0,
        "fs": "b",
        "ts": "t",
        "lx": 20
      },
      {
        "from": "c",
        "to": "a",
        "label": "via translation",
        "tone": "ok",
        "ly": 0,
        "fs": "t",
        "ts": "b",
        "lx": 50
      }
    ],
    "note": "A context map shows how the contexts relate. Payments calls Accounts through its API. Payments publishes events that Notifications consumes. Cards uses an anti-corruption layer to translate the Accounts model into its own, so a change in Accounts does not leak into Cards."
  }
];

const strangler = [
  {
    "h": 270,
    "line": "facade in front of the monolith",
    "result": {
      "text": "nothing changes for users",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "c",
        "x": 14,
        "y": 100,
        "w": 150,
        "title": "Mobile app",
        "lines": [
          "all requests"
        ],
        "tone": "new"
      },
      {
        "id": "g",
        "x": 245,
        "y": 100,
        "w": 180,
        "title": "API gateway",
        "lines": [
          "facade, routes",
          "by path"
        ],
        "tone": "ok",
        "badge": "new"
      },
      {
        "id": "m",
        "x": 500,
        "y": 100,
        "w": 165,
        "title": "Legacy monolith",
        "lines": [
          "handles everything"
        ],
        "tone": "warn"
      }
    ],
    "arrows": [
      {
        "from": "c",
        "to": "g",
        "label": "request",
        "tone": "ok",
        "ly": -10
      },
      {
        "from": "g",
        "to": "m",
        "label": "/*",
        "tone": "warn",
        "ly": -10
      }
    ],
    "note": "The strangler fig pattern migrates without a big-bang rewrite. First put a facade in front of the monolith, such as an API gateway or reverse proxy. At the start it only forwards every request to the monolith, so nothing changes for users."
  },
  {
    "h": 330,
    "line": "route /notifications to a new service",
    "result": {
      "text": "the first slice is extracted",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "g",
        "x": 20,
        "y": 125,
        "w": 180,
        "title": "API gateway",
        "lines": [
          "route by path"
        ],
        "tone": "ok"
      },
      {
        "id": "n",
        "x": 470,
        "y": 40,
        "w": 190,
        "title": "Notification service",
        "lines": [
          "new, owns its data"
        ],
        "tone": "new",
        "badge": "extracted"
      },
      {
        "id": "m",
        "x": 470,
        "y": 215,
        "w": 190,
        "title": "Legacy monolith",
        "lines": [
          "everything else"
        ],
        "tone": "warn"
      }
    ],
    "arrows": [
      {
        "from": "g",
        "to": "n",
        "label": "/notifications",
        "tone": "ok",
        "ly": -10,
        "fs": "r",
        "ts": "l",
        "ff": 0.3
      },
      {
        "from": "g",
        "to": "m",
        "label": "the rest",
        "tone": "warn",
        "ly": 14,
        "fs": "r",
        "ts": "l",
        "ff": 0.7
      }
    ],
    "note": "Pick a slice with clear boundaries and low risk, such as notifications. Build it as a new service and switch the route for /notifications to it. The rest of the traffic still goes to the monolith. If the new service misbehaves, switch the route back."
  },
  {
    "h": 340,
    "line": "extract payments next",
    "result": {
      "text": "both sides stay in step with events",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "g",
        "x": 14,
        "y": 40,
        "w": 170,
        "title": "API gateway",
        "lines": [
          "route by path"
        ],
        "tone": "ok"
      },
      {
        "id": "p",
        "x": 490,
        "y": 40,
        "w": 170,
        "title": "Payment service",
        "lines": [
          "new"
        ],
        "tone": "new",
        "badge": "extracted"
      },
      {
        "id": "m",
        "x": 14,
        "y": 225,
        "w": 170,
        "title": "Legacy monolith",
        "lines": [
          "shrinking"
        ],
        "tone": "warn"
      }
    ],
    "strips": [
      {
        "id": "e",
        "x": 250,
        "y": 237,
        "cell": 56,
        "slots": 3,
        "items": [
          {
            "t": "chg-1",
            "tone": "ok"
          },
          {
            "t": "chg-2",
            "tone": "ok"
          }
        ],
        "title": "Change events"
      }
    ],
    "arrows": [
      {
        "from": "g",
        "to": "p",
        "label": "/payments",
        "tone": "ok",
        "ly": -10
      },
      {
        "from": "g",
        "to": "m",
        "label": "the rest",
        "tone": "warn",
        "ly": 0,
        "fs": "b",
        "ts": "t",
        "lx": 30
      },
      {
        "from": "m",
        "to": "e",
        "label": "publish",
        "tone": "ok",
        "ly": -10
      },
      {
        "from": "e",
        "to": "p",
        "label": "consume",
        "tone": "ok",
        "ly": 0,
        "fs": "r",
        "ts": "b",
        "lx": 30
      }
    ],
    "note": "Keep extracting slices, riskier ones later, such as payments. During the move both sides may need the same data, so the old code and the new service are kept in step, with events or change data capture, until the monolith no longer needs it."
  },
  {
    "h": 330,
    "line": "the last route has moved",
    "result": {
      "text": "switch the monolith off",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "g",
        "x": 20,
        "y": 125,
        "w": 170,
        "title": "API gateway",
        "lines": [
          "all routes"
        ],
        "tone": "ok"
      },
      {
        "id": "a",
        "x": 470,
        "y": 30,
        "w": 190,
        "title": "Account service",
        "lines": [
          "extracted"
        ],
        "tone": "ok"
      },
      {
        "id": "p",
        "x": 470,
        "y": 125,
        "w": 190,
        "title": "Payment service",
        "lines": [
          "extracted"
        ],
        "tone": "ok"
      },
      {
        "id": "n",
        "x": 470,
        "y": 220,
        "w": 190,
        "title": "Notification service",
        "lines": [
          "extracted"
        ],
        "tone": "ok"
      }
    ],
    "arrows": [
      {
        "from": "g",
        "to": "a",
        "label": "/accounts",
        "tone": "ok",
        "ly": -10,
        "fs": "r",
        "ts": "l",
        "ff": 0.15
      },
      {
        "from": "g",
        "to": "p",
        "label": "/payments",
        "tone": "ok",
        "ly": 14,
        "fs": "r",
        "ts": "l",
        "ff": 0.5
      },
      {
        "from": "g",
        "to": "n",
        "label": "/notifications",
        "tone": "ok",
        "ly": 24,
        "fs": "r",
        "ts": "l",
        "ff": 0.85
      }
    ],
    "note": "When the last route has moved, the monolith receives no traffic and can be switched off. The migration was a series of small, reversible steps, each one shippable, and the business never waited for a rewrite to finish."
  }
];

const database = [
  {
    "h": 270,
    "line": "SELECT ... JOIN account",
    "result": {
      "text": "the payment service reads account tables",
      "tone": "bad"
    },
    "cards": [
      {
        "id": "p",
        "x": 20,
        "y": 100,
        "w": 220,
        "title": "Payment service",
        "lines": [
          "SELECT ... JOIN account"
        ],
        "tone": "bad",
        "badge": "tight coupling"
      },
      {
        "id": "d",
        "x": 440,
        "y": 90,
        "w": 220,
        "title": "Shared database",
        "lines": [
          "account and payment",
          "tables"
        ],
        "tone": "warn",
        "shape": "db"
      }
    ],
    "arrows": [
      {
        "from": "p",
        "to": "d",
        "label": "reads account tables",
        "tone": "bad",
        "ly": -10
      }
    ],
    "note": "The payment code reads the account tables directly with a join. As long as that works, the payment service is not independent: a change to the account schema breaks it, and both must deploy together."
  },
  {
    "h": 330,
    "line": "GET /accounts/42",
    "result": {
      "text": "the API is the only way in",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "p",
        "x": 14,
        "y": 125,
        "w": 180,
        "title": "Payment service",
        "lines": [
          "asks for the balance"
        ],
        "tone": "new"
      },
      {
        "id": "a",
        "x": 260,
        "y": 125,
        "w": 170,
        "title": "Account service",
        "lines": [
          "owns account tables"
        ],
        "tone": "ok",
        "badge": "API"
      },
      {
        "id": "d",
        "x": 480,
        "y": 115,
        "w": 185,
        "title": "Shared database",
        "lines": [
          "still one database"
        ],
        "tone": "warn",
        "shape": "db"
      }
    ],
    "arrows": [
      {
        "from": "p",
        "to": "a",
        "label": "GET /accounts/42",
        "tone": "ok",
        "ly": -12
      },
      {
        "from": "a",
        "to": "d",
        "label": "reads, writes",
        "tone": "ok",
        "ly": -10
      }
    ],
    "note": "Step one: stop reading the other team's tables. Account data is reached through the Account service's API, which becomes the only way in. The schema behind it can now change freely, as long as the API stays the same."
  },
  {
    "h": 330,
    "line": "AccountChanged events",
    "result": {
      "text": "a local copy, slightly stale",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "a",
        "x": 14,
        "y": 125,
        "w": 190,
        "title": "Account service",
        "lines": [
          "publishes",
          "AccountChanged"
        ],
        "tone": "ok"
      },
      {
        "id": "p",
        "x": 470,
        "y": 125,
        "w": 195,
        "title": "Payment service",
        "lines": [
          "local copy of what",
          "it needs"
        ],
        "tone": "new",
        "badge": "own copy"
      }
    ],
    "strips": [
      {
        "id": "e",
        "x": 250,
        "y": 137,
        "cell": 52,
        "slots": 3,
        "items": [
          {
            "t": "acc-1",
            "tone": "ok"
          },
          {
            "t": "acc-2",
            "tone": "ok"
          }
        ],
        "title": "Event stream: account events"
      }
    ],
    "arrows": [
      {
        "from": "a",
        "to": "e",
        "label": "publish",
        "tone": "ok",
        "ly": -10
      },
      {
        "from": "e",
        "to": "p",
        "label": "update copy",
        "tone": "ok",
        "ly": -10
      }
    ],
    "note": "Step two: calling the API for every payment is slow and couples availability. Where a service needs data often, it keeps its own copy, fed by events from the owner, and accepts that the copy is slightly stale. For exact checks it still calls the owner."
  },
  {
    "h": 330,
    "line": "one schema, then one database each",
    "result": {
      "text": "no cross-service joins left",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "a",
        "x": 20,
        "y": 40,
        "w": 190,
        "title": "Account service",
        "lines": [
          "owns its data"
        ],
        "tone": "ok"
      },
      {
        "id": "x",
        "x": 450,
        "y": 30,
        "w": 200,
        "title": "Account database",
        "lines": [
          "own schema"
        ],
        "tone": "ok",
        "badge": "split",
        "shape": "db"
      },
      {
        "id": "p",
        "x": 20,
        "y": 215,
        "w": 190,
        "title": "Payment service",
        "lines": [
          "owns its data"
        ],
        "tone": "ok"
      },
      {
        "id": "y",
        "x": 450,
        "y": 205,
        "w": 200,
        "title": "Payment database",
        "lines": [
          "own schema"
        ],
        "tone": "ok",
        "badge": "split",
        "shape": "db"
      }
    ],
    "arrows": [
      {
        "from": "a",
        "to": "x",
        "label": "reads, writes",
        "tone": "ok",
        "ly": -10
      },
      {
        "from": "p",
        "to": "y",
        "label": "reads, writes",
        "tone": "ok",
        "ly": -10
      }
    ],
    "note": "Step three: each service gets its own schema, then its own database. Cross-service foreign keys and joins are gone; consistency across services uses sagas and events. Do the cut in this order, so every step can be released and rolled back."
  }
];

const modular = [
  {
    "h": 330,
    "line": "a big ball of mud",
    "result": {
      "text": "every part calls every part",
      "tone": "bad"
    },
    "cards": [
      {
        "id": "a",
        "x": 14,
        "y": 40,
        "w": 190,
        "title": "Accounts code",
        "lines": [
          "calls everything"
        ],
        "tone": "bad"
      },
      {
        "id": "p",
        "x": 476,
        "y": 40,
        "w": 190,
        "title": "Payments code",
        "lines": [
          "calls everything"
        ],
        "tone": "bad"
      },
      {
        "id": "c",
        "x": 245,
        "y": 230,
        "w": 190,
        "title": "Cards code",
        "lines": [
          "calls everything"
        ],
        "tone": "bad"
      }
    ],
    "arrows": [
      {
        "from": "a",
        "to": "p",
        "label": "any class",
        "tone": "bad",
        "ly": -10
      },
      {
        "from": "p",
        "to": "c",
        "label": "any class",
        "tone": "bad",
        "ly": 0,
        "fs": "b",
        "ts": "r",
        "lx": 50
      },
      {
        "from": "c",
        "to": "a",
        "label": "any class",
        "tone": "bad",
        "ly": 0,
        "fs": "l",
        "ts": "b",
        "lx": -50
      }
    ],
    "note": "A big ball of mud: every part calls every other part and shares tables. Splitting this into services would just turn tangled method calls into tangled network calls, which are slower and fail more."
  },
  {
    "h": 330,
    "line": "public interface only",
    "result": {
      "text": "a test enforces the boundaries",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "a",
        "x": 245,
        "y": 40,
        "w": 190,
        "title": "Accounts module",
        "lines": [
          "public interface only"
        ],
        "tone": "ok"
      },
      {
        "id": "p",
        "x": 14,
        "y": 225,
        "w": 190,
        "title": "Payments module",
        "lines": [
          "public interface only"
        ],
        "tone": "ok"
      },
      {
        "id": "c",
        "x": 476,
        "y": 225,
        "w": 190,
        "title": "Cards module",
        "lines": [
          "public interface only"
        ],
        "tone": "ok"
      }
    ],
    "arrows": [
      {
        "from": "p",
        "to": "a",
        "label": "interface",
        "tone": "ok",
        "ly": 0,
        "fs": "t",
        "ts": "l",
        "lx": -30
      },
      {
        "from": "c",
        "to": "a",
        "label": "interface",
        "tone": "ok",
        "ly": 0,
        "fs": "t",
        "ts": "r",
        "lx": 30
      }
    ],
    "note": "A modular monolith keeps one deployable but gives each business module a public interface and hides everything else. Other modules may call only that interface, and a build or architecture test enforces it. Spring Modulith is one tool for this."
  },
  {
    "h": 330,
    "line": "each module owns its tables",
    "result": {
      "text": "still one program, with clear seams",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "a",
        "x": 20,
        "y": 50,
        "w": 190,
        "title": "Accounts module",
        "lines": [
          "accounts schema"
        ],
        "tone": "ok"
      },
      {
        "id": "p",
        "x": 20,
        "y": 215,
        "w": 190,
        "title": "Payments module",
        "lines": [
          "payments schema"
        ],
        "tone": "ok"
      },
      {
        "id": "d",
        "x": 440,
        "y": 120,
        "w": 220,
        "title": "One database",
        "lines": [
          "one schema per module"
        ],
        "tone": "ok",
        "shape": "db"
      }
    ],
    "arrows": [
      {
        "from": "a",
        "to": "d",
        "label": "own tables",
        "tone": "ok",
        "ly": -10,
        "fs": "r",
        "ts": "l",
        "tf": 0.3
      },
      {
        "from": "p",
        "to": "d",
        "label": "own tables",
        "tone": "ok",
        "ly": 14,
        "fs": "r",
        "ts": "l",
        "tf": 0.7
      }
    ],
    "note": "Each module also owns its tables and no other module reads them. Modules talk through interfaces or in-process events. The system is still one program with fast calls and simple transactions, but the seams are where services would be cut."
  },
  {
    "h": 330,
    "line": "extract only when needed",
    "result": {
      "text": "the boundary already exists",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "g",
        "x": 20,
        "y": 125,
        "w": 180,
        "title": "API gateway",
        "lines": [
          "routes /payments"
        ],
        "tone": "none"
      },
      {
        "id": "p",
        "x": 470,
        "y": 40,
        "w": 190,
        "title": "Payment service",
        "lines": [
          "extracted when needed"
        ],
        "tone": "new",
        "badge": "extracted"
      },
      {
        "id": "m",
        "x": 470,
        "y": 215,
        "w": 190,
        "title": "Remaining monolith",
        "lines": [
          "accounts, cards"
        ],
        "tone": "ok"
      }
    ],
    "arrows": [
      {
        "from": "g",
        "to": "p",
        "label": "/payments",
        "tone": "ok",
        "ly": -10,
        "fs": "r",
        "ts": "l",
        "ff": 0.3
      },
      {
        "from": "g",
        "to": "m",
        "label": "the rest",
        "tone": "ok",
        "ly": 14,
        "fs": "r",
        "ts": "l",
        "ff": 0.7
      }
    ],
    "note": "Only when a module needs different scaling, a different team or a different release pace do you extract it into a service. Because the boundary already exists, the move is mostly mechanical. If it never needs to move, you saved the cost of distribution."
  }
];

export const DECOMPOSITION_SCENES = [
  { id: 'boundaries', label: "Finding the boundaries", title: "Split by business capability, not by technical layer", stage: MsBoardStage, frames: boundaries },
  { id: 'strangler', label: "Strangler fig", title: "Replace the monolith one slice at a time", stage: MsBoardStage, frames: strangler },
  { id: 'database', label: "Splitting the database", title: "The database is the hardest part to cut", stage: MsBoardStage, frames: database },
  { id: 'modular', label: "Modular monolith first", title: "Clean boundaries inside one deployable come first", stage: MsBoardStage, frames: modular },
];
