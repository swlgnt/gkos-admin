import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import type { AccountPayload } from '../shared/types';
import { ApiError, isSessionError, rpc } from './api';
import { resetSeen, runPulse, stopBackgroundPulse, type PulsePayload } from './notify';
import { getDeviceEmail, getDeviceToken, getPin, wipeDevice } from './secure';

/** boot -> login -> setpin -> ready; locked whenever the app returns after 5 minutes away. */
export type Phase = 'boot' | 'login' | 'setpin' | 'locked' | 'ready';

const CACHE_KEY = 'gkos_account_cache_v1';
const LOCK_AFTER_MS = 5 * 60_000;
const FOREGROUND_PULSE_MS = 60_000;

interface Toast {
  id: number;
  text: string;
  error: boolean;
}

interface Ctx {
  phase: Phase;
  setPhase: (p: Phase) => void;
  email: string;
  account: AccountPayload | null;
  loading: boolean;
  lastSync: number;
  pulse: PulsePayload | null;
  refresh: (silent?: boolean) => Promise<AccountPayload | null>;
  /** Calls a token-first RPC with this device's token; handles revoked sessions. */
  call: <T = unknown>(fn: string, ...args: unknown[]) => Promise<T>;
  /** Call + refresh + toast, for buttons that change data. */
  act: (label: string, fn: string, ...args: unknown[]) => Promise<boolean>;
  signedIn: (email: string) => Promise<void>;
  logout: (revokeOnServer?: boolean) => Promise<void>;
  toast: (text: string, error?: boolean) => void;
  toasts: Toast[];
}

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [phase, setPhase] = useState<Phase>('boot');
  const [email, setEmail] = useState('');
  const [account, setAccount] = useState<AccountPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [lastSync, setLastSync] = useState(0);
  const [pulse, setPulse] = useState<PulsePayload | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const awayAt = useRef(0);
  const phaseRef = useRef<Phase>('boot');
  phaseRef.current = phase;

  const toast = useCallback((text: string, error = false) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, error }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), error ? 6000 : 3500);
  }, []);

  const logout = useCallback(async (revokeOnServer = true) => {
    const tok = await getDeviceToken();
    if (revokeOnServer && tok) rpc('logout', tok).catch(() => {});
    await wipeDevice();
    await AsyncStorage.removeItem(CACHE_KEY);
    await resetSeen();
    await stopBackgroundPulse();
    setAccount(null);
    setEmail('');
    setPhase('login');
  }, []);

  const handleSessionLoss = useCallback(
    async (err: unknown) => {
      if (isSessionError(err)) {
        await logout(false);
        toast('Sesi perangkat ini sudah tidak berlaku (dicabut atau kedaluwarsa). Silakan login OTP lagi.', true);
        return true;
      }
      return false;
    },
    [logout, toast]
  );

  const call = useCallback(
    async <T,>(fn: string, ...args: unknown[]): Promise<T> => {
      const tok = await getDeviceToken();
      if (!tok) throw new ApiError('Perangkat belum login.');
      try {
        return await rpc<T>(fn, tok, ...args);
      } catch (err) {
        await handleSessionLoss(err);
        throw err;
      }
    },
    [handleSessionLoss]
  );

  const refresh = useCallback(
    async (silent = false): Promise<AccountPayload | null> => {
      setLoading(true);
      try {
        const acc = await call<AccountPayload>('account');
        if (acc.role !== 'admin') {
          await logout(true);
          toast('Aplikasi ini khusus admin.', true);
          return null;
        }
        setAccount(acc);
        setLastSync(Date.now());
        AsyncStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), acc })).catch(() => {});
        return acc;
      } catch (err) {
        if (!silent && !isSessionError(err)) toast(err instanceof Error ? err.message : 'Gagal memuat data.', true);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [call, logout, toast]
  );

  const act = useCallback(
    async (label: string, fn: string, ...args: unknown[]): Promise<boolean> => {
      try {
        await call(fn, ...args);
        toast(label);
        refresh(true);
        return true;
      } catch (err) {
        if (!isSessionError(err)) toast(err instanceof Error ? err.message : 'Gagal memproses.', true);
        return false;
      }
    },
    [call, refresh, toast]
  );

  const signedIn = useCallback(async (mail: string) => {
    setEmail(mail);
    await resetSeen();
    setPhase('setpin');
  }, []);

  const doPulse = useCallback(async () => {
    try {
      const p = await runPulse();
      if (p) setPulse(p);
    } catch (err) {
      await handleSessionLoss(err);
    }
  }, [handleSessionLoss]);

  // Boot: show cached data immediately ("akses cepat"), then lock screen.
  useEffect(() => {
    (async () => {
      const [tok, mail, pin] = await Promise.all([getDeviceToken(), getDeviceEmail(), getPin()]);
      if (!tok) {
        setPhase('login');
        return;
      }
      setEmail(mail);
      try {
        const cached = JSON.parse((await AsyncStorage.getItem(CACHE_KEY)) || 'null') as { ts: number; acc: AccountPayload } | null;
        if (cached?.acc) {
          setAccount(cached.acc);
          setLastSync(cached.ts);
        }
      } catch {
        // ignore broken cache
      }
      setPhase(pin ? 'locked' : 'setpin');
    })();
  }, []);

  // Once unlocked: refresh data, check pulse now and every minute while open.
  useEffect(() => {
    if (phase !== 'ready') return;
    refresh(true);
    doPulse();
    const id = setInterval(doPulse, FOREGROUND_PULSE_MS);
    return () => clearInterval(id);
  }, [phase, refresh, doPulse]);

  // Auto-lock after 5 minutes in the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s: AppStateStatus) => {
      if (s === 'background') awayAt.current = Date.now();
      if (s === 'active' && phaseRef.current === 'ready' && awayAt.current && Date.now() - awayAt.current > LOCK_AFTER_MS) {
        setPhase('locked');
      }
    });
    return () => sub.remove();
  }, []);

  return (
    <AppCtx.Provider
      value={{ phase, setPhase, email, account, loading, lastSync, pulse, refresh, call, act, signedIn, logout, toast, toasts }}
    >
      {children}
    </AppCtx.Provider>
  );
}

export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp outside AppProvider');
  return c;
}
