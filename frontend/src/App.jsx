import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { NavLink, Route, Routes, useNavigate, useLocation } from 'react-router-dom';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
});

function readLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function useStoredState(key, fallback) {
  const [value, setValue] = useState(() => readLS(key, fallback));
  useEffect(() => {
    writeLS(key, value);
  }, [key, value]);
  return [value, setValue];
}

function formatApiError(err) {
  const data = err?.response?.data;
  if (!data) return 'Network error. Make sure the backend is running.';

  if (Array.isArray(data.issues) && data.issues.length) {
    return data.issues
      .map(issue => `${issue.path?.join('.') || 'field'}: ${issue.message}`)
      .join(' | ');
  }

  return data.message || 'Request failed';
}

function AppShell({ children, user, onLogout }) {
  const location = useLocation();
  return (
    <div className="page">
      <div className="navbar">
        <div className="brand">
          <strong>MFA Demo</strong>
          <span>Register → Login → MFA Setup → Verify</span>
        </div>
        <div className="navlinks">
          <NavLink to="/" className={({ isActive }) => (isActive && location.pathname === '/' ? 'active' : '')}>Home</NavLink>
          <NavLink to="/register" className={({ isActive }) => (isActive ? 'active' : '')}>Register</NavLink>
          <NavLink to="/login" className={({ isActive }) => (isActive ? 'active' : '')}>Login</NavLink>
          <NavLink to="/dashboard" className={({ isActive }) => (isActive ? 'active' : '')}>Dashboard</NavLink>
          <NavLink to="/verify-mfa" className={({ isActive }) => (isActive ? 'active' : '')}>Verify MFA</NavLink>
          {user ? <button onClick={onLogout}>Logout</button> : null}
        </div>
      </div>
      {children}
    </div>
  );
}

function Home() {
  return (
    <>
      <div className="hero">
        <p className="eyebrow">Multi-Factor Authentication Demo</p>
        <h1>Run the MFA project end-to-end in VS Code</h1>
        <p className="sub">
          This version includes a visible registration page, login page, MFA setup, and MFA verification.
          It talks to the backend endpoints already present in the generated project.
        </p>
      </div>

      <div className="grid">
        <div className="card">
          <div className="card-head"><h2>Quick start</h2></div>
          <ol className="steps">
            <li>Start backend on <code>http://localhost:5000</code>.</li>
            <li>Start frontend on <code>http://localhost:5173</code>.</li>
            <li>Open <code>/register</code> to create an account.</li>
            <li>Log in, then use <strong>Setup MFA</strong> from the dashboard.</li>
            <li>Scan the QR code with Google Authenticator or Authy.</li>
            <li>Log out, log back in, and verify with TOTP, email OTP, or backup code.</li>
          </ol>
        </div>

        <div className="card">
          <div className="card-head"><h2>Backend routes used</h2></div>
          <div className="stack">
            <span>/api/auth/register</span>
            <span>/api/auth/login</span>
            <span>/api/auth/mfa/setup</span>
            <span>/api/auth/mfa/enable</span>
            <span>/api/auth/mfa/send-email-otp</span>
            <span>/api/auth/mfa/verify-login</span>
            <span>/api/auth/refresh</span>
            <span>/api/auth/logout</span>
            <span>/api/auth/me</span>
          </div>
          <p className="muted" style={{ marginTop: 12 }}>
            These are the actual endpoints in the zip. The frontend below is built to match them.
          </p>
        </div>
      </div>
    </>
  );
}

function RegisterPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '' });

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post('/api/auth/register', {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      toast.success(data.message || 'Account created.');
      setForm({ name: '', email: '', password: '' });
      navigate('/login');
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid">
      <div className="card">
        <div className="card-head"><h2>Register</h2></div>
        <form className="form" onSubmit={submit}>
          <input
            placeholder="Full name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <input
            type="password"
            placeholder="Password (minimum 8 characters)"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <button disabled={loading} type="submit">{loading ? 'Please wait...' : 'Create account'}</button>
        </form>
      </div>

      <div className="card">
        <div className="card-head"><h2>Why this page matters</h2></div>
        <div className="notice">
          This page exists as a separate route, so you can always open it directly with <code>/register</code>.
        </div>
        <p className="muted">
          The backend validates name, email, and password. Use a real email format and a password with at least 8 characters.
        </p>
      </div>
    </div>
  );
}

function LoginPage({ setToken, setTempToken, setUser }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ email: '', password: '' });

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post('/api/auth/login', {
        email: form.email.trim(),
        password: form.password,
      });

      setUser(data.user || null);

      if (data.mfaRequired) {
        setTempToken(data.tempToken || '');
        toast('MFA is required. Continue on the verification page.');
        navigate('/verify-mfa');
      } else {
        setToken(data.accessToken || '');
        setTempToken('');
        toast.success(data.message || 'Login successful.');
        navigate('/dashboard');
      }
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid">
      <div className="card">
        <div className="card-head"><h2>Login</h2></div>
        <form className="form" onSubmit={submit}>
          <input
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <input
            type="password"
            placeholder="Password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <button disabled={loading} type="submit">{loading ? 'Please wait...' : 'Login'}</button>
        </form>
      </div>

      <div className="card">
        <div className="card-head"><h2>Login flow</h2></div>
        <ol className="steps">
          <li>Password-only accounts log in immediately and receive a JWT access token.</li>
          <li>Accounts with MFA enabled receive a temporary MFA token and are sent to the verification page.</li>
        </ol>
      </div>
    </div>
  );
}

function VerifyMfaPage({ tempToken, setToken, setTempToken, setUser }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ method: 'totp', code: '' });

  useEffect(() => {
    if (!tempToken) {
      toast('No MFA session found. Please log in first.');
    }
  }, [tempToken]);

  const sendEmailOtp = async () => {
    try {
      const { data } = await api.post('/api/auth/mfa/send-email-otp', { tempToken });
      if (data.devMode) {
        toast.success(`Email OTP generated in dev mode: ${data.codeInDevOnly}`);
      } else {
        toast.success('Email OTP sent.');
      }
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const verify = async (e) => {
    e.preventDefault();
    if (!tempToken) {
      toast.error('Please log in again to obtain a temporary MFA token.');
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post('/api/auth/mfa/verify-login', {
        tempToken,
        code: form.code.trim(),
        method: form.method,
      });
      setToken(data.accessToken || '');
      setTempToken('');
      setUser(data.user || null);
      toast.success(data.message || 'MFA verified.');
      navigate('/dashboard');
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid">
      <div className="card">
        <div className="card-head"><h2>Verify MFA</h2></div>
        <form className="form" onSubmit={verify}>
          <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
            <option value="totp">Authenticator app (TOTP)</option>
            <option value="email">Email OTP</option>
            <option value="backup">Backup code</option>
          </select>
          <input
            placeholder="Enter OTP or backup code"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
          />
          <div className="row">
            <button disabled={loading} type="submit">{loading ? 'Please wait...' : 'Verify'}</button>
            {form.method === 'email' ? (
              <button type="button" className="secondary" onClick={sendEmailOtp}>
                Send email OTP
              </button>
            ) : null}
          </div>
        </form>
      </div>

      <div className="card">
        <div className="card-head"><h2>What happens here</h2></div>
        <p className="muted">
          The backend receives the temporary MFA token created during login, then checks the OTP against the user’s TOTP secret, email OTP, or backup code list.
        </p>
      </div>
    </div>
  );
}

function DashboardPage({ token, user, setUser, setToken, setTempToken }) {
  const [setup, setSetup] = useState(null);
  const [backupCodes, setBackupCodes] = useState([]);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [profile, setProfile] = useState(user);

  const authHeaders = useMemo(() => (token ? { Authorization: `Bearer ${token}` } : {}), [token]);

  const loadMe = async () => {
    if (!token) return;
    const { data } = await api.get('/api/auth/me', { headers: authHeaders });
    setProfile(data.user);
    setUser(data.user);
  };

  useEffect(() => {
    if (token) {
      loadMe().catch(() => {});
    }
  }, [token]);

  const startSetup = async () => {
    setBusy(true);
    try {
      const { data } = await api.post('/api/auth/mfa/setup', {}, { headers: authHeaders });
      setSetup(data);
      toast.success(data.message || 'MFA setup created.');
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const enable = async () => {
    setBusy(true);
    try {
      const { data } = await api.post('/api/auth/mfa/enable', { code }, { headers: authHeaders });
      setBackupCodes(data.backupCodes || []);
      setSetup(null);
      toast.success(data.message || 'MFA enabled.');
      setCode('');
      await loadMe();
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const refreshToken = async () => {
    try {
      const { data } = await api.post('/api/auth/refresh');
      setToken(data.accessToken || '');
      toast.success('Access token refreshed.');
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const logout = async () => {
    try {
      await api.post('/api/auth/logout');
    } catch {}
    setToken('');
    setTempToken('');
    setUser(null);
    setSetup(null);
    setBackupCodes([]);
    setProfile(null);
    toast.success('Logged out.');
  };

  const current = profile || user;

  return (
    <div className="grid">
      <div className="card">
        <div className="card-head"><h2>Dashboard</h2></div>
        {!current ? (
          <p className="muted">No user is loaded yet. Log in first.</p>
        ) : (
          <>
            <div className="profile">
              <div>
                <strong>{current.name}</strong>
                <p>{current.email}</p>
              </div>
              <div className={`pill ${current.mfaEnabled ? 'on' : 'off'}`}>
                {current.mfaEnabled ? 'MFA Enabled' : 'MFA Disabled'}
              </div>
            </div>

            <div className="row">
              <button onClick={startSetup} disabled={busy || current.mfaEnabled || !token}>
                Setup MFA
              </button>
              <button onClick={refreshToken} className="secondary" disabled={!token}>
                Refresh token
              </button>
              <button onClick={logout} className="secondary">
                Logout
              </button>
            </div>
          </>
        )}
      </div>

      <div className="card">
        <div className="card-head"><h2>MFA setup</h2></div>
        <p className="muted">
          Click <strong>Setup MFA</strong> after your first password login. The backend will return a QR code and secret.
        </p>
        {setup?.qrCodeDataUrl ? (
          <div className="setupBox">
            <p className="muted">Scan the QR code in Google Authenticator or Authy.</p>
            <img className="qr" alt="MFA QR code" src={setup.qrCodeDataUrl} />
            <p className="small">Secret: <code>{setup.secretBase32}</code></p>
            <div className="form inline">
              <input
                placeholder="Enter 6-digit authenticator code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
              <button onClick={enable} disabled={busy}>Enable</button>
            </div>
          </div>
        ) : (
          <div className="notice">No setup in progress.</div>
        )}
      </div>

      {backupCodes.length > 0 ? (
        <div className="card">
          <div className="card-head"><h2>Backup codes</h2></div>
          <p className="muted">Save these codes now. Each one works once.</p>
          <div className="codes">
            {backupCodes.map((c) => <code key={c}>{c}</code>)}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function App() {
  const [token, setToken] = useStoredState('mfa_access_token', '');
  const [tempToken, setTempToken] = useStoredState('mfa_temp_token', '');
  const [user, setUser] = useStoredState('mfa_user', null);
  const [booting, setBooting] = useState(true);

  const refreshCurrentUser = async (accessToken = token) => {
    if (!accessToken) return null;
    const { data } = await api.get('/api/auth/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    setUser(data.user);
    return data.user;
  };

  useEffect(() => {
    (async () => {
      try {
        if (token) {
          await refreshCurrentUser(token);
        } else {
          try {
            const { data } = await api.post('/api/auth/refresh');
            if (data.accessToken) {
              setToken(data.accessToken);
              await refreshCurrentUser(data.accessToken);
            }
          } catch {}
        }
      } finally {
        setBooting(false);
      }
    })();
  }, []);

  const logout = async () => {
    try {
      await api.post('/api/auth/logout');
    } catch {}
    setToken('');
    setTempToken('');
    setUser(null);
    toast.success('Logged out.');
  };

  if (booting) {
    return (
      <div className="page">
        <div className="card"><p className="muted">Loading MFA app...</p></div>
      </div>
    );
  }

  return (
    <AppShell user={user} onLogout={logout}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<LoginPage setToken={setToken} setTempToken={setTempToken} setUser={setUser} />} />
        <Route path="/verify-mfa" element={<VerifyMfaPage tempToken={tempToken} setToken={setToken} setTempToken={setTempToken} setUser={setUser} />} />
        <Route path="/dashboard" element={<DashboardPage token={token} user={user} setUser={setUser} setToken={setToken} setTempToken={setTempToken} />} />
      </Routes>
    </AppShell>
  );
}
