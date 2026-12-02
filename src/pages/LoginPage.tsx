import React, { useEffect, useState } from 'react';
import { apiFetch, setMemoryToken, type ActiveTerm, type UserSession } from '../lib/api';
import { SchoolCrest } from '../components/Layout';

interface DemoAccount {
  id: number;
  name: string;
  email: string;
  role: string;
  roleLabel: string;
  assignedClass: string | null;
}

interface LoginPageProps {
  onSuccess: (user: UserSession, activeTerm: ActiveTerm | null) => void;
  onBackToWebsite?: () => void;
}

export function LoginPage({ onSuccess, onBackToWebsite }: LoginPageProps) {
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('+255 ');
  const [regAdmissionNos, setRegAdmissionNos] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);
  const [demoPassHint, setDemoPassHint] = useState('');

  useEffect(() => {
    apiFetch<{ demoMode: boolean; accounts: DemoAccount[]; demoPasswordHint?: string }>('/api/auth/demo-accounts')
      .then((res) => {
        setDemoMode(res.demoMode);
        setDemoAccounts(res.accounts || []);
        setDemoPassHint(res.demoPasswordHint || '');
      })
      .catch(() => {
        setDemoMode(false);
      });
  }, []);

  const performLogin = async (loginEmail: string, loginPass: string) => {
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        token: string;
        user: UserSession;
        activeTerm: ActiveTerm | null;
      }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail, password: loginPass }),
      });
      setMemoryToken(res.token);
      onSuccess(res.user, res.activeTerm);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid email or password');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performLogin(email, password);
  };

  const handleParentRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        token: string;
        user: UserSession;
        activeTerm: ActiveTerm | null;
      }>('/api/auth/register-parent', {
        method: 'POST',
        body: JSON.stringify({
          name: regName,
          email: regEmail,
          phone: regPhone,
          admission_nos: regAdmissionNos,
          password: regPassword,
        }),
      });
      setMemoryToken(res.token);
      onSuccess(res.user, res.activeTerm);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register parent account');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F6] flex flex-col justify-center px-4 py-10">
      <div className="max-w-md w-full mx-auto">
        {onBackToWebsite && (
          <div className="mb-5">
            <button
              type="button"
              onClick={onBackToWebsite}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7A0012] hover:underline"
            >
              <span aria-hidden="true">←</span>
              <span>Back to Public Website</span>
            </button>
          </div>
        )}
        <div className="mb-8 flex items-start gap-4">
          <SchoolCrest size={64} className="rounded-lg border-[#DDD3CC] shadow-sm mt-0.5" />
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#9B1621] tracking-wide">
              Dar es Salaam · Tanzania
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-semibold text-[#1F1819] mt-1 leading-tight">
              St. Madeleine International
            </h1>
            <p className="text-sm text-[#635758] mt-1.5">
              School portal for parents, teachers, and staff — classroom photo gallery, attendance, assessments, fees, and family notes.
            </p>
            <a
              href="https://www.instagram.com/st.madeleineinternational/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block mt-2 text-xs font-medium text-[#9B1621] hover:underline"
            >
              Instagram · @st.madeleineinternational
            </a>
          </div>
        </div>

        {demoMode && (
          <div className="mb-5 bg-[#FFFBEB] border border-[#FCD34D] rounded-lg px-4 py-3 text-xs text-[#92400E]">
            <span className="font-semibold">Demo Mode Active</span> — One-click role shortcuts are enabled for preview. Set{' '}
            <code className="font-mono">SCHOOL_DEMO=0</code> before production deployment.
          </div>
        )}

        <div className="bg-white border border-[#E8E1DC] rounded-lg p-6 sm:p-8">
          <div className="flex items-center gap-2 border-b border-[#F3ECE9] pb-4 mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError('');
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                mode === 'signin'
                  ? 'bg-[#9B1621] text-white'
                  : 'bg-[#FAF8F6] text-[#635758] hover:text-[#1F1819]'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                mode === 'register'
                  ? 'bg-[#9B1621] text-white'
                  : 'bg-[#FAF8F6] text-[#635758] hover:text-[#1F1819]'
              }`}
            >
              Register as Parent
            </button>
          </div>

          {mode === 'signin' ? (
            <>
              <h2 className="font-heading text-xl font-semibold text-[#1F1819]">Sign in</h2>
              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-medium text-[#374151] mb-1.5">
                    Email Address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="parent@msasani.ac.tz or owner@msasani.ac.tz"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md focus:outline-none focus:border-[#9B1621]"
                  />
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-xs font-medium text-[#374151] mb-1.5">
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md focus:outline-none focus:border-[#9B1621]"
                  />
                </div>

                {error && (
                  <div className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3 py-2">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 bg-[#9B1621] text-white text-sm font-medium rounded-md hover:bg-[#781019] transition-colors disabled:opacity-60"
                >
                  {submitting ? 'Signing in…' : 'Sign in'}
                </button>
              </form>
            </>
          ) : (
            <>
              <h2 className="font-heading text-xl font-semibold text-[#1F1819]">
                Parent Portal Registration
              </h2>
              <p className="text-xs text-[#635758] mt-1 leading-relaxed">
                Enter your child’s admission number and the guardian phone or email on file to tie
                your children automatically.
              </p>
              <form onSubmit={handleParentRegister} className="mt-4 space-y-3.5">
                <div>
                  <label htmlFor="reg-name" className="block text-xs font-medium text-[#374151] mb-1">
                    Parent Full Name
                  </label>
                  <input
                    id="reg-name"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="e.g. Juma Moshi"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md focus:outline-none focus:border-[#9B1621]"
                  />
                </div>

                <div>
                  <label htmlFor="reg-adm" className="block text-xs font-medium text-[#374151] mb-1">
                    Child Admission No.(s)
                  </label>
                  <input
                    id="reg-adm"
                    required
                    value={regAdmissionNos}
                    onChange={(e) => setRegAdmissionNos(e.target.value)}
                    placeholder="SP-2026-001 (comma-separated for multiple kids)"
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#DDD3CC] rounded-md focus:outline-none focus:border-[#9B1621]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-medium text-[#374151] mb-1">
                      Guardian Email
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md focus:outline-none focus:border-[#9B1621]"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-phone" className="block text-xs font-medium text-[#374151] mb-1">
                      Guardian Phone
                    </label>
                    <input
                      id="reg-phone"
                      required
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="+255 7XX XXX XXX"
                      className="w-full px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md focus:outline-none focus:border-[#9B1621]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-pass" className="block text-xs font-medium text-[#374151] mb-1">
                    Create Password (min 6 chars)
                  </label>
                  <input
                    id="reg-pass"
                    type="password"
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md focus:outline-none focus:border-[#9B1621]"
                  />
                </div>

                {error && (
                  <div className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3 py-2">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 bg-[#9B1621] text-white text-sm font-medium rounded-md hover:bg-[#781019] transition-colors disabled:opacity-60"
                >
                  {submitting ? 'Verifying & Registering…' : 'Register & View My Children'}
                </button>
              </form>
            </>
          )}
        </div>

        {demoMode && demoAccounts.length > 0 && (
          <div className="mt-6 bg-white border border-[#E8E1DC] rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#1F1819]">Demo Parent &amp; Staff Accounts</h3>
              {demoPassHint && (
                <span className="text-xs font-mono text-[#635758]">Password: {demoPassHint}</span>
              )}
            </div>

            {demoAccounts.some((a) => a.role === 'parent') && (
              <div>
                <p className="text-[11px] font-semibold text-[#7A0012] uppercase tracking-wide mb-1.5">
                  Parent Gallery Accounts
                </p>
                <div className="divide-y divide-[#F3ECE9] rounded-md border border-[#F3ECE9] px-3 bg-[#FFF8F7]/60">
                  {demoAccounts
                    .filter((acc) => acc.role === 'parent')
                    .map((acc) => (
                      <div key={acc.id} className="py-2 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[#1F1819] truncate">
                            {acc.name} · {acc.roleLabel}
                          </div>
                          <div className="text-[11px] font-mono text-[#635758] truncate">
                            {acc.email}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => performLogin(acc.email, demoPassHint || 'Demo@2026')}
                          className="px-2.5 py-1 text-xs font-medium text-[#7A0012] bg-white border border-[#E1BFBC] rounded hover:bg-[#FFF0EF] transition-colors whitespace-nowrap shrink-0"
                        >
                          Parent login
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}

            <div>
              <p className="text-[11px] font-semibold text-[#003F52] uppercase tracking-wide mb-1.5">
                Teacher &amp; Staff Accounts
              </p>
              <div className="divide-y divide-[#F3ECE9]">
                {demoAccounts
                  .filter((acc) => acc.role !== 'parent')
                  .map((acc) => (
                    <div key={acc.id} className="py-2 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[#1F1819] truncate">
                          {acc.name} · {acc.roleLabel}
                        </div>
                        <div className="text-[11px] font-mono text-[#635758] truncate">
                          {acc.email}
                          {acc.assignedClass ? ` · ${acc.assignedClass}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => performLogin(acc.email, demoPassHint || 'Demo@2026')}
                        className="px-2.5 py-1 text-xs font-medium text-[#9B1621] bg-[#FAF8F6] border border-[#DDD3CC] rounded hover:bg-[#F3ECE9] transition-colors whitespace-nowrap shrink-0"
                      >
                        Use role
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
