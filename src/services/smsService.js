import { Linking, Platform } from 'react-native';

/**
 * smsService.js — SAHAAS Road Safety Edition
 *
 * Replaces the previous fake no-op `{ success: true }` stub with an honest,
 * user-initiated native SMS composer flow.
 *
 * SAHAAS never claims an SMS was delivered automatically unless a real SMS
 * gateway confirms delivery. Opening the composer lets the user review and
 * send the alert manually from their own phone.
 */

export const buildEmergencySMSText = (fir) => {
  const ref = fir?.referenceNumber || 'UNASSIGNED';
  const type = fir?.incidentType || 'Road Safety Incident';
  const severity = fir?.severity || 'Medium';
  const address = fir?.location?.address || 'Location unavailable';
  const maps = fir?.location?.googleMapsUrl ? `\nMap: ${fir.location.googleMapsUrl}` : '';
  const injured = fir?.injured ? 'Injuries reported: YES' : 'Injuries reported: No';
  const vehicle = fir?.vehicleNumber && fir.vehicleNumber !== 'Not provided'
    ? `\nVehicle: ${fir.vehicleNumber}`
    : '';
  const roleLine = fir?.reportingMode === 'police'
    ? `\nReported by: Police Demo (${fir.officerBadgeNumber || 'N/A'})`
    : '\nReported by: Citizen';

  return (
    `SAHAAS Road Safety Alert\n` +
    `Ref: ${ref}\n` +
    `Incident: ${type} (${severity} Priority)\n` +
    `${injured}${vehicle}${roleLine}\n` +
    `Location: ${address}${maps}`
  );
};

export const buildSMSUrl = (phoneNumber, message) => {
  const cleanPhone = String(phoneNumber || '').replace(/[^\d+]/g, '');
  const separator = Platform.OS === 'ios' ? '&' : '?';
  const encodedBody = encodeURIComponent(message || '');
  return `sms:${cleanPhone}${separator}body=${encodedBody}`;
};

/**
 * Opens the device's native SMS composer prefilled with incident details.
 * Returns `{ opened: true, status: 'composer_opened' }` — NEVER claims delivery.
 */
export const openEmergencySMSComposer = async ({ phoneNumber, fir, customMessage }) => {
  const message = customMessage || buildEmergencySMSText(fir);
  const url = buildSMSUrl(phoneNumber || '', message);

  try {
    const canOpen = await Linking.canOpenURL(url);
    if (!canOpen) {
      return {
        opened: false,
        status: 'unavailable',
        error: 'No SMS app is available on this device to compose a message.',
      };
    }
    await Linking.openURL(url);
    return {
      opened: true,
      status: 'composer_opened',
      note: 'SMS composer opened. Message is only sent if you tap Send in your messaging app.',
    };
  } catch (err) {
    return {
      opened: false,
      status: 'error',
      error: `Could not open SMS composer: ${err?.message || 'Unknown error'}`,
    };
  }
};
