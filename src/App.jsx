import { HashRouter, Routes, Route } from 'react-router-dom';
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
import RootEntry from './pages/RootEntry.jsx';
import LegacyStart from './pages/LegacyStart.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<RootEntry />} />
        <Route path="/legacy-start" element={<LegacyStart />} />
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
        <Route path="/dashboard" element={<AdminDashboard />} />
        <Route path="/account" element={<Account />} />
        <Route path="/share" element={<QuestShare />} />
      </Routes>
    </HashRouter>
  );
}
