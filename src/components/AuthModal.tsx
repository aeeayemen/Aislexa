import React, { useState } from 'react';
import type { CustomerUser } from '../types/agentWeb';
import { DEMO_USER, setCurrentUser, saveUser, getAllUsers } from '../utils/authStorage';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';
import { SupabaseService } from '../lib/supabaseService';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  currentUser: CustomerUser | null;
  onUserChange: (user: CustomerUser | null) => void;
  onOpenOrders: () => void;
  initialNotice?: string | null;
}

export const AuthModal: React.FC<Props> = ({
  isOpen,
  onClose,
  currentUser,
  onUserChange,
  onOpenOrders,
  initialNotice,
}) => {
  const [activeTab, setActiveTab] = useState<'signin' | 'register' | 'profile'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('+1 (415) 555-0138');
  const [regCity, setRegCity] = useState('Austin, TX');
  const [regStreet, setRegStreet] = useState('Olaya St, Building 18, Suite 302');
  const [regPassword, setRegPassword] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen) return null;

  const handleContinueWithDemo = async () => {
    setIsLoading(true);
    setCurrentUser(DEMO_USER);
    onUserChange(DEMO_USER);

    // If Supabase is configured, attempt to sync demo profile and fetch/seed demo orders
    if (isSupabaseConfigured()) {
      SupabaseService.upsertProfile(DEMO_USER).catch(() => {});
    }

    setSuccessMsg('Logged in as Sarah Al-Mansoor (Demo Account)');
    setIsLoading(false);
    setTimeout(() => {
      onClose();
      setSuccessMsg('');
    }, 400);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setIsLoading(true);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setErrorMsg('Please enter your email address.');
      setIsLoading(false);
      return;
    }

    const client = getSupabaseClient();
    if (client) {
      try {
        const { data: authData, error: authError } = await client.auth.signInWithPassword({
          email: cleanEmail,
          password: password || 'Password123!',
        });

        if (authError) {
          const msg = authError.message.toLowerCase();
          if (msg.includes('email not confirmed')) {
            setErrorMsg(
              'Supabase: Email not confirmed. Please confirm your email in Supabase Studio (Authentication -> Users) or disable "Confirm email" in Providers -> Email.'
            );
          } else if (msg.includes('invalid login credentials')) {
            setErrorMsg('Invalid email or password. Please verify your credentials or switch to the "Create Account" tab.');
          } else {
            setErrorMsg(`Supabase Auth Error: ${authError.message}`);
          }
          setIsLoading(false);
          return;
        }

        if (authData?.user) {
          // Fetch real profile from Supabase database table 'profiles'
          let profile = await SupabaseService.fetchProfile(authData.user.id);
          if (!profile) {
            const fullName = authData.user.user_metadata?.full_name || cleanEmail.split('@')[0] || 'Valued Shopper';
            const newProfile: CustomerUser = {
              id: authData.user.id,
              name: fullName,
              email: cleanEmail,
              phone: authData.user.user_metadata?.phone || '+1 (415) 555-0138',
              address: {
                recipientName: fullName,
                phone: authData.user.user_metadata?.phone || '+1 (415) 555-0138',
                street: authData.user.user_metadata?.default_address || '742 Evergreen Terrace, Suite 200',
                city: authData.user.user_metadata?.default_city || 'Austin, TX',
                country: 'United States',
                isDefault: true,
              },
              createdAt: authData.user.created_at,
            };
            await SupabaseService.upsertProfile(newProfile);
            profile = newProfile;
          }

          saveUser(profile);
          setCurrentUser(profile);
          onUserChange(profile);
          setSuccessMsg(`Signed in successfully via Supabase as ${profile.name}!`);
          setIsLoading(false);
          setTimeout(() => {
            onClose();
            setSuccessMsg('');
          }, 600);
          return;
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        setErrorMsg(`Supabase Connection Error: ${message}`);
        setIsLoading(false);
        return;
      }
    }

    // Local fallback if Supabase is unconfigured
    const users = getAllUsers();
    const found = users.find((u) => u.email.toLowerCase() === cleanEmail);

    if (found) {
      setCurrentUser(found);
      onUserChange(found);
      setSuccessMsg(`Welcome back, ${found.name}!`);
    } else {
      setErrorMsg('No local account found. Please click "Create Account" to register.');
      setIsLoading(false);
      return;
    }

    setIsLoading(false);
    setTimeout(() => {
      onClose();
      setSuccessMsg('');
    }, 450);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setIsLoading(true);

    if (!regName.trim() || !regEmail.trim()) {
      setErrorMsg('Name and email are required.');
      setIsLoading(false);
      return;
    }

    const cleanEmail = regEmail.trim().toLowerCase();
    const client = getSupabaseClient();

    if (client) {
      try {
        const { data: authData, error: authError } = await client.auth.signUp({
          email: cleanEmail,
          password: regPassword || 'Password123!',
          options: {
            data: {
              full_name: regName.trim(),
              phone: regPhone.trim(),
              default_city: regCity.trim(),
              default_address: regStreet.trim(),
            },
          },
        });

        if (authError) {
          const msg = authError.message.toLowerCase();
          if (msg.includes('rate limit') || msg.includes('email rate limit')) {
            setErrorMsg(
              '⚠️ Supabase Email Rate Limit Exceeded: The free built-in email service only allows 3 emails per hour. ' +
              'To fix this permanently in 10 seconds: In your Supabase Dashboard -> Authentication -> Providers -> Email -> Uncheck "Confirm email" and click Save. ' +
              'This disables sending confirmation emails and allows immediate, unlimited account creation!'
            );
          } else {
            setErrorMsg(`Supabase Registration Error: ${authError.message}`);
          }
          setIsLoading(false);
          return;
        }

        if (authData?.user) {
          const userUuid = authData.user.id;
          const newProfile: CustomerUser = {
            id: userUuid,
            name: regName.trim(),
            email: cleanEmail,
            phone: regPhone.trim(),
            address: {
              recipientName: regName.trim(),
              phone: regPhone.trim(),
              street: regStreet.trim(),
              city: regCity.trim(),
              country: 'United States',
              isDefault: true,
            },
            createdAt: authData.user.created_at || new Date().toISOString(),
          };

          // Save real profile into Supabase 'profiles' table
          await SupabaseService.upsertProfile(newProfile);

          saveUser(newProfile);
          setCurrentUser(newProfile);
          onUserChange(newProfile);

          if (!authData.session && !authData.user.email_confirmed_at) {
            setSuccessMsg(
              `Account registered in Supabase for ${newProfile.name}! Note: If email confirmation is required, confirm it in Supabase Studio to allow password sign-in across reloads.`
            );
          } else {
            setSuccessMsg(`Account created in Supabase database! Welcome, ${newProfile.name}!`);
          }

          setIsLoading(false);
          setTimeout(() => {
            onClose();
            setSuccessMsg('');
          }, 800);
          return;
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        setErrorMsg(`Supabase Error: ${message}`);
        setIsLoading(false);
        return;
      }
    }

    // Local fallback if Supabase not configured
    const newUser: CustomerUser = {
      id: 'usr-' + Math.random().toString(36).substring(2, 9),
      name: regName.trim(),
      email: cleanEmail,
      phone: regPhone.trim(),
      address: {
        recipientName: regName.trim(),
        phone: regPhone.trim(),
        street: regStreet.trim(),
        city: regCity.trim(),
        country: 'United States',
        isDefault: true,
      },
      createdAt: new Date().toISOString(),
    };

    saveUser(newUser);
    setCurrentUser(newUser);
    onUserChange(newUser);

    setSuccessMsg(`Welcome to Aislexa, ${newUser.name}!`);
    setIsLoading(false);
    setTimeout(() => {
      onClose();
      setSuccessMsg('');
    }, 450);
  };

  const handleSignOut = async () => {
    const client = getSupabaseClient();
    if (client) {
      try {
        await client.auth.signOut();
      } catch {
        // ignore
      }
    }

    setCurrentUser(null);
    onUserChange(null);
    setSuccessMsg('You are now signed out. Browse-Only mode active.');
    setActiveTab('signin');
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in"
        onClick={onClose}
      />

      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden border border-gray-100 animate-in zoom-in-95 duration-200 z-10">
        {/* Header */}
        <div className="bg-[#0071DC] px-6 py-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-lg">
              <i className="fa-solid fa-user-shield text-[#FFC220]" />
            </div>
            <div>
              <h3 className="text-lg font-bold tracking-tight">
                {currentUser ? (currentUser.isDemo ? 'Shopper Account' : 'Aislexa Customer ID') : 'Sign In / Account'}
              </h3>
              <p className="text-xs text-blue-100 flex items-center gap-1.5">
                <i className="fa-solid fa-shield-halved text-[10px] text-[#FFC220]" />
                <span>{currentUser ? 'Worldwide Agentic Web Verified' : 'Browse-Only Mode · Sign In Required'}</span>
              </p>
              <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-emerald-300 font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>Database: {isSupabaseConfigured() ? 'Supabase Cloud (egyywxfmffthtzsrzxjb)' : 'Local Storage Mode'}</span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/20 transition-colors cursor-pointer"
          >
            <i className="fa-solid fa-xmark text-lg" />
          </button>
        </div>

        {/* 1-Click Demo Account Quick Action (Prominent for Judges) */}
        <div className="p-4 bg-gradient-to-r from-blue-50 to-amber-50/60 border-b border-blue-100">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#004F9A] flex items-center gap-1">
              <i className="fa-solid fa-star text-[#FFC220]" />
              Hackathon Fast-Track
            </span>
            <span className="text-[10px] bg-[#FFC220] text-slate-900 font-bold px-2 py-0.5 rounded-full shadow-2xs">
              Judge 1-Click
            </span>
          </div>
          <button
            type="button"
            onClick={handleContinueWithDemo}
            disabled={isLoading}
            className="w-full py-2.5 px-4 bg-white hover:bg-blue-50 border-2 border-[#0071DC] rounded-xl text-xs font-bold text-[#0071DC] transition-all flex items-center justify-between shadow-xs cursor-pointer group"
          >
            <div className="flex items-center gap-2.5">
              <img
                src={DEMO_USER.avatarUrl}
                alt="Sarah"
                className="w-7 h-7 rounded-full object-cover border border-blue-200"
              />
              <div className="text-left">
                <span className="block text-slate-900 font-bold">Continue as Sarah Al-Mansoor</span>
                <span className="block text-[10px] text-slate-500 font-normal">
                  Preloaded with historical orders &amp; live ShipVex tracking
                </span>
              </div>
            </div>
            <i className="fa-solid fa-arrow-right text-xs group-hover:translate-x-1 transition-transform" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200 bg-gray-50 text-xs font-bold">
          <button
            onClick={() => setActiveTab('signin')}
            className={`flex-1 py-3 text-center transition-colors cursor-pointer ${
              activeTab === 'signin'
                ? 'bg-white text-[#0071DC] border-b-2 border-[#0071DC]'
                : 'text-gray-500 hover:text-gray-900'
            }`}
          >
            Sign In
          </button>
          <button
            onClick={() => setActiveTab('register')}
            className={`flex-1 py-3 text-center transition-colors cursor-pointer ${
              activeTab === 'register'
                ? 'bg-white text-[#0071DC] border-b-2 border-[#0071DC]'
                : 'text-gray-500 hover:text-gray-900'
            }`}
          >
            Create Account
          </button>
          <button
            onClick={() => setActiveTab('profile')}
            className={`flex-1 py-3 text-center transition-colors cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-white text-[#0071DC] border-b-2 border-[#0071DC]'
                : 'text-gray-500 hover:text-gray-900'
            }`}
          >
            Profile
          </button>
        </div>

        {/* Body Content */}
        <div className="p-6">
          {initialNotice && (
            <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2 shadow-2xs">
              <i className="fa-solid fa-lock text-amber-600 mt-0.5 shrink-0" />
              <span className="font-semibold leading-relaxed">{initialNotice}</span>
            </div>
          )}

          {errorMsg && (
            <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-2">
              <div className="flex items-start gap-2">
                <i className="fa-solid fa-circle-exclamation text-rose-600 mt-0.5 shrink-0" />
                <span className="leading-relaxed font-medium">{errorMsg}</span>
              </div>
              {errorMsg.includes('Rate Limit') && (
                <div className="pt-2 border-t border-rose-200/60 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleContinueWithDemo}
                    className="px-3 py-1.5 rounded-lg bg-[#0071DC] hover:bg-[#004F9A] text-white text-[11px] font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    Continue with Demo Account (Instant)
                  </button>
                  <a
                    href="https://supabase.com/dashboard/project/egyywxfmffthtzsrzxjb/auth/providers"
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-white border border-rose-300 text-rose-700 hover:bg-rose-100 text-[11px] font-bold transition-colors inline-flex items-center gap-1"
                  >
                    <span>Open Supabase Settings</span>
                    <i className="fa-solid fa-arrow-up-right-from-square text-[9px]" />
                  </a>
                </div>
              )}
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 flex items-center gap-2">
              <i className="fa-solid fa-circle-check shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* TAB 1: SIGN IN */}
          {activeTab === 'signin' && (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <i className="fa-regular fa-envelope absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. sarah.mansoor@example.com"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#0071DC]"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Password
                </label>
                <div className="relative">
                  <i className="fa-solid fa-lock absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#0071DC]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 bg-[#0071DC] hover:bg-[#0057A8] text-white text-xs font-bold rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                {isLoading && <i className="fa-solid fa-spinner fa-spin" />}
                <span>Sign In to Aislexa</span>
              </button>
            </form>
          )}

          {/* TAB 2: REGISTER */}
          {activeTab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="e.g. Tariq Al-Ghamdi"
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#0071DC]"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="name@domain.com"
                    className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#0071DC]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Phone</label>
                  <input
                    type="tel"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="+1 (512) 555-..."
                    className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#0071DC]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">City</label>
                  <select
                    value={regCity}
                    onChange={(e) => setRegCity(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#0071DC]"
                  >
                    <option value="Austin, TX">Austin, TX (Central Hub)</option>
                    <option value="San Francisco, CA">San Francisco, CA (West Coast)</option>
                    <option value="Chicago, IL">New York, NY (East Coast)</option>
                    <option value="Dubai">Dubai (Cross-Border)</option>
                    <option value="New York">New York</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Password</label>
                  <input
                    type="password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#0071DC]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Street / Building Address
                </label>
                <input
                  type="text"
                  value={regStreet}
                  onChange={(e) => setRegStreet(e.target.value)}
                  placeholder="e.g. Olaya St, Building 18, Suite 302"
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#0071DC]"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full mt-2 py-3 bg-[#0071DC] hover:bg-[#0057A8] text-white text-xs font-bold rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                {isLoading && <i className="fa-solid fa-spinner fa-spin" />}
                <span>Create Account &amp; Save Profile</span>
              </button>
            </form>
          )}

          {/* TAB 3: CURRENT PROFILE */}
          {activeTab === 'profile' && (
            <div className="space-y-4">
              {currentUser ? (
                <>
                  <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-12 h-12 rounded-full bg-[#0071DC] text-white flex items-center justify-center font-bold text-base shadow-xs">
                        {currentUser.name.charAt(0)}
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-gray-900">{currentUser.name}</h4>
                        <p className="text-xs text-gray-500">{currentUser.email || 'Signed in'}</p>
                        {currentUser.isDemo && (
                          <span className="inline-block mt-1 text-[10px] bg-blue-100 text-[#0071DC] font-bold px-2 py-0.5 rounded-full">
                            Judge Demo Shopper
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-xs text-gray-600 border-t border-gray-200 pt-3 space-y-1">
                      <p className="font-semibold text-gray-800">
                        <i className="fa-solid fa-location-dot text-[#0071DC] mr-1.5" />
                        Default Shipping Address:
                      </p>
                      <p className="pl-4 text-gray-700">{currentUser.address.street}</p>
                      <p className="pl-4 text-gray-700">
                        {currentUser.address.city}, {currentUser.address.country}
                      </p>
                      {currentUser.address.phone && (
                        <p className="pl-4 text-gray-500">Phone: {currentUser.address.phone}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenOrders();
                      }}
                      className="flex-1 py-2.5 px-3 bg-[#0071DC] hover:bg-[#0057A8] text-white rounded-xl text-xs font-bold transition-colors shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <i className="fa-solid fa-box-open" />
                      <span>My Orders &amp; Tracking</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="py-2.5 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    >
                      Sign Out
                    </button>
                  </div>
                </>
              ) : (
                <div className="text-center py-6 px-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                  <div className="w-14 h-14 mx-auto rounded-full bg-slate-200 text-slate-500 flex items-center justify-center text-2xl shadow-inner">
                    <i className="fa-solid fa-user-slash" />
                  </div>
                  <div>
                    <h4 className="font-bold text-base text-slate-900">You are currently signed out</h4>
                    <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto leading-relaxed">
                      You are browsing Aislexa in Browse-Only Mode. Sign in or create an account to view saved addresses, active orders, and live parcel tracking.
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('signin')}
                      className="w-full sm:w-auto px-5 py-2.5 bg-[#0071DC] hover:bg-[#0057A8] text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('register')}
                      className="w-full sm:w-auto px-5 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                    >
                      Create Account
                    </button>
                  </div>
                  <div className="pt-2 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={handleContinueWithDemo}
                      className="text-xs font-bold text-[#0071DC] hover:underline cursor-pointer"
                    >
                      Or continue as Sarah Al-Mansoor (Demo Account)
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-gray-50 border-t border-gray-100 text-[11px] text-gray-500 flex items-center justify-between">
          <span className="flex items-center gap-1">
            <i className="fa-solid fa-bolt text-[#FFC220]" />
            Worldwide Agentic Web MVP 0.3
          </span>
          <span className="font-semibold text-slate-700 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Session Active
          </span>
        </div>
      </div>
    </div>
  );
};
