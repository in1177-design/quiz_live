import { HashRouter, Routes, Route, Link } from 'react-router-dom';
import Admin from './pages/Admin.jsx';
import Presenter from './pages/Presenter.jsx';
import Player from './pages/Player.jsx';
import Remote from './pages/Remote.jsx';
import Slide12 from './pages/Slide12.jsx';
import QuestPlay from './pages/QuestPlay.jsx';
import QuestHost from './pages/QuestHost.jsx';
import QuestShare from './pages/QuestShare.jsx';
import QuestGallery from './pages/QuestGallery.jsx';
import StyleGuide from './pages/StyleGuide.jsx';
import ShellDemo from './pages/ShellDemo.jsx';
import ShellPreview from './pages/ShellPreview.jsx';
import AdminUsers from './pages/AdminUsers.jsx';
import Account from './pages/Account.jsx';
import AuthDemo from './pages/AuthDemo.jsx';
import EventJoin from './pages/EventJoin.jsx';

function Home() {
  return (
    <div className="screen" style={{ justifyContent: 'center' }}>
      <div className="card pop-in" style={{ textAlign: 'center', maxWidth: 420 }}>
        <div className="title" style={{ fontSize: 34, marginBottom: 8 }}>🎉 חידון חי</div>
        <div className="dim" style={{ marginBottom: 28 }}>בחרו מסך</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Link to="/join" className="btn" style={{ textDecoration: 'none', textAlign: 'center' }}>
            📱 הצטרפות כשחקן/ית
          </Link>
          <Link to="/admin" className="btn btn-secondary" style={{ textDecoration: 'none', textAlign: 'center' }}>
            ⚙️ ניהול חידונים
          </Link>
          <Link to="/remote" className="btn btn-secondary" style={{ textDecoration: 'none', textAlign: 'center' }}>
            🎮 שלט מנחה
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/present" element={<Presenter />} />
        <Route path="/play" element={<Player />} />
        <Route path="/join" element={<EventJoin />} />
        <Route path="/remote" element={<Remote />} />
        <Route path="/slide-12" element={<Slide12 />} />
        <Route path="/quest" element={<QuestPlay />} />
        <Route path="/quest-host" element={<QuestHost />} />
        <Route path="/gallery" element={<QuestGallery />} />
        <Route path="/style" element={<StyleGuide />} />
        <Route path="/shell" element={<ShellDemo />} />
        <Route path="/shell-preview" element={<ShellPreview />} />
        <Route path="/auth" element={<AuthDemo />} />
        <Route path="/users" element={<AdminUsers />} />
        <Route path="/account" element={<Account />} />
        <Route path="/share" element={<QuestShare />} />
      </Routes>
    </HashRouter>
  );
}
