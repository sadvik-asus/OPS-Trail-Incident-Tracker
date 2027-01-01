# OpsTrail

OpsTrail is a MERN incident tracker for DevOps teams. It records service incidents, tracks their status and timeline, and summarizes active incidents and resolution times.

## Table of Contents

1. [Name and Short Description](#1-name-and-short-description)
2. [Problem It Solves](#2-problem-it-solves)
3. [Features and Functionality](#3-features-and-functionality)
4. [Tech Stack](#4-tech-stack)
5. [Architecture](#5-architecture)
6. [Status Workflow](#6-status-workflow)
7. [Folder Structure](#7-folder-structure)
8. [Data Model](#8-data-model)
9. [API Endpoints](#9-api-endpoints)
10. [Setup, Installation and Environment Variables](#10-setup-installation-and-environment-variables)
11. [How to Run the App and Tests](#11-how-to-run-the-app-and-tests)
12. [Screenshots or Demo Link](#12-screenshots-or-demo-link)
13. [Known Limitations](#13-known-limitations)
14. [AI Development Experience](#14-ai-development-experience)

---

## 1. Name and Short Description

**OpsTrail** keeps incident details, status changes, resolution notes, and investigation updates together for DevOps teams.

## 2. Problem It Solves

Operational incident context can become fragmented across chat threads and handoffs. OpsTrail gives a team one place to record what happened, which service was affected, how severe it was, the current status, and what was done to resolve it.

## 3. Features and Functionality

- Create, view, update, and delete incidents.
- Record a title, service, severity, description, and resolution note.
- Search incident titles and service names; filter by status and severity.
- Browse the incident list with pagination.
- Track status-change and user-added timeline entries.
- Enforce status transitions on the server and require a fix note to resolve.
- Derive `resolvedAt` on the server and clear it when a resolved incident is reopened.
- View dashboard totals, active incident severity counts, and average resolution duration.
- Receive consistent JSON error responses from the API.
- Light and dark theme toggle with a glass-style UI

## 4. Tech Stack

| Area     | Technologies                              |
| -------- | ----------------------------------------- |
| Client   | React 18, React Router 6, Axios, Vite     |
| Server   | Node.js, Express 4                        |
| Database | MongoDB, Mongoose 8                       |
| Tests    | Jest 29, Supertest, mongodb-memory-server |

## 5. Architecture

The React client calls the Express API. Routes validate requests and pass them to controllers; controllers call incident services, which use the Mongoose model to read and write MongoDB documents. The API computes dashboard statistics from incident records.

```mermaid
flowchart LR
  Browser[React client] -->|HTTP /api| Express[Express app]
  Express --> Routes[Incident routes and validators]
  Routes --> Controllers[Controllers]
  Controllers --> Services[Incident service]
  Services --> Model[Mongoose Incident model]
  Model --> Mongo[(MongoDB)]
```

## 6. Status Workflow

```mermaid
stateDiagram-v2
  [*] --> Open
  Open --> Investigating
  Investigating --> Resolved: fix note required
  Resolved --> Investigating: reopen
```

Only the transitions shown are accepted when changing an incident's status. Invalid transitions return HTTP `409 Conflict`. Missing resolution notes and invalid request fields return HTTP `400 Bad Request`. Resolving records a server-generated resolution time; reopening clears it.

## 7. Folder Structure

```text
.
├── client/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── api/                 # Axios incident API functions
│       ├── components/          # Layout, forms, cards, feedback, styles
│       ├── hooks/               # Incident and dashboard data hooks
│       ├── pages/               # Dashboard, list, create, detail
│       ├── utils/
│       ├── App.jsx
│       └── main.jsx
├── server/
│   ├── .env.example
│   ├── package.json
│   ├── server.js
│   ├── src/
│   │   ├── config/              # MongoDB connection
│   │   ├── controllers/
│   │   ├── middleware/          # Central error and 404 handlers
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   └── validators/
│   └── tests/                   # Jest setup and Supertest API tests
├── docs/
│   └── screenshots/
└── README.md
```

## 8. Data Model

Each `Incident` is a Mongoose document with timestamps:

| Field                        | Type   | Details                                                            |
| ---------------------------- | ------ | ------------------------------------------------------------------ |
| `title`                    | String | Required, trimmed, maximum 200 characters                          |
| `service`                  | String | Required, trimmed, maximum 100 characters                          |
| `severity`                 | String | Required: `Low`, `Medium`, `High`, or `Critical`           |
| `description`              | String | Required, trimmed                                                  |
| `status`                   | String | `Open`, `Investigating`, or `Resolved`; defaults to `Open` |
| `fixNote`                  | String | Optional; required when resolving                                  |
| `timeline`                 | Array  | Entries contain a required `note` and a date `at`              |
| `resolvedAt`               | Date   | Set by the server on resolution and cleared on reopening           |
| `createdAt`, `updatedAt` | Date   | Managed by Mongoose timestamps                                     |

Clients cannot provide `timeline` or `resolvedAt` when creating or updating incidents. Timeline notes are added through the dedicated endpoint.

## 9. API Endpoints

All endpoints are under `/api`. Successful responses use `{ "success": true, "data": ... }`; errors use `{ "success": false, "error": { "code": 400, "message": "..." } }`.

| Method             | Path                            | Purpose                                                                                                 |
| ------------------ | ------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `GET`            | `/api/health`                 | Health check                                                                                            |
| `GET`            | `/api/incidents/stats`        | Dashboard statistics                                                                                    |
| `GET`            | `/api/incidents`              | List incidents; supports `search`, `status`, `severity`, `page`, and `limit` query parameters |
| `POST`           | `/api/incidents`              | Create an incident                                                                                      |
| `GET`            | `/api/incidents/:id`          | Get one incident                                                                                        |
| `PUT`, `PATCH` | `/api/incidents/:id`          | Update allowed incident fields                                                                          |
| `POST`           | `/api/incidents/:id/timeline` | Add a timeline note                                                                                     |
| `DELETE`         | `/api/incidents/:id`          | Delete an incident                                                                                      |

Example create request:

```json
{
  "title": "Elevated API latency",
  "service": "Checkout",
  "severity": "High",
  "description": "Requests exceeded the latency objective."
}
```

Example validation error:

```json
{
  "success": false,
  "error": {
    "code": 400,
    "message": "severity must be one of: Low, Medium, High, Critical"
  }
}
```

The stats response includes `bySeverity` counts for non-resolved incidents, `totalCreated`, `totalResolved`, and `avgResolutionTime` in seconds.

## 10. Setup, Installation and Environment Variables

Requirements: Node.js/npm and Docker (or a MongoDB instance).

Start a local MongoDB container with the requested command:

```sh
docker run -d --name opstrail-mongo -p 27017:27017 mongo:7
```

Copy the example environment files:

```sh
cp server/.env.example server/.env
cp client/.env.example client/.env
```

The server reads `PORT` and `MONGO_URI`. The example also lists `MONGO_URI_TEST` and `JWT_SECRET`; the current app has no authentication and the Jest setup uses mongodb-memory-server for its test database. The Vite development server proxies `/api` to `http://localhost:4000`; the client API currently uses the relative `/api` base URL.

Environment values in the examples:

| Variable           | Example                                     | Used for                                                        |
| ------------------ | ------------------------------------------- | --------------------------------------------------------------- |
| `PORT`           | `4000`                                    | Express listening port                                          |
| `MONGO_URI`      | `mongodb://localhost:27017/opstrail`      | MongoDB connection used by the server                           |
| `MONGO_URI_TEST` | `mongodb://localhost:27017/opstrail_test` | Listed example setting; current tests use an in-memory MongoDB  |
| `JWT_SECRET`     | `change-me`                               | Listed example setting; authentication is not implemented       |
| `VITE_API_URL`   | `http://localhost:4000/api`               | Listed client example setting; current API client uses `/api` |

Install dependencies in each app directory:

```sh
cd server
npm install
cd ../client
npm install
```

## 11. How to Run the App and Tests

Run the API from the repository root in one terminal:

```sh
cd server
npm run dev
```

Run the client in another terminal:

```sh
cd client
npm run dev
```

Open the local URL printed by Vite. The development server proxies API requests to the server on port `4000` by default.

Run the server test suite:

```sh
cd server
npm test
```

The tests use Jest, Supertest, and an in-memory MongoDB instance. Build the client for production with:

```sh
cd client
npm run build
```

## 12. Screenshots or Demo Link

Screenshots are not available yet. Add the image files at the paths below to have them display here:

### Dashboard

![OpsTrail dashboard](docs/screenshots/dashboard.png)

### Incident list

![OpsTrail incident list](docs/screenshots/incident-list.png)

### New incident form

![OpsTrail new incident form](docs/screenshots/new-incident.png)

### Incident detail

![OpsTrail incident detail](docs/screenshots/incident-detail.png)

## 13. Known Limitations

- There is no user authentication or authorization.
- The client has no automated test suite; the current tests cover the server API.
- The client API client uses a relative `/api` base URL; `VITE_API_URL` is present in the example file but is not currently read by the client code.
- `MONGO_URI_TEST` is present in the server example file, while tests currently connect to mongodb-memory-server.
- Screenshot files have not been added yet.

## 14. AI Development Experience

AI tools used: **Code0** (with **OpenRouter** and **Copilot**) and **Claude** for guidance and review.

### 1. Planning: backend statistics and protected fields

The plan was revised to compute dashboard statistics in the backend and protect `resolvedAt` and `timeline` from client-supplied values.

**What I verified myself:** I read the updated plan and checked it included backend stats and protected fields before approving it.[Add your verification notes here

### 2. Bug fix: `resolvedAt` overwritten during save

A review found that the Incident model restored the original `resolvedAt` after status-change logic had set the server-derived value. Code0 moved the restore before status-change handling.

**What I verified myself:** I resolved an incident in the app and confirmed the resolved time appeared.

### 3. Testing: save lookup and invalid-transition errors

Tests exposed an invalid model lookup when saving an existing incident and HTTP 500 responses for invalid status moves. Code0 fixed the model lookup and the error status handling.

**What I verified myself:** I ran `npm test` myself and confirmed all 9 tests passed across 2 suites.

### 4. Correction: invalid transitions must return HTTP 409

Invalid moves initially returned HTTP 400 instead of the planned HTTP 409. This was corrected, and all 9 server tests passed.

**What I verified myself:** I reran the tests in my own terminal and all 9 passed with the updated status code.
