# Banking Transaction API

A local banking simulator built with Spring Boot, PostgreSQL and React. Transfers between accounts in the same currency create a debit and a credit. Retrying a transfer uses the original idempotency key, even after a page reload.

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
