import { DEMO_POLICE_ACCOUNT } from '../constants';

/**
 * Pure session & attribution logic (framework-agnostic for unit testing).
 * SECURITY NOTE: Demo police credentials are for local hackathon demonstration ONLY.
 * Passwords are NEVER persisted to storage.
 */

export const validatePoliceCredentials = (badgeInput, passwordInput) => {
  const badge = (badgeInput || '').trim();
  const password = passwordInput || '';

  if (!badge) {
    return { valid: false, error: 'Please enter your Police Username / Badge ID.' };
  }
  if (!password) {
    return { valid: false, error: 'Please enter your password.' };
  }

  const badgeMatches = badge.toLowerCase() === DEMO_POLICE_ACCOUNT.badgeNumber.toLowerCase();
  const passwordMatches = password === DEMO_POLICE_ACCOUNT.password;

  if (!badgeMatches || !passwordMatches) {
    return {
      valid: false,
      error: 'Invalid credentials. Use demo username "admin" and password "1234".',
    };
  }

  return {
    valid: true,
    session: {
      role: 'police',
      badgeNumber: DEMO_POLICE_ACCOUNT.badgeNumber,
      officerDisplayName: DEMO_POLICE_ACCOUNT.displayName,
      unit: DEMO_POLICE_ACCOUNT.unit,
      sessionCreatedAt: new Date().toISOString(),
      isDemoSession: true,
    },
  };
};

export const createCitizenSession = () => ({
  role: 'citizen',
  badgeNumber: null,
  officerDisplayName: null,
  unit: null,
  sessionCreatedAt: new Date().toISOString(),
  isDemoSession: false,
});

/**
 * Strips any sensitive fields before saving session metadata to AsyncStorage.
 */
export const sanitizeSessionForStorage = (session) => {
  if (!session || (session.role !== 'police' && session.role !== 'citizen')) {
    return null;
  }
  if (session.role === 'police') {
    return {
      role: 'police',
      badgeNumber: session.badgeNumber || null,
      officerDisplayName: session.officerDisplayName || DEMO_POLICE_ACCOUNT.displayName,
      unit: session.unit || DEMO_POLICE_ACCOUNT.unit,
      sessionCreatedAt: session.sessionCreatedAt || new Date().toISOString(),
      isDemoSession: true,
    };
  }
  return {
    role: 'citizen',
    badgeNumber: null,
    officerDisplayName: null,
    unit: null,
    sessionCreatedAt: session.sessionCreatedAt || new Date().toISOString(),
    isDemoSession: false,
  };
};

/**
 * Builds the standardized incident attribution block attached to every new incident.
 */
export const buildIncidentAttribution = (session, reportedAt = new Date().toISOString()) => {
  const isPolice = session?.role === 'police' && !!session?.badgeNumber;
  return {
    reportingMode: isPolice ? 'police' : 'citizen',
    officerBadgeNumber: isPolice ? session.badgeNumber : null,
    officerDisplayName: isPolice
      ? (session.officerDisplayName || DEMO_POLICE_ACCOUNT.displayName)
      : null,
    isDemoAuthentication: isPolice ? Boolean(session.isDemoSession ?? true) : false,
    reportedAt,
  };
};
