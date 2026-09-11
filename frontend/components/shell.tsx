'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UserButton } from '@clerk/nextjs';
import {
  BookOpen,
  GraduationCap,
  LayoutDashboard,
  Settings,
  ClipboardCheck,
  MapPin,
} from 'lucide-react';
import type { Profile } from '@ein/contracts';
import { api } from '@/lib/api';
import { t } from '@/lib/messages';
import { ProfileForm } from './profile-form';

const Context = createContext<{ profile: Profile; setProfile: (p: Profile) => void } | null>(null);
export function useProfile() {
  const value = useContext(Context);
  if (!value) throw new Error('Missing profile');
  return value;
}
const links = [
  { href: '/dashboard', label: t('dashboard'), icon: LayoutDashboard },
  { href: '/learn', label: t('learn'), icon: BookOpen },
  { href: '/exams', label: t('exams'), icon: ClipboardCheck },
  { href: '/settings', label: t('settings'), icon: Settings },
];
export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname(),
    [profile, setProfile] = useState<Profile | null>(null),
    [error, setError] = useState('');
  const load = () => {
    setError('');
    api<Profile>('/me')
      .then(setProfile)
      .catch((e) => setError(e.message));
  };
  useEffect(load, []);
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside className="sidebar">
        <Link href="/dashboard" className="brand">
          <GraduationCap /> Einbürgerung
          <span className="brand-dot" />
        </Link>
        <p className="sidebar-sub">Your next chapter</p>
        <nav aria-label="Main navigation">
          {links.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={path.startsWith(href) ? 'page' : undefined}>
              <Icon size={20} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-note">
          <div className="mini-icon">
            <BookOpen size={20} />
          </div>
          <strong>A little, every day.</strong>
          <p>Small steps make a big difference. You&apos;ve got this.</p>
        </div>
        <div className="account">
          <UserButton />
          <span>
            Your account<small>Manage with Clerk</small>
          </span>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <span className="breadcrumb">YOUR LEARNING SPACE</span>
          <span className="state-label">
            <MapPin size={15} />
            {profile?.state ?? 'Welcome'}
          </span>
          <div className="mobile-account">
            <UserButton />
          </div>
        </header>
        <main id="main" className="page-content">
          {error ? (
            <div className="empty-state">
              <h2>We couldn&apos;t connect</h2>
              <p role="alert">{error}</p>
              <button className="button" onClick={load}>
                Retry
              </button>
            </div>
          ) : !profile ? (
            <p className="loading">{t('loading')}</p>
          ) : (
            <Context.Provider value={{ profile, setProfile }}>
              {!profile.state ? <ProfileForm onboarding /> : children}
            </Context.Provider>
          )}
        </main>
        <footer className="app-footer">
          Independent exam practice · Catalog May 2025 · English study translations
        </footer>
      </div>
    </div>
  );
}
