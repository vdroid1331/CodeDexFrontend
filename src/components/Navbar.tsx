import { Link, NavLink } from "react-router";

import { useUser } from "../api/session";
import { usePageTheme } from "../hooks/useEditorSettings";
import AccountMenu from "./AccountMenu";
import Icon from "./Icon";
import NotificationBell from "./NotificationBell";

const linkClass = ({ isActive }: { isActive: boolean }) => `ws-link ${isActive ? "font-semibold !text-base-content" : ""}`;

function Navbar() {
  const user = useUser();
  return (
    <header className="border-b border-base-300 bg-base-100">
      <nav className="mx-auto flex h-14 max-w-[1120px] items-center gap-1 px-2 sm:px-4" aria-label="Main">
        <Link to="/" className="ws-logo">
          <Icon name="code" />
          <span className="max-sm:sr-only">CodeDex</span>
        </Link>
        <NavLink to="/problems" className={linkClass}>
          Problems
        </NavLink>
        <NavLink to="/contests" className={linkClass}>
          Contests
        </NavLink>
        {/* The page with the problems has a link, too */}
        <NavLink to="/interviews" className={(state) => `${linkClass(state)} max-lg:!hidden`}>
          Interviews
        </NavLink>
        {/* Phones have no room for it. The page with the problems has a link, too */}
        <NavLink to="/lists" className={(state) => `${linkClass(state)} max-sm:!hidden`}>
          Lists
        </NavLink>
        <NavLink to="/discuss" className={linkClass}>
          Discuss
        </NavLink>
        {/* Phones have no room for it. It is in the account menu, too */}
        {user && (
          <NavLink to="/submissions" className={(state) => `${linkClass(state)} max-sm:!hidden`}>
            Submissions
          </NavLink>
        )}
        <div className="ml-auto flex items-center gap-1">
          <ThemeButton />
          <NotificationBell />
          <AccountMenu className="ws-link" />
        </div>
      </nav>
    </header>
  );
}

export function ThemeButton() {
  const { isDark, toggle } = usePageTheme();
  const label = isDark ? "Use light colors" : "Use dark colors";
  return (
    <button className="ws-icon-button" title={label} aria-label={label} onClick={toggle}>
      <Icon name={isDark ? "sun" : "moon"} />
    </button>
  );
}

export default Navbar;
