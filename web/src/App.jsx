import { Routes, Route, Link, Navigate } from 'react-router-dom';
import { AuthProvider } from './lib/auth.jsx';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import Positions from './pages/Positions.jsx';
import PositionDetail from './pages/PositionDetail.jsx';
import Cutoffs from './pages/Cutoffs.jsx';
import Timeline from './pages/Timeline.jsx';
import Policy from './pages/Policy.jsx';
import Match from './pages/Match.jsx';
import Favorites from './pages/Favorites.jsx';
import Blog from './pages/Blog.jsx';
import PostDetail from './pages/PostDetail.jsx';
import PostNew from './pages/PostNew.jsx';
import Changelog from './pages/Changelog.jsx';
import Sources from './pages/Sources.jsx';
import MyFeedback from './pages/MyFeedback.jsx';
import Admin from './pages/Admin.jsx';
import Login from './pages/Login.jsx';
import Reset from './pages/Reset.jsx';
import Settings from './pages/Settings.jsx';

function NotFound() {
  return (
    <div className="py-20 text-center">
      <div className="text-[15px] font-semibold">页面不存在</div>
      <Link to="/" className="mt-3 inline-block text-[13px] text-navy">回到首页</Link>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/reset" element={<Reset />} />
          <Route path="/match" element={<Match />} />
          <Route path="/policy" element={<Policy />} />
          <Route path="/chat" element={<Navigate to="/policy" replace />} />
          <Route path="/timeline" element={<Timeline />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/new" element={<PostNew />} />
          <Route path="/blog/:id" element={<PostDetail />} />
          <Route path="/sources" element={<Sources />} />
          <Route path="/changelog" element={<Changelog />} />
          <Route path="/settings" element={<Settings />} />

          {/* 次级页面：从各功能页进入，不占导航位 */}
          <Route path="/positions" element={<Positions />} />
          <Route path="/positions/:id" element={<PositionDetail />} />
          <Route path="/cutoffs" element={<Cutoffs />} />
          <Route path="/favorites" element={<Favorites />} />
          <Route path="/profile" element={<Navigate to="/match" replace />} />
          <Route path="/feedback" element={<MyFeedback />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
