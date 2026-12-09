import { createContext, useContext, useEffect, useState } from 'react';

const AuthContext = createContext(null);

export async function apiRequest(path, method = 'GET', body) {
  const options = { method, credentials: 'same-origin' };
  if (method !== 'GET') {
    options.headers = { 'X-IRON-HEART-CSRF': '1', 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body ?? {});
  }
  const response = await fetch(`/api/${path}`, options);
  if (response.status === 204) return;
  const data = await response.json();
  if (!response.ok) {
    throw Object.assign(new Error(data.message || 'Request failed. Please try again.'), {
      status: response.status, data,
    });
  }
  return data;
}

export const authRequest = (path, method, body) => apiRequest(`auth/${path}`, method, body);


export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');

  async function restore() {
    setStatus('loading');
    try {
      const data = await authRequest('me');
      setUser(data.user);
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }

  useEffect(() => { restore(); }, []);

  async function logout() {
    await authRequest('logout', 'POST');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, setUser, status, restore, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

export function SessionStatus() {
  const { status, restore } = useAuth();
  return (
    <div className="p-gutter-lg text-on-surface" role="status">
      {status === 'loading' ? 'Checking your session…' : (
        <>
          <p>Could not connect to the sign-in service.</p>
          <button type="button" className="underline" onClick={restore}>Try again</button>
        </>
      )}
    </div>
  );
}
