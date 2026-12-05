import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { auth } from '../api/index.js';
import { CAPABILITIES } from '../lib/capabilities.js';
import { ROLES } from '../mock/people.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  // Set when the session could not be checked. That person may well be signed in.
  const [error, setError] = useState(null);

  const accept = useCallback(({ data }) => {
    setUser(data);
    setError(null);
    return data;
  }, []);

  const resume = useCallback(() => {
    setReady(false);
    auth
      .current()
      .then(accept)
      .catch(setError)
      .finally(() => setReady(true));
  }, [accept]);

  useEffect(resume, [resume]);

  // Sent by src/api/request.js when the server has ended the session.
  useEffect(() => {
    const signedOut = () => setUser(null);
    window.addEventListener('spacenova:signed-out', signedOut);
    return () => window.removeEventListener('spacenova:signed-out', signedOut);
  }, []);

  const login = useCallback(async (credentials) => accept(await auth.login(credentials)), [accept]);
  const loginAs = useCallback(async (role) => accept(await auth.loginAs(role)), [accept]);

  const logout = useCallback(async () => {
    await auth.logout();
    setUser(null);
  }, []);

  const value = useMemo(() => {
    const role = user?.role ?? 'guest';
    const capabilities = CAPABILITIES[role] ?? CAPABILITIES.guest;
    return {
      user,
      ready,
      error,
      resume,
      role,
      roleLabel: ROLES[role]?.label ?? 'Guest',
      isGuest: !user,
      capabilities,
      can: (capability) => capabilities.includes(capability),
      login,
      loginAs,
      logout,
      setUser,
    };
  }, [user, ready, error, resume, login, loginAs, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

export { CAPABILITIES };
