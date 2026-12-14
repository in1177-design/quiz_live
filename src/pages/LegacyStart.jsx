// The old Quiz Live start screen ("choose a screen"), kept inside the app shell so its three entry
// points (join as player, manage quizzes, host remote) stay reachable. Route: /#/legacy-start.
import { Link } from 'react-router-dom';
import { Button, Card, PageHeader } from '../ui';
import AppFrame from '../components/AppFrame.jsx';

export default function LegacyStart() {
  return (
    <AppFrame title="מסך פתיחה ישן">
      <PageHeader title="מסך הפתיחה של חידון חי" />
      <Card>
        <div style={{ display: 'grid', gap: 12, maxWidth: 360 }}>
          <Button as={Link} to="/join" icon="phone" variant="primary" block>הצטרפות כשחקן/ית</Button>
          <Button as={Link} to="/admin" icon="grid" variant="secondary" block>ניהול חידונים</Button>
          <Button as={Link} to="/remote" icon="presenter" variant="secondary" block>שלט מנחה</Button>
        </div>
      </Card>
    </AppFrame>
  );
}
