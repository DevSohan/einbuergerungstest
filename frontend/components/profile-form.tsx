'use client';
import { useState } from 'react';
import { useUser } from '@clerk/nextjs';
import { Switch } from '@base-ui/react/switch';
import { Button } from '@base-ui/react/button';
import { states, type Profile } from '@ein/contracts';
import { api, json } from '@/lib/api';
import { useProfile } from './shell';
export function ProfileForm({ onboarding = false }: { onboarding?: boolean }) {
  const { profile, setProfile } = useProfile(),
    { user } = useUser();
  const [state, setState] = useState(profile.state ?? ''),
    [date, setDate] = useState(profile.examDate ?? ''),
    [target, setTarget] = useState(profile.dailyTarget),
    [translations, setTranslations] = useState(profile.translations),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [saved, setSaved] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      setProfile(
        await api<Profile>(
          '/me',
          json('PATCH', { state, examDate: date || null, dailyTarget: target, translations }),
        ),
      );
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="narrow">
      <p className="eyebrow">{onboarding ? 'LET’S MAKE THIS YOURS' : 'YOUR PREFERENCES'}</p>
      <h1>{onboarding ? 'Welcome to your next chapter.' : 'Settings'}</h1>
      <p className="lede">
        {onboarding
          ? 'Choose your Bundesland so we can find the right questions for you.'
          : 'Make your learning fit your life.'}
      </p>
      <form className="panel profile-form" onSubmit={submit}>
        <div className="profile-summary">
          <strong>{user?.fullName ?? user?.firstName ?? 'Your profile'}</strong>
          <span>{user?.primaryEmailAddress?.emailAddress}</span>
          <small>Edit your name and email using the account menu.</small>
        </div>
        <label>
          Your Bundesland
          <select
            required
            value={state}
            onChange={(e) => {
              setState(e.target.value);
              setSaved(false);
            }}
          >
            <option value="" disabled>
              Select your state
            </option>
            {states.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <small>Your learning set includes 300 federal questions and 10 for this state.</small>
        </label>
        <div className="form-grid">
          <label>
            Exam date <span className="muted">(optional)</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label>
            Daily question target
            <input
              required
              type="number"
              min={1}
              max={310}
              value={target}
              onChange={(e) => setTarget(Number(e.target.value))}
            />
          </label>
        </div>
        <label className="switch-row">
          <span>
            English translations<small>Shown below German questions and answers in learning.</small>
          </span>
          <Switch.Root className="switch" checked={translations} onCheckedChange={setTranslations}>
            <Switch.Thumb className="switch-thumb" />
          </Switch.Root>
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <Button className="button" type="submit" disabled={busy}>
            {busy ? 'Saving…' : onboarding ? 'Start my learning journey' : 'Save preferences'}
          </Button>
          {saved && (
            <span role="status" className="success-text">
              Preferences saved
            </span>
          )}
        </div>
      </form>
    </div>
  );
}
