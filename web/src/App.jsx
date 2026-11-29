import { Routes, Route, Link } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import Positions from './pages/Positions.jsx';
import PositionDetail from './pages/PositionDetail.jsx';
import Cutoffs from './pages/Cutoffs.jsx';
import Timeline from './pages/Timeline.jsx';
import Chat from './pages/Chat.jsx';
import Match from './pages/Match.jsx';
import Profile from './pages/Profile.jsx';
import Favorites from './pages/Favorites.jsx';
import Blog from './pages/Blog.jsx';
import PostDetail from './pages/PostDetail.jsx';
import PostNew from './pages/PostNew.jsx';
import Changelog from './pages/Changelog.jsx';
import Sources from './pages/Sources.jsx';
import MyFeedback from './pages/MyFeedback.jsx';
import Admin from './pages/Admin.jsx';

function NotFound() {
  return (
    <div className="py-20 text-center">
      <div className="text-[15px] font-semibold">页面不存在</div>
      <Link to="/" className="mt-3 inline-block text-[13px] text-brand-600">回到首页</Link>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/positions" element={<Positions />} />
        <Route path="/positions/:id" element={<PositionDetail />} />
        <Route path="/cutoffs" element={<Cutoffs />} />
        <Route path="/timeline" element={<Timeline />} />
        <Route path="/chat" element={<Chat />} />
        <Route path="/match" element={<Match />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/favorites" element={<Favorites />} />
        <Route path="/blog" element={<Blog />} />
        <Route path="/blog/new" element={<PostNew />} />
        <Route path="/blog/:id" element={<PostDetail />} />
        <Route path="/changelog" element={<Changelog />} />
        <Route path="/sources" element={<Sources />} />
        <Route path="/feedback" element={<MyFeedback />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
