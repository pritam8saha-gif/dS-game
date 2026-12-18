import React, { useEffect, useRef, useState } from 'react';
import type { AvatarIcon, PlayerProfile } from '../types.ts';

type AuthStep = 'phone' | 'otp' | 'profile';

interface AuthScreenProps {
  initialStep?: AuthStep;
  initialUser?: PlayerProfile | null;
  onAuthenticated: (user: PlayerProfile, token?: string) => void;
}

const AVATARS: AvatarIcon[] = [
  'smart_toy',
  'rocket_launch',
  'swords',
  'psychology',
  'local_fire_department',
];

export const AuthScreen: React.FC<AuthScreenProps> = ({
  initialStep = 'phone',
  initialUser = null,
  onAuthenticated,
}) => {
  const [step, setStep] = useState<AuthStep>(initialStep);
  const [phone, setPhone] = useState('+91 98765 43210');
  const [formattedPhone, setFormattedPhone] = useState('+91 98765 43210');
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [authToken, setAuthToken] = useState<string | null>(null);

  const [avatar, setAvatar] = useState<AvatarIcon>(initialUser?.avatar ?? 'smart_toy');
  const [fullName, setFullName] = useState(
    initialUser && initialUser.name !== 'New Challenger' ? initialUser.name : 'Aarav Mehta'
  );
  const [username, setUsername] = useState(
    initialUser && !initialUser.username.startsWith('player_') ? initialUser.username : 'aarav_blitz'
  );
  const [age, setAge] = useState(initialUser?.age ? String(initialUser.age) : '');
  const [city, setCity] = useState(initialUser?.city ?? '');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const otpInputsRef = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (step !== 'otp' || secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [step, secondsLeft]);

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleRequestOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/request-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'GuessAndClash',
        },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not send OTP.');
        return;
      }
      setFormattedPhone(data.formattedPhone || phone);
      if (data.devOtp) {
        setDevOtp(data.devOtp);
        setOtpDigits(String(data.devOtp).split(''));
      } else {
        setDevOtp(null);
        setOtpDigits(['', '', '', '', '', '']);
      }
      setSecondsLeft(300);
      setStep('otp');
    } catch {
      setError('Network error while requesting OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otpDigits.join('');
    if (code.length !== 6) {
      setError('Please enter all 6 digits.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'GuessAndClash',
        },
        body: JSON.stringify({ phone, code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'OTP verification failed.');
        return;
      }
      setAuthToken(data.token);
      if (!data.isNewUser && data.user?.profileCompleted) {
        onAuthenticated(data.user, data.token);
        return;
      }
      setStep('profile');
    } catch {
      setError('Network error while verifying OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'GuessAndClash',
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch('/api/auth/profile', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: fullName,
          username,
          avatar,
          age: age.trim() ? Number(age) : null,
          city: city.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not save profile.');
        return;
      }
      onAuthenticated(data.user, authToken ?? undefined);
    } catch {
      setError('Network error while saving profile.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpInput = (idx: number, val: string) => {
    const clean = val.replace(/\D/g, '');
    if (clean.length > 1) {
      const chars = clean.slice(0, 6).split('');
      const next = [...otpDigits];
      chars.forEach((ch, offset) => {
        if (idx + offset < 6) next[idx + offset] = ch;
      });
      setOtpDigits(next);
      const focusIdx = Math.min(5, idx + chars.length);
      otpInputsRef.current[focusIdx]?.focus();
      return;
    }
    const next = [...otpDigits];
    next[idx] = clean;
    setOtpDigits(next);
    if (clean && idx < 5) {
      otpInputsRef.current[idx + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) {
      otpInputsRef.current[idx - 1]?.focus();
    }
  };

  const canSelectTab = (target: AuthStep) => {
    if (target === 'phone') return true;
    if (target === 'otp') return step === 'otp' || step === 'profile' || Boolean(devOtp);
    if (target === 'profile') return step === 'profile' || Boolean(authToken) || Boolean(initialUser);
    return false;
  };

  const tabClass = (target: AuthStep) => {
    const active = step === target;
    if (active) {
      return 'rounded-full px-3 py-1.5 font-label text-label-sm bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary transition-colors duration-state-change whitespace-nowrap shrink-0';
    }
    return 'rounded-full px-3 py-1.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors duration-state-change whitespace-nowrap shrink-0 disabled:opacity-45';
  };

  return (
    <div className="min-h-screen flex flex-col justify-between p-gutter-md sm:p-gutter-lg max-w-6xl mx-auto">
      {/* Minimal Auth Header */}
      <header className="flex flex-wrap items-center justify-between gap-gutter-md py-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <div className="w-10 h-10 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex items-center justify-center border-b-2 border-light-on-primary-container dark:border-dark-on-primary-container">
            <span
              className="material-symbols-outlined text-[22px]"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              bolt
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
              Guess &amp; Clash
            </span>
            <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Real-Time Trivia &amp; Word Battle
            </span>
          </div>
        </div>

        {/* Step Switcher */}
        <div className="flex items-center gap-gutter-xs bg-light-surface-container dark:bg-dark-surface-container p-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant">
          <button
            type="button"
            disabled={!canSelectTab('phone')}
            onClick={() => {
              setError(null);
              setStep('phone');
            }}
            className={tabClass('phone')}
          >
            1. Phone
          </button>
          <button
            type="button"
            disabled={!canSelectTab('otp')}
            onClick={() => {
              setError(null);
              setStep('otp');
            }}
            className={tabClass('otp')}
          >
            2. 6-Digit OTP
          </button>
          <button
            type="button"
            disabled={!canSelectTab('profile')}
            onClick={() => {
              setError(null);
              setStep('profile');
            }}
            className={tabClass('profile')}
          >
            3. Profile
          </button>
        </div>
      </header>

      {/* Centered Auth Card */}
      <main className="flex-1 flex items-center justify-center py-gutter-xl">
        <section className="w-full max-w-md rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant border-b-2 p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg">
          {error && (
            <div
              role="alert"
              className="rounded-md bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container px-gutter-md py-2.5 font-body text-body-md flex items-center gap-gutter-sm"
            >
              <span className="material-symbols-outlined text-[18px]">error</span>
              <span>{error}</span>
            </div>
          )}

          {/* Step 1: Phone Entry */}
          {step === 'phone' && (
            <div className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <span className="inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-secondary dark:text-dark-secondary font-label text-label-sm uppercase">
                  <span className="material-symbols-outlined text-[14px]">verified_user</span>
                  <span>Mandatory Verification</span>
                </span>
                <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
                  Enter the arena with your mobile
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                  Verify your phone number to unlock live multiplayer rooms, leaderboards, and match rewards.
                </p>
              </div>

              <form onSubmit={handleRequestOtp} className="flex flex-col gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs w-full">
                  <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                    Mobile Number
                  </span>
                  <div className="relative flex items-center">
                    <span
                      className="material-symbols-outlined absolute left-3 text-light-on-surface-variant dark:text-dark-on-surface-variant text-[20px]"
                      aria-hidden="true"
                    >
                      smartphone
                    </span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      inputMode="tel"
                      required
                      className="w-full rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant pl-10 pr-gutter-md py-3 font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary"
                    />
                  </div>
                  <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Dev mode logs the 6-digit OTP in server console; plug in Firebase or Twilio for live SMS.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full px-gutter-lg py-3.5 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-b-2 border-light-on-primary-container dark:border-dark-on-primary-container font-label text-label-lg transition-transform duration-state-change ease-state-change hover:brightness-105 active:translate-y-0.5 disabled:opacity-60"
                >
                  <span>{loading ? 'Sending OTP...' : 'Send 6-Digit OTP'}</span>
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              </form>
            </div>
          )}

          {/* Step 2: 6-Digit OTP Verification */}
          {step === 'otp' && (
            <div className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep('phone');
                  }}
                  className="inline-flex items-center gap-1 w-fit text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface font-label text-label-sm"
                >
                  <span className="material-symbols-outlined text-[16px]">arrow_back</span>
                  <span>Change number</span>
                </button>
                <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                  Verify 6-digit code
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Code sent to{' '}
                  <span className="font-mono text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {formattedPhone}
                  </span>
                  {devOtp && (
                    <>
                      . Demo OTP:{' '}
                      <span className="font-mono text-light-primary dark:text-dark-primary tabular-nums">
                        {devOtp}
                      </span>
                    </>
                  )}
                </p>
              </div>

              <form onSubmit={handleVerifyOtp} className="flex flex-col gap-gutter-md">
                <div className="grid grid-cols-6 gap-gutter-sm" role="group" aria-label="6-digit OTP">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        otpInputsRef.current[idx] = el;
                      }}
                      type="text"
                      maxLength={6}
                      value={digit}
                      onChange={(e) => handleOtpInput(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      inputMode="numeric"
                      aria-label={`OTP digit ${idx + 1}`}
                      className="text-center rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant py-3 font-mono text-mono-lg text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary tabular-nums"
                    />
                  ))}
                </div>

                <div className="flex items-center justify-between">
                  <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {secondsLeft > 0 ? `Expires in ${formatTimer(secondsLeft)}` : 'OTP expired'}
                  </span>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleRequestOtp()}
                    className="font-label text-label-sm text-light-secondary dark:text-dark-secondary hover:underline disabled:opacity-50"
                  >
                    Resend OTP
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full px-gutter-lg py-3.5 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-b-2 border-light-on-primary-container dark:border-dark-on-primary-container font-label text-label-lg transition-transform duration-state-change ease-state-change hover:brightness-105 active:translate-y-0.5 disabled:opacity-60"
                >
                  <span>{loading ? 'Verifying...' : 'Verify & Continue'}</span>
                </button>
              </form>
            </div>
          )}

          {/* Step 3: Profile Setup */}
          {step === 'profile' && (
            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 bg-success text-on-success font-label text-label-sm uppercase">
                  <span className="material-symbols-outlined text-[14px]">check_circle</span>
                  <span>Phone Verified</span>
                </span>
                <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Create your player profile
                </h1>
              </div>

              <form onSubmit={handleSaveProfile} className="flex flex-col gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                    Choose Avatar
                  </span>
                  <div className="grid grid-cols-5 gap-gutter-sm">
                    {AVATARS.map((av) => {
                      const active = avatar === av;
                      return (
                        <button
                          key={av}
                          type="button"
                          onClick={() => setAvatar(av)}
                          className={
                            active
                              ? 'aspect-square rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-2 border-light-primary dark:border-dark-primary flex items-center justify-center'
                              : 'aspect-square rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center hover:border-light-primary dark:hover:border-dark-primary transition-colors'
                          }
                        >
                          <span className="material-symbols-outlined text-[24px]">{av}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                    Full Name
                  </span>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    className="w-full rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                    Unique Username
                  </span>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    className="w-full rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-2.5 font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary"
                  />
                </label>

                <div className="grid grid-cols-2 gap-gutter-sm">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Age (Optional)
                    </span>
                    <input
                      type="number"
                      min={8}
                      max={120}
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      placeholder="24"
                      className="w-full rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-2.5 font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
                    />
                  </label>
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      City (Optional)
                    </span>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Bengaluru"
                      className="w-full rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full px-gutter-lg py-3.5 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-b-2 border-light-on-primary-container dark:border-dark-on-primary-container font-label text-label-lg transition-transform duration-state-change ease-state-change hover:brightness-105 active:translate-y-0.5 disabled:opacity-60"
                >
                  <span>{loading ? 'Saving Profile...' : 'Save Profile & Enter Lobby'}</span>
                </button>
              </form>
            </div>
          )}
        </section>
      </main>

      <footer className="text-center py-gutter-sm">
        <p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-balance">
          Protected by Phone + OTP Verification · SQLite Session Store
        </p>
      </footer>
    </div>
  );
};
