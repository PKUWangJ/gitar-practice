import { ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ToastHost from './components/ToastHost';
import { useAppStore } from './store';
import Onboarding from './pages/Onboarding';
import Today from './pages/Today';
import Method from './pages/Method';
import Session from './pages/Session';
import Progress from './pages/Progress';
import Library from './pages/Library';
import Settings from './pages/Settings';

function RequireProfile({ children }: { children: ReactNode }) {
  const profile = useAppStore((s) => s.profile);
  if (!profile) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}

function OnboardingGate() {
  const profile = useAppStore((s) => s.profile);
  if (profile) return <Navigate to="/" replace />;
  return <Onboarding />;
}

/**
 * 路由（HashRouter，便于后续 Electron / file:// 部署）：
 * /onboarding 基线评估（已有档案时跳回 /）；/session 全屏练习；/ 今日计划；/progress；/library；/settings。
 * 没有 profile 时，除 /onboarding 外全部重定向到 /onboarding。
 */
export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/onboarding" element={<OnboardingGate />} />
        <Route
          path="/session"
          element={
            <RequireProfile>
              <Session />
            </RequireProfile>
          }
        />
        <Route
          element={
            <RequireProfile>
              <Layout />
            </RequireProfile>
          }
        >
          <Route path="/" element={<Today />} />
          <Route path="/method" element={<Method />} />
          <Route path="/progress" element={<Progress />} />
          <Route path="/library" element={<Library />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ToastHost />
    </HashRouter>
  );
}