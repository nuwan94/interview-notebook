// Frame data for the "Service communication and API gateway" walk-through, drawn by MsBoardStage:
// services as cards, queues as strips of message cells, and arrows with labels.

import { MsBoardStage } from './MsBoardStage.jsx';

const styles = [
  {
    "h": 250,
    "line": "POST /payments",
    "result": {
      "text": "JSON over HTTP",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "m",
        "x": 14,
        "y": 100,
        "w": 170,
        "title": "Mobile app",
        "lines": [
          "POST /payments"
        ],
        "tone": "new"
      },
      {
        "id": "g",
        "x": 255,
        "y": 100,
        "w": 170,
        "title": "API gateway",
        "lines": [
          "public REST API"
        ],
        "tone": "ok",
        "badge": "JSON"
      },
      {
        "id": "p",
        "x": 495,
        "y": 100,
        "w": 170,
        "title": "Payment service",
        "lines": [
          "returns 201 Created"
        ],
        "tone": "ok"
      }
    ],
    "arrows": [
      {
        "from": "m",
        "to": "g",
        "label": "HTTPS",
        "tone": "ok",
        "ly": -10
      },
      {
        "from": "g",
        "to": "p",
        "label": "REST",
        "tone": "ok",
        "ly": -10
      }
    ],
    "note": "REST over HTTP with JSON is the default for APIs that outside clients use. It is simple, readable, cacheable and works with every tool. The caller sends a request and waits for the answer."
  },
  {
    "h": 250,
    "line": "GetBalance(request)",
    "result": {
      "text": "typed, compact, HTTP/2",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "p",
        "x": 30,
        "y": 100,
        "w": 200,
        "title": "Payment service",
        "lines": [
          "generated client"
        ],
        "tone": "new"
      },
      {
        "id": "a",
        "x": 400,
        "y": 100,
        "w": 230,
        "title": "Account service",
        "lines": [
          "generated server"
        ],
        "tone": "ok",
        "badge": "Protobuf, HTTP/2"
      }
    ],
    "arrows": [
      {
        "from": "p",
        "to": "a",
        "label": "gRPC GetBalance",
        "tone": "ok",
        "ly": -10
      }
    ],
    "note": "gRPC suits calls between your own services. The contract is a .proto file that generates typed client and server code, messages are compact binary (Protobuf) over HTTP/2, and it supports streaming. It is fast and strict, but harder to inspect than JSON and not natively callable from a browser."
  },
  {
    "h": 330,
    "line": "publish PaymentCompleted",
    "result": {
      "text": "the sender does not wait",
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
          "publishes",
          "PaymentCompleted"
        ],
        "tone": "new"
      },
      {
        "id": "n",
        "x": 500,
        "y": 40,
        "w": 170,
        "title": "Notification service",
        "lines": [
          "reacts later"
        ],
        "tone": "none"
      },
      {
        "id": "r",
        "x": 500,
        "y": 215,
        "w": 170,
        "title": "Reporting service",
        "lines": [
          "reacts later"
        ],
        "tone": "none"
      }
    ],
    "strips": [
      {
        "id": "k",
        "x": 245,
        "y": 137,
        "cell": 56,
        "slots": 3,
        "items": [
          {
            "t": "pay-1",
            "tone": "ok"
          },
          {
            "t": "pay-2",
            "tone": "ok"
          }
        ],
        "title": "Kafka topic: payment-events"
      }
    ],
    "arrows": [
      {
        "from": "p",
        "to": "k",
        "label": "publish",
        "tone": "ok",
        "ly": -10
      },
      {
        "from": "k",
        "to": "n",
        "label": "consume",
        "tone": "ok",
        "ly": -10,
        "fs": "r",
        "ts": "l",
        "ff": 0.3
      },
      {
        "from": "k",
        "to": "r",
        "label": "consume",
        "tone": "ok",
        "ly": 14,
        "fs": "r",
        "ts": "l",
        "ff": 0.7
      }
    ],
    "note": "Events over a broker are asynchronous: the sender publishes a fact and carries on, and consumers react in their own time. The services are decoupled in time and a slow consumer does not slow the sender. The price is eventual consistency and harder debugging."
  },
  {
    "h": 250,
    "line": "gateway -> B -> C -> D",
    "result": {
      "text": "the slowest link sets the pace",
      "tone": "bad"
    },
    "cards": [
      {
        "id": "a",
        "x": 14,
        "y": 100,
        "w": 130,
        "title": "Gateway call",
        "lines": [
          "request"
        ],
        "tone": "new"
      },
      {
        "id": "b",
        "x": 168,
        "y": 100,
        "w": 130,
        "title": "Service B",
        "lines": [
          "waits for C"
        ],
        "tone": "warn"
      },
      {
        "id": "c",
        "x": 322,
        "y": 100,
        "w": 130,
        "title": "Service C",
        "lines": [
          "waits for D"
        ],
        "tone": "warn"
      },
      {
        "id": "e",
        "x": 476,
        "y": 100,
        "w": 130,
        "title": "Service D",
        "lines": [
          "slow"
        ],
        "tone": "bad",
        "badge": "slowest link"
      }
    ],
    "arrows": [
      {
        "from": "a",
        "to": "b",
        "label": "",
        "tone": "warn",
        "ly": -10
      },
      {
        "from": "b",
        "to": "c",
        "label": "",
        "tone": "warn",
        "ly": -10
      },
      {
        "from": "c",
        "to": "e",
        "label": "",
        "tone": "bad",
        "ly": -10
      }
    ],
    "note": "A chain of synchronous calls multiplies both latency and failure. If five services each answer in 50 ms and are 99.9 percent available, the request takes 250 ms and succeeds only about 99.5 percent of the time, and any one slow service slows them all. Keep chains short and use events where an immediate answer is not needed."
  }
];

const gateway = [
  {
    "h": 330,
    "line": "no gateway",
    "result": {
      "text": "the client knows every service",
      "tone": "bad"
    },
    "cards": [
      {
        "id": "m",
        "x": 20,
        "y": 125,
        "w": 190,
        "title": "Mobile app",
        "lines": [
          "knows every address"
        ],
        "tone": "bad"
      },
      {
        "id": "a",
        "x": 470,
        "y": 30,
        "w": 190,
        "title": "Account service",
        "lines": [
          "own login check"
        ],
        "tone": "warn"
      },
      {
        "id": "c",
        "x": 470,
        "y": 125,
        "w": 190,
        "title": "Card service",
        "lines": [
          "own login check"
        ],
        "tone": "warn"
      },
      {
        "id": "p",
        "x": 470,
        "y": 220,
        "w": 190,
        "title": "Payment service",
        "lines": [
          "own login check"
        ],
        "tone": "warn"
      }
    ],
    "arrows": [
      {
        "from": "m",
        "to": "a",
        "label": "call 1",
        "tone": "bad",
        "ly": -10,
        "fs": "r",
        "ts": "l",
        "ff": 0.15
      },
      {
        "from": "m",
        "to": "c",
        "label": "call 2",
        "tone": "bad",
        "ly": 14,
        "fs": "r",
        "ts": "l",
        "ff": 0.5
      },
      {
        "from": "m",
        "to": "p",
        "label": "call 3",
        "tone": "bad",
        "ly": 22,
        "fs": "r",
        "ts": "l",
        "ff": 0.85
      }
    ],
    "note": "Without a gateway each client calls every service directly. Clients must know all the addresses, each service has to do its own authentication and rate limiting, and a screen that needs three services makes three calls over a slow mobile network."
  },
  {
    "h": 300,
    "line": "one front door",
    "result": {
      "text": "TLS, auth, rate limit and routing once",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "m",
        "x": 20,
        "y": 110,
        "w": 170,
        "title": "Mobile app",
        "lines": [
          "one address"
        ],
        "tone": "new"
      },
      {
        "id": "g",
        "x": 250,
        "y": 110,
        "w": 190,
        "title": "API gateway",
        "lines": [
          "TLS, auth,",
          "rate limit, routing"
        ],
        "tone": "ok",
        "badge": "front door"
      },
      {
        "id": "a",
        "x": 500,
        "y": 40,
        "w": 160,
        "title": "Account service",
        "lines": [
          "private"
        ],
        "tone": "ok"
      },
      {
        "id": "c",
        "x": 500,
        "y": 195,
        "w": 160,
        "title": "Card service",
        "lines": [
          "private"
        ],
        "tone": "ok"
      }
    ],
    "arrows": [
      {
        "from": "m",
        "to": "g",
        "label": "HTTPS",
        "tone": "ok",
        "ly": -10
      },
      {
        "from": "g",
        "to": "a",
        "label": "/accounts",
        "tone": "ok",
        "ly": -10,
        "fs": "r",
        "ts": "l",
        "ff": 0.3
      },
      {
        "from": "g",
        "to": "c",
        "label": "/cards",
        "tone": "ok",
        "ly": 14,
        "fs": "r",
        "ts": "l",
        "ff": 0.7
      }
    ],
    "note": "An API gateway is the single entry point. It terminates TLS, authenticates the token, applies rate limits, routes by path, adds a correlation id and logs the request. The services behind it stay simpler and are not exposed to the internet."
  },
  {
    "h": 330,
    "line": "one BFF for each client",
    "result": {
      "text": "each client gets the shape it needs",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "m",
        "x": 20,
        "y": 30,
        "w": 170,
        "title": "Mobile app",
        "lines": [
          "small payloads"
        ],
        "tone": "new"
      },
      {
        "id": "w",
        "x": 20,
        "y": 230,
        "w": 170,
        "title": "Web app",
        "lines": [
          "rich payloads"
        ],
        "tone": "new"
      },
      {
        "id": "x",
        "x": 260,
        "y": 30,
        "w": 170,
        "title": "Mobile BFF",
        "lines": [
          "shaped for mobile"
        ],
        "tone": "ok",
        "badge": "BFF"
      },
      {
        "id": "y",
        "x": 260,
        "y": 230,
        "w": 170,
        "title": "Web BFF",
        "lines": [
          "shaped for web"
        ],
        "tone": "ok",
        "badge": "BFF"
      },
      {
        "id": "s",
        "x": 500,
        "y": 130,
        "w": 160,
        "title": "Account service",
        "lines": [
          "shared"
        ],
        "tone": "ok"
      }
    ],
    "arrows": [
      {
        "from": "m",
        "to": "x",
        "label": "request",
        "tone": "ok",
        "ly": -10
      },
      {
        "from": "w",
        "to": "y",
        "label": "request",
        "tone": "ok",
        "ly": -10
      },
      {
        "from": "x",
        "to": "s",
        "label": "API",
        "tone": "ok",
        "ly": -10,
        "fs": "r",
        "ts": "l",
        "tf": 0.3
      },
      {
        "from": "y",
        "to": "s",
        "label": "API",
        "tone": "ok",
        "ly": 14,
        "fs": "r",
        "ts": "l",
        "tf": 0.7
      }
    ],
    "note": "A backend for frontend (BFF) is a small gateway built for one kind of client. The mobile BFF returns small, combined responses to save bandwidth; the web BFF returns richer data. Each client team owns its BFF, so one client's needs do not distort the shared services."
  },
  {
    "h": 330,
    "line": "API composition in the BFF",
    "result": {
      "text": "one call in, three out, in parallel",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "x",
        "x": 20,
        "y": 125,
        "w": 190,
        "title": "Mobile BFF",
        "lines": [
          "one call in,",
          "three out"
        ],
        "tone": "ok"
      },
      {
        "id": "a",
        "x": 480,
        "y": 30,
        "w": 180,
        "title": "Account service",
        "lines": [
          "balance"
        ],
        "tone": "ok"
      },
      {
        "id": "c",
        "x": 480,
        "y": 125,
        "w": 180,
        "title": "Card service",
        "lines": [
          "card status"
        ],
        "tone": "ok"
      },
      {
        "id": "o",
        "x": 480,
        "y": 220,
        "w": 180,
        "title": "Offers service",
        "lines": [
          "optional, may fail"
        ],
        "tone": "warn"
      }
    ],
    "arrows": [
      {
        "from": "x",
        "to": "a",
        "label": "parallel",
        "tone": "ok",
        "ly": -10,
        "fs": "r",
        "ts": "l",
        "ff": 0.15
      },
      {
        "from": "x",
        "to": "c",
        "label": "parallel",
        "tone": "ok",
        "ly": 14,
        "fs": "r",
        "ts": "l",
        "ff": 0.5
      },
      {
        "from": "x",
        "to": "o",
        "label": "parallel, optional",
        "tone": "warn",
        "ly": 24,
        "fs": "r",
        "ts": "l",
        "ff": 0.85
      }
    ],
    "note": "API composition: the BFF calls several services in parallel and merges the answers into one response, so the client makes one call. It sets a timeout for each call and returns a partial result when an optional service fails. Keep business rules out of the gateway: it routes and composes, it does not decide."
  }
];

const contracts = [
  {
    "h": 330,
    "line": "GET /payments/1",
    "result": {
      "text": "two callers depend on three fields",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "p",
        "x": 220,
        "y": 30,
        "w": 240,
        "title": "Payment API v1",
        "lines": [
          "accountId, amount, status"
        ],
        "tone": "ok",
        "badge": "contract"
      },
      {
        "id": "m",
        "x": 20,
        "y": 215,
        "w": 190,
        "title": "Mobile app",
        "lines": [
          "reads status"
        ],
        "tone": "none"
      },
      {
        "id": "r",
        "x": 470,
        "y": 215,
        "w": 190,
        "title": "Reporting service",
        "lines": [
          "reads amount"
        ],
        "tone": "none"
      }
    ],
    "arrows": [
      {
        "from": "m",
        "to": "p",
        "label": "GET",
        "tone": "ok",
        "ly": 0,
        "fs": "t",
        "ts": "b",
        "ff": 0.5,
        "tf": 0.2,
        "lx": -26
      },
      {
        "from": "r",
        "to": "p",
        "label": "GET",
        "tone": "ok",
        "ly": 0,
        "fs": "t",
        "ts": "b",
        "ff": 0.5,
        "tf": 0.8,
        "lx": 26
      }
    ],
    "note": "An API is a contract. The payment service returns accountId, amount and status, and the mobile app and the reporting service both depend on those fields. Callers are deployed on their own schedule, so you cannot change the contract and fix them all at once."
  },
  {
    "h": 330,
    "line": "add an optional field: currency",
    "result": {
      "text": "additive: old callers keep working",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "p",
        "x": 220,
        "y": 30,
        "w": 240,
        "title": "Payment API",
        "lines": [
          "adds optional currency"
        ],
        "tone": "new",
        "badge": "additive"
      },
      {
        "id": "m",
        "x": 20,
        "y": 215,
        "w": 190,
        "title": "Mobile app",
        "lines": [
          "ignores currency"
        ],
        "tone": "ok"
      },
      {
        "id": "r",
        "x": 470,
        "y": 215,
        "w": 190,
        "title": "Reporting service",
        "lines": [
          "ignores currency"
        ],
        "tone": "ok"
      }
    ],
    "arrows": [
      {
        "from": "m",
        "to": "p",
        "label": "still works",
        "tone": "ok",
        "ly": 0,
        "fs": "t",
        "ts": "b",
        "ff": 0.5,
        "tf": 0.2,
        "lx": -40
      },
      {
        "from": "r",
        "to": "p",
        "label": "still works",
        "tone": "ok",
        "ly": 0,
        "fs": "t",
        "ts": "b",
        "ff": 0.5,
        "tf": 0.8,
        "lx": 40
      }
    ],
    "note": "Backward compatible changes are safe: add an optional field, add a new endpoint, accept more input. Old callers ignore what they do not know. Callers must be tolerant readers: ignore unknown fields rather than failing on them."
  },
  {
    "h": 330,
    "line": "rename amount to total",
    "result": {
      "text": "breaking: the reporting service fails",
      "tone": "bad"
    },
    "cards": [
      {
        "id": "p",
        "x": 220,
        "y": 30,
        "w": 240,
        "title": "Payment API",
        "lines": [
          "amount renamed to total"
        ],
        "tone": "bad",
        "badge": "breaking"
      },
      {
        "id": "r",
        "x": 470,
        "y": 215,
        "w": 190,
        "title": "Reporting service",
        "lines": [
          "amount is missing"
        ],
        "tone": "bad",
        "badge": "fails"
      }
    ],
    "arrows": [
      {
        "from": "r",
        "to": "p",
        "label": "reads amount",
        "tone": "bad",
        "ly": 0,
        "fs": "t",
        "ts": "b",
        "ff": 0.5,
        "tf": 0.8,
        "lx": 40
      }
    ],
    "note": "Breaking changes are not safe: removing or renaming a field, changing a type, making an optional field required, or changing the meaning of a value. The reporting service reads amount, which is now called total, and fails."
  },
  {
    "h": 330,
    "line": "/v1 stays, /v2 is added",
    "result": {
      "text": "run both until nobody uses v1",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "v1",
        "x": 250,
        "y": 20,
        "w": 220,
        "title": "Payment API v1",
        "lines": [
          "deprecated, still served"
        ],
        "tone": "warn",
        "badge": "sunset date"
      },
      {
        "id": "v2",
        "x": 250,
        "y": 230,
        "w": 220,
        "title": "Payment API v2",
        "lines": [
          "total, currency"
        ],
        "tone": "ok",
        "badge": "new"
      },
      {
        "id": "r",
        "x": 20,
        "y": 125,
        "w": 180,
        "title": "Reporting service",
        "lines": [
          "migrates when ready"
        ],
        "tone": "new"
      }
    ],
    "arrows": [
      {
        "from": "r",
        "to": "v1",
        "label": "today",
        "tone": "warn",
        "ly": -10,
        "fs": "r",
        "ts": "l",
        "ff": 0.3
      },
      {
        "from": "r",
        "to": "v2",
        "label": "after migration",
        "tone": "ok",
        "ly": 14,
        "fs": "r",
        "ts": "l",
        "ff": 0.7
      }
    ],
    "note": "When a breaking change is needed, run the old and the new version side by side: /v1 stays while /v2 is added. Announce a deprecation date, watch the traffic on v1 and switch it off only when nobody uses it. Versioning can be in the path, a header or the media type; the path is the simplest."
  },
  {
    "h": 280,
    "line": "consumer-driven contract test",
    "result": {
      "text": "a failing check blocks the release",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "c",
        "x": 14,
        "y": 100,
        "w": 190,
        "title": "Consumer test",
        "lines": [
          "expects amount",
          "and status"
        ],
        "tone": "new",
        "badge": "writes it"
      },
      {
        "id": "f",
        "x": 255,
        "y": 100,
        "w": 170,
        "title": "Pact file",
        "lines": [
          "the agreed contract"
        ],
        "tone": "ok"
      },
      {
        "id": "p",
        "x": 470,
        "y": 100,
        "w": 195,
        "title": "Provider build",
        "lines": [
          "verifies the contract"
        ],
        "tone": "ok",
        "badge": "CI gate"
      }
    ],
    "arrows": [
      {
        "from": "c",
        "to": "f",
        "label": "publish",
        "tone": "ok",
        "ly": -10
      },
      {
        "from": "f",
        "to": "p",
        "label": "verify",
        "tone": "ok",
        "ly": -10
      }
    ],
    "note": "Consumer-driven contract tests catch breaks before release. Each consumer writes down what it needs from the provider (a Pact file). The provider's build replays those expectations against the real code, and a failing check blocks the release."
  }
];

const discovery = [
  {
    "h": 300,
    "line": "http://10.0.1.5:8080 ?",
    "result": {
      "text": "addresses change within minutes",
      "tone": "warn"
    },
    "cards": [
      {
        "id": "p",
        "x": 20,
        "y": 110,
        "w": 200,
        "title": "Payment service",
        "lines": [
          "needs the card service"
        ],
        "tone": "new"
      },
      {
        "id": "i",
        "x": 470,
        "y": 40,
        "w": 190,
        "title": "Card instance 1",
        "lines": [
          "10.0.1.5"
        ],
        "tone": "ok"
      },
      {
        "id": "j",
        "x": 470,
        "y": 190,
        "w": 190,
        "title": "Card instance 2",
        "lines": [
          "10.0.2.9"
        ],
        "tone": "ok"
      }
    ],
    "arrows": [
      {
        "from": "p",
        "to": "i",
        "label": "hard-coded?",
        "tone": "warn",
        "ly": -10,
        "fs": "r",
        "ts": "l",
        "ff": 0.3
      },
      {
        "from": "p",
        "to": "j",
        "label": "hard-coded?",
        "tone": "warn",
        "ly": 14,
        "fs": "r",
        "ts": "l",
        "ff": 0.7
      }
    ],
    "note": "In a cloud platform instances are created, moved and destroyed all the time, and each gets a new address. A fixed list of addresses in configuration is out of date within minutes. Callers need a way to find healthy instances by service name."
  },
  {
    "h": 330,
    "line": "client-side discovery",
    "result": {
      "text": "register, heartbeat, look up",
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
          "looks up,",
          "picks one"
        ],
        "tone": "new"
      },
      {
        "id": "r",
        "x": 250,
        "y": 125,
        "w": 190,
        "title": "Service registry",
        "lines": [
          "card-service:",
          "two instances"
        ],
        "tone": "ok",
        "badge": "Eureka, Consul"
      },
      {
        "id": "i",
        "x": 490,
        "y": 40,
        "w": 180,
        "title": "Card instance 1",
        "lines": [
          "registers, heartbeats"
        ],
        "tone": "ok"
      },
      {
        "id": "j",
        "x": 490,
        "y": 215,
        "w": 180,
        "title": "Card instance 2",
        "lines": [
          "registers, heartbeats"
        ],
        "tone": "ok"
      }
    ],
    "arrows": [
      {
        "from": "p",
        "to": "r",
        "label": "lookup",
        "tone": "ok",
        "ly": -10
      },
      {
        "from": "i",
        "to": "r",
        "label": "register",
        "tone": "ok",
        "ly": -12,
        "fs": "l",
        "ts": "r",
        "tf": 0.25
      },
      {
        "from": "j",
        "to": "r",
        "label": "register",
        "tone": "ok",
        "ly": 16,
        "fs": "l",
        "ts": "r",
        "tf": 0.75
      }
    ],
    "note": "With client-side discovery each instance registers itself in a registry (Eureka, Consul) and sends heartbeats. The caller asks the registry for the instances of \"card-service\", then picks one itself, balancing the load in the client."
  },
  {
    "h": 330,
    "line": "instance 2 stops its heartbeats",
    "result": {
      "text": "the registry removes it",
      "tone": "warn"
    },
    "cards": [
      {
        "id": "p",
        "x": 14,
        "y": 125,
        "w": 180,
        "title": "Payment service",
        "lines": [
          "uses instance 1"
        ],
        "tone": "ok"
      },
      {
        "id": "r",
        "x": 250,
        "y": 125,
        "w": 190,
        "title": "Service registry",
        "lines": [
          "removed instance 2"
        ],
        "tone": "warn"
      },
      {
        "id": "i",
        "x": 490,
        "y": 40,
        "w": 180,
        "title": "Card instance 1",
        "lines": [
          "healthy"
        ],
        "tone": "ok"
      },
      {
        "id": "j",
        "x": 490,
        "y": 215,
        "w": 180,
        "title": "Card instance 2",
        "lines": [
          "failed health check"
        ],
        "tone": "bad",
        "badge": "down"
      }
    ],
    "arrows": [
      {
        "from": "p",
        "to": "r",
        "label": "lookup",
        "tone": "ok",
        "ly": -10
      },
      {
        "from": "i",
        "to": "r",
        "label": "heartbeat",
        "tone": "ok",
        "ly": -12,
        "fs": "l",
        "ts": "r",
        "tf": 0.25
      },
      {
        "from": "j",
        "to": "r",
        "label": "no heartbeat",
        "tone": "bad",
        "ly": 16,
        "fs": "l",
        "ts": "r",
        "tf": 0.75
      }
    ],
    "note": "When an instance stops sending heartbeats or fails its health check, the registry removes it and callers stop being sent to it. Health checks are what make discovery safe, and callers should still handle a stale entry with a timeout and a retry on another instance."
  },
  {
    "h": 330,
    "line": "http://card-service",
    "result": {
      "text": "the platform finds the ready pods",
      "tone": "ok"
    },
    "cards": [
      {
        "id": "p",
        "x": 14,
        "y": 125,
        "w": 190,
        "title": "Payment service",
        "lines": [
          "http://card-service"
        ],
        "tone": "new"
      },
      {
        "id": "s",
        "x": 260,
        "y": 125,
        "w": 190,
        "title": "Kubernetes Service",
        "lines": [
          "stable name",
          "and address"
        ],
        "tone": "ok",
        "badge": "server-side"
      },
      {
        "id": "i",
        "x": 500,
        "y": 40,
        "w": 160,
        "title": "Card pod 1",
        "lines": [
          "ready"
        ],
        "tone": "ok"
      },
      {
        "id": "j",
        "x": 500,
        "y": 215,
        "w": 160,
        "title": "Card pod 2",
        "lines": [
          "ready"
        ],
        "tone": "ok"
      }
    ],
    "arrows": [
      {
        "from": "p",
        "to": "s",
        "label": "DNS name",
        "tone": "ok",
        "ly": -10
      },
      {
        "from": "s",
        "to": "i",
        "label": "balances",
        "tone": "ok",
        "ly": -10,
        "fs": "r",
        "ts": "l",
        "ff": 0.3
      },
      {
        "from": "s",
        "to": "j",
        "label": "balances",
        "tone": "ok",
        "ly": 14,
        "fs": "r",
        "ts": "l",
        "ff": 0.7
      }
    ],
    "note": "On Kubernetes you rarely need a separate registry. A Service gives a stable name (card-service) and a virtual address; the platform tracks the ready pods behind it and balances the calls. This is server-side discovery: the caller just uses the name, and the platform does the rest."
  }
];

export const COMMUNICATION_SCENES = [
  { id: 'styles', label: "REST, gRPC or events", title: "Three ways for services to talk", stage: MsBoardStage, frames: styles },
  { id: 'gateway', label: "API gateway and BFF", title: "One front door for clients, shaped for each client", stage: MsBoardStage, frames: gateway },
  { id: 'contracts', label: "Contracts and versioning", title: "Change an API without breaking the callers", stage: MsBoardStage, frames: contracts },
  { id: 'discovery', label: "Finding other services", title: "Instances come and go, so addresses cannot be hard-coded", stage: MsBoardStage, frames: discovery },
];
