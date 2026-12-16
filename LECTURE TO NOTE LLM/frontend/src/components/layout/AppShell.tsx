import { Link, NavLink } from 'react-router-dom';
import { useAppStore } from '../../stores/appStore';
import { Button } from '../ui/Primitives';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { sidebarOpen, toggleSidebar, theme, toggleTheme } = useAppStore();

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[radial-gradient(circle_at_top_left,#e8f1fb,transparent_40%),linear-gradient(180deg,#f7f8fa,#eef2f6)] dark:bg-[radial-gradient(circle_at_top_left,#243247,transparent_40%),linear-gradient(180deg,#1b2029,#151922)]">
      <header className="z-30 h-14 shrink-0 border-b border-ink-200/80 bg-white/90 backdrop-blur dark:border-ink-700 dark:bg-ink-900/90">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-3">
            <button
              className="btn-ghost px-2 lg:hidden"
              onClick={toggleSidebar}
              aria-label="Toggle history sidebar"
            >
              ☰
            </button>
            <Link to="/app" className="font-display text-lg font-semibold tracking-tight text-ink-900 dark:text-white">
              LECTURE TO NOTE
            </Link>
            <span className="hidden text-sm text-ink-500 sm:inline">Turn Lectures Into Knowledge.</span>
          </div>
          <nav className="flex items-center gap-1">
            <NavLink to="/app" className={({ isActive }) => `btn-ghost ${isActive ? 'bg-ink-100 dark:bg-ink-800' : ''}`} end>
              Home
            </NavLink>
            <NavLink to="/app/upload" className={({ isActive }) => `btn-ghost ${isActive ? 'bg-ink-100 dark:bg-ink-800' : ''}`}>
              Upload
            </NavLink>
            <NavLink to="/app/tools" className={({ isActive }) => `btn-ghost ${isActive ? 'bg-ink-100 dark:bg-ink-800' : ''}`}>
              ASK ME
            </NavLink>
            <NavLink to="/app/settings" className={({ isActive }) => `btn-ghost ${isActive ? 'bg-ink-100 dark:bg-ink-800' : ''}`}>
              Settings
            </NavLink>
            <Button variant="ghost" onClick={toggleTheme} aria-label="Toggle theme">
              {theme === 'light' ? 'Dark' : 'Light'}
            </Button>
          </nav>
        </div>
      </header>

      <div className="mx-auto flex min-h-0 w-full max-w-[1600px] flex-1 overflow-hidden">
        {/* Mobile overlay */}
        {sidebarOpen ? (
          <button
            className="fixed inset-0 z-30 bg-ink-900/40 lg:hidden"
            aria-label="Close sidebar"
            onClick={() => useAppStore.getState().setSidebarOpen(false)}
          />
        ) : null}
        {children}
      </div>
    </div>
  );
}
