// The app's front door ("/"): real sign-in (Google / email, same screens as #/account). Once signed in,
// goes straight to "המשחקים שלי". Players do not need an account: they join by link or code at /join.
import { Link, Navigate } from 'react-router-dom';
import AccountGate from '../components/AccountGate.jsx';

export default function RootEntry() {
  return (
    <AccountGate badge={false}>
      <Navigate to="/admin" replace />
      <div dir="rtl" style={{ textAlign: 'center', padding: 16 }}><Link to="/join">הצטרפות כשחקן/ית</Link></div>
    </AccountGate>
  );
}
