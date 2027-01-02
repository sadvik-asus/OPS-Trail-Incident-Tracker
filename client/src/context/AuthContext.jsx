import { createContext, useContext, useEffect, useState } from 'react';
import {
  fetchCurrentUser,
  signin as signinRequest,
  startDemoSession as startDemoSessionRequest,
  signout as signoutRequest,
  signup as signupRequest,
} from '../api/auth.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    let active = true;
    fetchCurrentUser()
      .then((currentUser) => {
        if (active) {
          setUser(currentUser);
          setStatus('authenticated');
        }
      })
      .catch((error) => {
        if (!active) return;
        if (error.response?.status === 401) {
          setUser(null);
          setStatus('anonymous');
        } else {
          setStatus('error');
        }
      });

    return () => {
      active = false;
    };
  }, []);

  async function signup(credentials) {
    const nextUser = await signupRequest(credentials);
    setUser(nextUser);
    setStatus('authenticated');
  }

  async function signin(credentials) {
    const nextUser = await signinRequest(credentials);
    setUser(nextUser);
    setStatus('authenticated');
  }

  async function startDemoSession() {
    const guest = await startDemoSessionRequest();
    setUser(guest);
    setStatus('authenticated');
  }

  async function signout() {
    await signoutRequest();
    setUser(null);
    setStatus('anonymous');
  }

  return (
    <AuthContext.Provider value={{ user, status, signup, signin, startDemoSession, signout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
