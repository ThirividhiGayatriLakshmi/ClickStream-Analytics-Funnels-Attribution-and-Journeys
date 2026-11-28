import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { motion } from 'framer-motion';
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';
import ThemeToggle from '../components/ThemeToggle';
import IntelligenceCoreFallback from '../components/universe/IntelligenceCoreFallback';

const ObsidianSilkOGL = lazy(() => import('../components/universe/ObsidianSilkOGL'));
const IntelligenceFlow = lazy(() => import('../components/universe/IntelligenceFlow'));

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const scopeRef = useRef(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState('analyst');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
        tl.from('.gs-universe-layer', { opacity: 0, duration: 0.8 })
          .from('.gs-reg-header', { opacity: 0, y: -12, duration: 0.45 }, 0.06)
          .from('.gs-reg-sculpture', { opacity: 0, scale: 0.96, duration: 0.9 }, 0.1)
          .from('.gs-reg-line', { opacity: 0, y: 16, duration: 0.5, stagger: 0.08 }, 0.18)
          .from('.gs-reg-panel', { opacity: 0, y: 18, scale: 0.98, duration: 0.55 }, 0.24)
          .from('.gs-reg-row', { opacity: 0, y: 10, duration: 0.38, stagger: 0.05 }, 0.34);
      }, scopeRef);
      return () => ctx.revert();
    });
    return () => mm.revert();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register(fullName, email, password, role);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.response?.data?.detail || 'Registration failed. Please check your details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      ref={scopeRef}
      className="relative min-h-screen lg:h-screen lg:overflow-hidden flex flex-col justify-between bg-[#F6F7FA] dark:bg-[#050609] text-[#0F172A] dark:text-[#F4F6FA] transition-colors duration-300"
    >
      <div className="gs-universe-layer fixed inset-0 pointer-events-none z-0">
        <Suspense fallback={null}>
          <ObsidianSilkOGL intensity={0.68} />
        </Suspense>
      </div>

      <div className="gs-reg-sculpture fixed inset-0 pointer-events-none z-0">
        <Suspense fallback={<IntelligenceCoreFallback />}>
          <IntelligenceFlow />
        </Suspense>
      </div>

      <header className="gs-reg-header relative z-10 w-full max-w-[1440px] mx-auto px-6 sm:px-10 pt-5 sm:pt-7 flex items-center justify-between gap-4 shrink-0">
        <BrandLogo size="lg" />
        <ThemeToggle />
      </header>

      <main className="relative z-10 flex-1 w-full max-w-[1440px] mx-auto px-6 sm:px-10 py-6 lg:py-0 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-12">
          <div className="lg:col-span-7 space-y-5 max-w-xl hidden lg:block">
            <p className="gs-reg-line text-[11px] font-medium uppercase tracking-[0.26em] text-[#475569] dark:text-[#737D91]">
              Workspace Provisioning
            </p>

            <h2
              className="font-display font-semibold tracking-[-0.03em] leading-[1.05] text-[#0F172A] dark:text-[#F4F6FA]"
              style={{ fontSize: 'clamp(2.2rem, 4.1vw, 3.85rem)' }}
            >
              <span className="gs-reg-line block">Intelligence,</span>
              <span className="gs-reg-line block text-silver-iridescent">in every interaction.</span>
            </h2>

            <p className="gs-reg-line text-base text-[#475569] dark:text-[#A2A9B8] max-w-md leading-relaxed">
              Discover the invisible patterns behind every customer journey.
            </p>
          </div>

          <div className="gs-reg-panel lg:col-span-5 flex justify-center lg:justify-end">
            <div className="universe-auth-glass rounded-3xl w-full max-w-[420px] p-7 sm:p-8 space-y-5">
              <div className="gs-reg-row space-y-1">
                <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] dark:text-[#F4F6FA]">
                  Create your workspace.
                </h1>
                <p className="text-xs sm:text-sm text-[#475569] dark:text-[#A2A9B8]">
                  Access clickstream funnel, journey, and attribution intelligence.
                </p>
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl bg-[#F47C88]/10 border border-[#F47C88]/30 px-4 py-2.5 text-xs sm:text-sm text-rose-600 dark:text-[#F47C88]"
                >
                  {error}
                </motion.div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div className="gs-reg-row">
                  <label className="block text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#475569] dark:text-[#A2A9B8] mb-1">
                    Full Name
                  </label>
                  <div className="relative group">
                    <User className="w-4 h-4 text-[#64748B] dark:text-[#737D91] group-focus-within:text-[#55C9E8] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Jane Doe"
                      className="input-field pl-10 rounded-xl"
                    />
                  </div>
                </div>

                <div className="gs-reg-row">
                  <label className="block text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#475569] dark:text-[#A2A9B8] mb-1">
                    Email Address
                  </label>
                  <div className="relative group">
                    <Mail className="w-4 h-4 text-[#64748B] dark:text-[#737D91] group-focus-within:text-[#55C9E8] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="jane@company.com"
                      className="input-field pl-10 rounded-xl"
                    />
                  </div>
                </div>

                <div className="gs-reg-row">
                  <label className="block text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#475569] dark:text-[#A2A9B8] mb-1">
                    Password (min 6 characters)
                  </label>
                  <div className="relative group">
                    <Lock className="w-4 h-4 text-[#64748B] dark:text-[#737D91] group-focus-within:text-[#55C9E8] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="input-field pl-10 pr-10 rounded-xl"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] dark:text-[#737D91] hover:text-[#0F172A] dark:hover:text-[#D9E2F2] transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="gs-reg-row">
                  <label className="block text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#475569] dark:text-[#A2A9B8] mb-1">
                    Account Role
                  </label>
                  <div className="relative group">
                    <ShieldCheck className="w-4 h-4 text-[#64748B] dark:text-[#737D91] group-focus-within:text-[#55C9E8] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="input-field pl-10 rounded-xl"
                    >
                      <option value="analyst">Business Analyst</option>
                      <option value="admin">Administrator (Full Dataset Control)</option>
                    </select>
                  </div>
                </div>

                <motion.button
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.985 }}
                  type="submit"
                  disabled={submitting}
                  className="gs-reg-row btn-primary w-full py-2.5 rounded-xl text-sm tracking-wide mt-1"
                >
                  <span>{submitting ? 'Creating Account...' : 'Create Account'}</span>
                  {!submitting && <ArrowRight className="w-4 h-4" />}
                </motion.button>
              </form>

              <div className="gs-reg-row pt-2.5 border-t border-slate-200/70 dark:border-white/[0.08] text-center text-xs sm:text-sm text-[#475569] dark:text-[#737D91]">
                Already registered?{' '}
                <Link
                  to="/login"
                  className="text-indigo-600 dark:text-[#55C9E8] font-medium hover:underline"
                >
                  Sign in
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>

      <div className="h-4 sm:h-6 shrink-0" aria-hidden="true" />
    </div>
  );
}
