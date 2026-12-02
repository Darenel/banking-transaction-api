# Banking web client

React 18, TypeScript, Vite, React Router and TanStack Query. The overview groups balances by currency. Account details show each debit or credit and its counterparty.

## Run

Start the API using the [backend guide](../backend/README.md), then run `npm ci` and `npm run dev` in this directory. Open [localhost:5174](http://localhost:5174). Vite forwards relative requests under `/api/v1` to port 8090.

Run `npm run typecheck`, `npm test` and `npm run build` to verify the client. With the API running, `npm run api:types` exports the OpenAPI types.

## Amounts and retries

The client preserves decimal tokens before parsing JSON and calculates in integer cents with BigInt. It sends the amount as an exact JSON number. After a successful transfer it refreshes balances and ledger entries from the API.

A network error, a timeout or a server error leaves the result unknown. The client stores the key and request body in session storage and locks the fields. A manual retry sends both unchanged, including after a reload. Editing the accounts or amount starts a different intent.

## Check against the API

1. Verify the overview on a fresh database: Ana PEN 1,500.00, Luis PEN 800.00 and Camila USD 500.00. Check the separate currency totals.
2. Select Ana as the source. Only Luis should be available as a destination. Reject 1.234, then review and confirm 10.50. Check balances of PEN 1,489.50 and PEN 810.50.
3. Open both accounts. Find the debit for Ana and the matching credit for Luis. Check the counterparties.
4. Attempt a transfer of 999999 from Luis to Ana. Expect insufficient funds and unchanged balances.
5. Prepare a transfer and stop the API with `docker compose -p banking-transaction-api stop api` in the backend directory. Submit, check the locked fields, start the API and retry with the same key. Verify a single new history entry.
6. Repeat the outage and reload the page before retrying. Check that the original key and amount survive and that the transfer appears once.
