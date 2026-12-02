import { Link, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AccountDetailPage } from './pages/AccountDetail';
import { NewTransferPage } from './pages/NewTransfer';
import { SummaryPage } from './pages/Summary';
import { TransfersPage } from './pages/Transfers';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<SummaryPage />} />
        <Route path="accounts/:id" element={<AccountDetailPage />} />
        <Route path="transfers" element={<TransfersPage />} />
        <Route path="transfers/new" element={<NewTransferPage />} />
        <Route
          path="*"
          element={
            <section className="page">
              <h1>Page not found</h1>
              <p><Link to="/">Back to overview</Link></p>
            </section>
          }
        />
      </Route>
    </Routes>
  );
}
