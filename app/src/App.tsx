"use client";

import { useEffect, useMemo, useState } from 'react';
import { SignedIn, SignedOut, SignInButton, SignUpButton, UserButton } from "@clerk/clerk-react";
import Button from '@/components/ui/button';
import Card from '@/components/ui/card';
import Select from '@/components/ui/select';
import Modal from '@/components/ui/modal';
import Tabs from '@/components/ui/tabs';
import Onboarding from '@/components/onboarding/Onboarding';
import Landing from '@/pages/Landing';
import CharacterPage from '@/pages/Character';
import ForecastPage from '@/pages/Forecast';
import FengShuiPage from '@/pages/FengShui';
import DashboardPage from '@/pages/Dashboard';
import SettingsPage from '@/pages/Settings';
import RelationshipsPage from '@/pages/Relationships';
import { DerivedSnapshotProvider } from '@/contexts/DerivedSnapshotContext';
import { useNoAuth } from '@/lib/noauth';
import { updateHistoryPath } from '@/lib/navigation';

export default function App() {
  // Minimal test harness route for Playwright: visit /?e2e=1
  const isE2E = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('e2e') === '1';
  const noAuth = useNoAuth();

  // Simple SPA router using history API
  const [path, setPath] = useState<string>(typeof window !== 'undefined' ? window.location.pathname : '/')
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const navigate = (to: string) => {
    if (to === path) return;
    const succeeded = updateHistoryPath(to, { state: {} });
    if (succeeded) {
      setPath(window.location.pathname);
    } else {
      setPath(to);
    }
  };

  const authedRoutes = useMemo(
    () => new Set(["/onboarding", "/character", "/forecast", "/fengshui", "/dashboard", "/relationships", "/settings"]),
    [],
  )
  const needsAuth = authedRoutes.has(path)

  if (isE2E) return <E2EDemo />;

  return (
    <DerivedSnapshotProvider>
      <header className="sticky top-0 z-10 bg-sage-parchment p-4 border-b-2 border-sage-stone text-sage-ink flex flex-row justify-between items-center">
        <div className="flex items-center gap-4">
          <a href="/" onClick={(e) => { e.preventDefault(); navigate('/'); }} className="flex items-center gap-2">
            <img src="/theSage.png" alt="Sage" className="logo-sage" />
            <span className="text-lg">Sage</span>
          </a>
          <nav className="flex items-center gap-3 text-sm">
            <a href="/onboarding" onClick={(e) => { e.preventDefault(); navigate('/onboarding'); }} className="hover:underline">Onboarding</a>
            <a href="/character" onClick={(e) => { e.preventDefault(); navigate('/character'); }} className="hover:underline">Character</a>
            <a href="/forecast" onClick={(e) => { e.preventDefault(); navigate('/forecast'); }} className="hover:underline">Daily Flow</a>
            <a href="/relationships" onClick={(e) => { e.preventDefault(); navigate('/relationships'); }} className="hover:underline">Relationships</a>
            <a href="/fengshui" onClick={(e) => { e.preventDefault(); navigate('/fengshui'); }} className="hover:underline">Feng Shui</a>
            <a href="/settings" onClick={(e) => { e.preventDefault(); navigate('/settings'); }} className="hover:underline">Settings</a>
          </nav>
        </div>
        <div className="flex items-center gap-2">
          {!noAuth ? (
            <UserButton />
          ) : null}
        </div>
      </header>
      <main className="p-6">
        {path === '/' ? (
          <Landing navigate={navigate} />
        ) : needsAuth && !noAuth ? (
          <>
            <SignedIn>
              <Routed path={path} navigate={navigate} />
            </SignedIn>
            <SignedOut>
              <Card>
                <Card.Body>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h2 className="text-lg">Sign in required</h2>
                      <p className="help-sage">Please sign in to access this section.</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <SignInButton>
                        <Button>Sign In</Button>
                      </SignInButton>
                      <SignUpButton>
                        <Button variant="ghost">Sign Up</Button>
                      </SignUpButton>
                    </div>
                  </div>
                </Card.Body>
              </Card>
            </SignedOut>
          </>
        ) : (
          <Routed path={path} navigate={navigate} />
        )}
      </main>
    </DerivedSnapshotProvider>
  );
}

function E2EDemo() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('one');
  return (
    <div className="p-8 flex flex-col gap-6">
      <h1>E2E Demo</h1>
      <div>
        <label htmlFor="e2e-input">Name</label>
        <input id="e2e-input" className="input-sage" placeholder="Your name" />
      </div>
      <Card data-testid="e2e-card">
        <Card.Header>Header</Card.Header>
        <Card.Body>Body</Card.Body>
        <Card.Footer>Footer</Card.Footer>
      </Card>
      <Button data-testid="btn-primary">Primary</Button>
      <Button data-testid="btn-secondary" variant="secondary">
        Secondary
      </Button>
      <Button data-testid="btn-ghost" variant="ghost">
        Ghost
      </Button>
      <div>
        <label htmlFor="sel">Select</label>
        <Select id="sel" defaultValue="a">
          <option value="a">A</option>
          <option value="b">B</option>
        </Select>
      </div>
      <div>
        <Button data-testid="open-modal" onClick={() => setOpen(true)}>
          Open Modal
        </Button>
        <Modal open={open} onClose={() => setOpen(false)} labelledBy="m-title">
          <h2 id="m-title">Hello</h2>
          <button autoFocus data-testid="inside-modal">
            Inside
          </button>
        </Modal>
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <Tabs.List>
          <Tabs.Trigger value="one">One</Tabs.Trigger>
          <Tabs.Trigger value="two">Two</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="one">P1</Tabs.Content>
        <Tabs.Content value="two">P2</Tabs.Content>
      </Tabs>
    </div>
  );
}

// Numbers panel removed per request

// Removed default dashboard ResourceCard and resources section

function Routed({ path, navigate }: { path: string; navigate: (to: string) => void }) {
  if (path === '/onboarding') return <Onboarding />
  if (path === '/character') return <CharacterPage navigate={navigate} />
  if (path === '/forecast') return <ForecastPage navigate={navigate} />
  if (path === '/fengshui') return <FengShuiPage />
  if (path === '/dashboard') return <DashboardPage />
  if (path === '/relationships') return <RelationshipsPage />
  if (path === '/settings') return <SettingsPage />
  return (
    <div className="max-w-3xl mx-auto p-6">
      <Card>
        <Card.Body>
          <h2 className="text-lg mb-2">Not Found</h2>
          <Button variant="secondary" onClick={() => navigate('/')}>Go Home</Button>
        </Card.Body>
      </Card>
    </div>
  )
}
