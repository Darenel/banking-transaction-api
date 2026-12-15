# Banking Transaction API

A local banking simulator built with Spring Boot, PostgreSQL and React.

![Demo account balances grouped by PEN and USD with recent transfers below](docs/screenshots/account-overview.png)

Transfers between accounts in the same currency create a debit and a credit. Retrying a transfer uses the original idempotency key, even after a page reload.

## When a transfer is retried

A timeout can leave the sender unsure whether a transfer went through. The client keeps the original key across reloads. The [integration test](backend/src/test/java/dev/darenel/banking/BankingIntegrationTest.java) sends two requests with the same key concurrently and checks that only one transfer is recorded.

~~~mermaid
flowchart LR
    UI[React transfer form] -->|Transfer key| API[Spring Boot]
    API -->|Debit and credit| DB[(PostgreSQL)]
~~~

**Local verification · 14 Dec 2026** — 22 frontend tests across three files. Inspect the [client utilities](frontend/src/lib/lib.test.ts). From `frontend/`, run `npm ci` and `npm test`. The Java integration suite runs separately with `mvn -B verify` in `backend/` and requires Docker.

[View the case study](https://darenel.dev/work/banking-transaction-api)

## Run locally

```bash
cd backend
docker compose -p banking-transaction-api up --build -d
cd ../frontend
npm ci
npm run dev
```

Open [the simulator](http://localhost:5174). The API listens on port 8090. All accounts and balances are demo data.

See the [API guide](backend/README.md) and the [frontend guide and verification steps](frontend/README.md). The backend smoke test runs with `python smoke.py` from `backend/`.

## Screenshots

![Transfer confirmation dialog showing both demo accounts and an amount of PEN 150.75](docs/screenshots/transfer-confirmation.png)

*The confirmation dialog shows who sends and receives the PEN 150.75 transfer.*

![Account ledger showing debit and credit entries with signed PEN amounts](docs/screenshots/account-ledger.png)

*Outgoing and incoming transfers appear as separate entries for the selected account.*
