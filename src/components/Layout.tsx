import { NavLink, Outlet } from 'react-router-dom';

const NAV = [
  { to: '/', label: '今日计划', end: true },
  { to: '/method', label: '方法', end: false },
  { to: '/progress', label: '进度', end: false },
  { to: '/library', label: '练习库', end: false },
  { to: '/settings', label: '设置', end: false },
];

/** 主布局：顶部导航 + 页面内容（练习页为全屏模式，不使用本布局） */
export default function Layout() {
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            ♪
          </span>
          <span className="brand-name">吉他每日练习</span>
        </div>
        <nav className="app-nav" aria-label="主导航">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
      <footer className="app-footer">数据仅保存在本机浏览器 · 离线可用</footer>
    </div>
  );
}