# Banking API

Java 21, Spring Boot, PostgreSQL, Flyway and JDBC. The API records transfers and double-entry ledger entries for demo accounts in PEN and USD.

## Run

From this directory:

```sh
docker compose -p banking-transaction-api up --build -d
python smoke.py
```

The API listens on [port 8090](http://localhost:8090/api/v1/accounts). [Swagger UI](http://localhost:8090/docs) lists the endpoints. Run `mvn -B verify` with Docker available for the concurrency tests.

## Endpoints

| Method | Path under /api/v1 | Result |
| --- | --- | --- |
| GET | /accounts | Account owners, currencies and balances |
| GET | /transfers | Transfers, newest first |
| GET | /accounts/{id}/ledger | Debits and credits for one account |
| POST | /transfers | Transfer between two different accounts in the same currency |

Lists accept `limit` and `offset`. Send `fromAccountId`, `toAccountId` and a positive decimal `amount` with up to 14 integer digits and two decimal places. Include an `Idempotency-Key` of up to 128 characters.

## Consistency

A transfer claims its key and locks both accounts in a stable order. Balance changes, the transfer and both ledger entries commit together. Failed requests roll back. Reusing a key with the same body returns the original transfer. A different body returns HTTP 409. Opening balances are fixtures and do not appear in the ledger.

Validation errors return 400, missing accounts return 404, and insufficient funds, currency mismatches and key conflicts return 409. This is an unauthenticated local simulator.
