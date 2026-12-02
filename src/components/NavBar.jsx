import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function NavBar() {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()

  const links = [
    { to: '/workorders',   label: 'Work Orders' },
    { to: '/shelf',        label: 'Shelf View' },
    { to: '/import',       label: 'Import' },
    { to: '/settings',     label: 'Settings' },
    ...(user?.role === 'wizard' ? [{ to: '/crystalball', label: '🔮 Crystal Ball' }] : []),
  ]

  return (
    <nav className="bg-gray-900 text-white px-6 py-4 flex items-center justify-between shrink-0 gap-4">
      <div className="flex items-center gap-6 min-w-0">
        <span className="font-bold text-lg tracking-tight whitespace-nowrap shrink-0 text-white">
          Velocity Operations
        </span>
        <div className="flex gap-1 flex-wrap">
          {links.map(({ to, label }) => (
            <Link
              key={to}
              to={to}
              className={`text-sm px-3 py-2 rounded transition-colors whitespace-nowrap ${
                pathname.startsWith(to) ? 'bg-gray-700 text-white' : 'text-gray-300 hover:bg-gray-800'
              }`}
            >
              {label}
            </Link>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-3 text-sm shrink-0">
        <span className="text-gray-400 whitespace-nowrap">
          {user?.username}
          {' · '}
          <span className={user?.role === 'wizard' ? 'text-yellow-400' : 'text-blue-400'}>
            {user?.role === 'wizard' ? 'Wizard' : 'Apprentice'}
          </span>
        </span>
        <button
          onClick={logout}
          className="px-3 py-2 rounded bg-gray-700 hover:bg-gray-600 transition-colors"
        >
          Sign Out
        </button>
      </div>
    </nav>
  )
}
