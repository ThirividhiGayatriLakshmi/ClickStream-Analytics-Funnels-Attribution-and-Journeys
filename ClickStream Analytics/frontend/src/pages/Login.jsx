import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { motion } from 'framer-motion';
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';
import ThemeToggle from '../components/ThemeToggle';
import IntelligenceCoreFallback from '../components/universe/IntelligenceCoreFallback';

const ObsidianSilkOGL = lazy(() => import('../components/universe/ObsidianSilkOGL'));
const IntelligenceFlow = lazy(() => import('../components/universe/IntelligenceFlow'));

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  const scopeRef = useRef(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
          .from('.gs-login-header', { opacity: 0, y: -12, duration: 0.45 }, 0.06)
          .from('.gs-login-sculpture', { opacity: 0, scale: 0.96, duration: 0.9 }, 0.1)
          .from('.gs-login-eyebrow', { opacity: 0, y: 10, duration: 0.45 }, 0.18)
          .from('.gs-login-line', { opacity: 0, y: 18, duration: 0.55, stagger: 0.1 }, 0.24)
          .from('.gs-login-sub', { opacity: 0, y: 12, duration: 0.45 }, 0.42)
          .from('.gs-login-panel', { opacity: 0, y: 18, scale: 0.98, duration: 0.55 }, 0.26)
          .from('.gs-auth-row', { opacity: 0, y: 10, duration: 0.4, stagger: 0.06 }, 0.36);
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
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.response?.data?.detail || 'Login failed. Check your credentials and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      ref={scopeRef}
      className="relative min-h-screen lg:h-screen lg:overflow-hidden flex flex-col justify-between bg-[#F6F7FA] dark:bg-[#050609] text-[#0F172A] dark:text-[#F4F6FA] transition-colors duration-300"
    >
      {/* Layer 1: Quiet Unified Studio Atmosphere */}
      <div className="gs-universe-layer fixed inset-0 pointer-events-none z-0">
        <Suspense fallback={null}>
          <ObsidianSilkOGL intensity={0.68} />
        </Suspense>
      </div>

      {/* Layer 2: The Intelligence Flow — Continuous Sculpted Parametric Ribbon */}
      <div className="gs-login-sculpture fixed inset-0 pointer-events-none z-0">
        <Suspense fallback={<IntelligenceCoreFallback />}>
          <IntelligenceFlow />
        </Suspense>
      </div>

      {/* Top Minimal Floating Lockup */}
      <header className="gs-login-header relative z-10 w-full max-w-[1440px] mx-auto px-6 sm:px-10 pt-5 sm:pt-7 flex items-center justify-between gap-4 shrink-0">
        <BrandLogo size="lg" />
        <ThemeToggle />
      </header>

      {/* Editorial Spatial Composition */}
      <main className="relative z-10 flex-1 w-full max-w-[1440px] mx-auto px-6 sm:px-10 py-6 lg:py-0 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-12">
          {/* Quiet Editorial Statement Integrated Over the Flow */}
          <div className="lg:col-span-7 space-y-5 max-w-xl">
            <p className="gs-login-eyebrow text-[11px] font-medium uppercase tracking-[0.26em] text-[#475569] dark:text-[#737D91]">
              Funnels • Attribution • Customer Journeys
            </p>

            <h2
              className="font-display font-semibold tracking-[-0.03em] leading-[1.05] text-[#0F172A] dark:text-[#F4F6FA]"
              style={{ fontSize: 'clamp(2.2rem, 4.1vw, 3.85rem)' }}
            >
              <span className="gs-login-line block">Intelligence,</span>
              <span className="gs-login-line block text-silver-iridescent">in every interaction.</span>
            </h2>

            <p className="gs-login-sub text-sm sm:text-base text-[#475569] dark:text-[#A2A9B8] max-w-md leading-relaxed">
              Discover the invisible patterns behind every customer journey.
            </p>
          </div>

          {/* Precision-Crafted Frosted Authentication Surface */}
          <div className="gs-login-panel lg:col-span-5 flex justify-center lg:justify-end">
            <div className="universe-auth-glass rounded-3xl w-full max-w-[410px] p-7 sm:p-9 space-y-6">
              <div className="gs-auth-row space-y-1.5">
                <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] dark:text-[#F4F6FA]">
                  Welcome back.
                </h1>
                <p className="text-xs sm:text-sm text-[#475569] dark:text-[#A2A9B8]">
                  Enter your intelligence workspace.
                </p>
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl bg-[#F47C88]/10 border border-[#F47C88]/30 px-4 py-3 text-xs sm:text-sm text-rose-600 dark:text-[#F47C88]"
                >
                  {error}
                </motion.div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="gs-auth-row">
                  <label className="block text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#475569] dark:text-[#A2A9B8] mb-1.5">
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
                      placeholder="analyst@company.com"
                      className="input-field pl-10 rounded-xl"
                    />
                  </div>
                </div>

                <div className="gs-auth-row">
                  <label className="block text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#475569] dark:text-[#A2A9B8] mb-1.5">
                    Password
                  </label>
                  <div className="relative group">
                    <Lock className="w-4 h-4 text-[#64748B] dark:text-[#737D91] group-focus-within:text-[#55C9E8] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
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

                <motion.button
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.985 }}
                  type="submit"
                  disabled={submitting}
                  className="gs-auth-row btn-primary w-full py-3 rounded-xl text-sm tracking-wide mt-2"
                >
                  <span>{submitting ? 'Entering Workspace...' : 'Sign In'}</span>
                  {!submitting && <ArrowRight className="w-4 h-4" />}
                </motion.button>
              </form>

              <div className="gs-auth-row pt-3 border-t border-slate-200/70 dark:border-white/[0.08] text-center text-xs sm:text-sm text-[#475569] dark:text-[#737D91]">
                New to the platform?{' '}
                <Link
                  to="/register"
                  className="text-indigo-600 dark:text-[#55C9E8] font-medium hover:underline"
                >
                  Create an account
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Deliberate bottom breathing space */}
      <div className="h-4 sm:h-6 shrink-0" aria-hidden="true" />
    </div>
  );
}
