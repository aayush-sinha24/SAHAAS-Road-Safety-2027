import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants';
import {
  validatePoliceCredentials,
  createCitizenSession,
  sanitizeSessionForStorage,
  buildIncidentAttribution,
} from '../services/sessionLogic';

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [session, setSession] = useState(null);
  const [isLoadingSession, setIsLoadingSession] = useState(true);

  useEffect(() => {
    let mounted = true;
    const loadSavedSession = async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEYS.session);
        if (raw && mounted) {
          const parsed = JSON.parse(raw);
          const safe = sanitizeSessionForStorage(parsed);
          if (safe) setSession(safe);
        }
      } catch {
        // Ignore corrupted session; user will simply pick role cleanly
      } finally {
        if (mounted) setIsLoadingSession(false);
      }
    };
    loadSavedSession();
    return () => { mounted = false; };
  }, []);

  const persistSession = async (nextSession) => {
    try {
      const safe = sanitizeSessionForStorage(nextSession);
      if (safe) {
        await AsyncStorage.setItem(STORAGE_KEYS.session, JSON.stringify(safe));
      } else {
        await AsyncStorage.removeItem(STORAGE_KEYS.session);
      }
    } catch {
      // Non-fatal: in-memory session still works for the current run
    }
  };

  const loginAsPolice = useCallback(async (badgeNumber, password) => {
    const result = validatePoliceCredentials(badgeNumber, password);
    if (!result.valid) {
      return { success: false, error: result.error };
    }
    setSession(result.session);
    await persistSession(result.session);
    return { success: true, session: result.session };
  }, []);

  const enterAsCitizen = useCallback(async () => {
    const citizenSession = createCitizenSession();
    setSession(citizenSession);
    await persistSession(citizenSession);
    return citizenSession;
  }, []);

  const logout = useCallback(async () => {
    setSession(null);
    await persistSession(null);
  }, []);

  const getIncidentAttribution = useCallback(
    (reportedAt) => buildIncidentAttribution(session, reportedAt),
    [session]
  );

  const value = {
    session,
    isLoadingSession,
    isPolice: session?.role === 'police',
    isCitizen: session?.role === 'citizen',
    loginAsPolice,
    enterAsCitizen,
    logout,
    getIncidentAttribution,
  };

  return (
    <SessionContext.Provider value={value}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error('useSession must be used within a SessionProvider');
  }
  return ctx;
}
