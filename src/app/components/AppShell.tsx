'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'

interface UserProfile {
  id: string
  first_name: string
  last_name: string
  full_name: string
  role: 'super_admin' | 'brand_admin' | 'manager' | 'agent'
  brand_org_id?: string
  territory?: string
}

const agentLinks = [
  { href: '/agent', label: 'Chat', icon: '💬' },
  { href: '/agent/stores', label: 'My Stores', icon: '🏪' },
  { href: '/agent/map', label: 'Map', icon: '🗺️' },
  { href: '/agent/visits', label: 'Visits', icon: '📋' },
  { href: '/agent/activity', label: 'Activity', icon: '📊' },
]

const adminLinks = [
  { href: '/admin', label: 'Dashboard', icon: '📈' },
  { href: '/admin/stores', label: 'Stores', icon: '🏪' },
  { href: '/admin/surveys', label: 'Surveys', icon: '📝' },
  { href: '/admin/planograms', label: 'Planograms', icon: '📐' },
  { href: '/admin/reports', label: 'Reports', icon: '📊' },
]

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const router = useRouter()
  const pathname = usePathname()
  const supabase = createClient()

  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }

      const { data: profileData } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, full_name, role, brand_org_id, territory')
        .eq('id', user.id)
        .single()

      if (profileData) {
        setProfile(profileData)
      }
      setLoading(false)
    }
    getUser()
  }, [supabase, router])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--penn-bg)' }}>
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-2 border-[var(--penn-accent)] border-t-transparent rounded-full animate-spin" />
          <span className="text-[var(--penn-text-muted)] text-sm">Loading Penn...</span>
        </div>
      </div>
    )
  }

  if (!profile) return null

  const isAgent = profile.role === 'agent'
  const links = isAgent ? agentLinks : adminLinks

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--penn-bg)' }}>
      {/* Sidebar */}
      <aside
        className="flex flex-col border-r transition-all duration-200 ease-in-out flex-shrink-0"
        style={{
          width: sidebarOpen ? 'var(--sidebar-width)' : 'var(--sidebar-collapsed)',
          background: 'var(--penn-surface)',
          borderColor: 'var(--penn-border)',
        }}
      >
        {/* Logo */}
        <div
          className="flex items-center gap-3 px-4 border-b flex-shrink-0"
          style={{ height: 'var(--topbar-height)', borderColor: 'var(--penn-border)' }}
        >
          <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ background: 'var(--penn-accent)' }}
          >
            <span className="text-white font-bold text-sm">P</span>
          </div>
          {sidebarOpen && (
            <span className="font-semibold text-[var(--penn-text)] text-base tracking-tight">
              Penn
            </span>
          )}
        </div>

        {/* Nav Links */}
        <nav className="flex-1 py-3 px-2 overflow-y-auto">
          <div className="space-y-0.5">
            {links.map((link) => {
              const isActive = pathname === link.href ||
                (link.href !== '/agent' && link.href !== '/admin' && pathname.startsWith(link.href))
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                    isActive
                      ? 'text-white'
                      : 'text-[var(--penn-text-secondary)] hover:text-[var(--penn-text)] hover:bg-[var(--penn-surface-hover)]'
                  }`}
                  style={isActive ? { background: 'var(--penn-accent-subtle)', color: 'var(--penn-accent-hover)' } : {}}
                >
                  <span className="text-base flex-shrink-0">{link.icon}</span>
                  {sidebarOpen && <span>{link.label}</span>}
                </Link>
              )
            })}
          </div>
        </nav>

        {/* Sidebar toggle */}
        <div className="px-2 pb-2 flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm text-[var(--penn-text-muted)] hover:text-[var(--penn-text-secondary)] hover:bg-[var(--penn-surface-hover)] transition-colors"
          >
            <span>{sidebarOpen ? '◀' : '▶'}</span>
            {sidebarOpen && <span>Collapse</span>}
          </button>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header
          className="flex items-center justify-between px-6 border-b flex-shrink-0"
          style={{
            height: 'var(--topbar-height)',
            background: 'var(--penn-surface)',
            borderColor: 'var(--penn-border)',
          }}
        >
          <div className="flex items-center gap-3">
            {/* Mobile sidebar toggle */}
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden text-[var(--penn-text-secondary)] hover:text-[var(--penn-text)]"
            >
              ☰
            </button>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium"
                style={{ background: 'var(--penn-accent-subtle)', color: 'var(--penn-accent-hover)' }}
              >
                {profile.first_name[0]}{profile.last_name[0]}
              </div>
              <div className="hidden sm:block">
                <div className="text-sm font-medium text-[var(--penn-text)]">
                  {profile.first_name} {profile.last_name}
                </div>
              </div>
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded text-xs font-medium"
                style={{ background: 'var(--penn-accent-subtle)', color: 'var(--penn-accent-hover)' }}
              >
                {profile.role.replace('_', ' ')}
              </span>
            </div>
            <button
              onClick={handleLogout}
              className="text-sm text-[var(--penn-text-muted)] hover:text-[var(--penn-text)] transition-colors"
            >
              Logout
            </button>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-hidden">
          {children}
        </main>
      </div>
    </div>
  )
}
