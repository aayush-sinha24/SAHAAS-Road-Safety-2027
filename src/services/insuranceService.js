import { storeClaim, getAllClaims, getClaimsByFIR } from './storageService';
import { verifyEvidenceByFIR } from './evidenceService';

/**
 * insuranceService.js — SAHAAS Road Safety Edition
 *
 * Manages local demonstration insurance claim drafts backed by local SHA-256
 * Evidence Integrity checks. Clearly labeled as local demo records (not connected
 * to live insurance company APIs).
 */

const generateClaimId = () => {
  const now = new Date();
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const random = Math.floor(Math.random() * 99999).toString().padStart(5, '0');
  return `CLM-${datePart}-${random}`;
};

export const submitInsuranceClaim = async (fir, provider, additionalDetails = {}) => {
  if (!fir?.referenceNumber) {
    return { success: false, error: 'Please select a valid incident report first.' };
  }
  if (!provider?.name) {
    return { success: false, error: 'Please select an insurance provider.' };
  }

  const claimId = generateClaimId();

  try {
    const integrityResult = await verifyEvidenceByFIR(fir.referenceNumber);

    if (integrityResult.status === 'MODIFIED') {
      return {
        success: false,
        blocked: true,
        error:
          'Local SHA-256 integrity check detected that this evidence record was modified. ' +
          'Draft claim creation is blocked until the evidence record is reviewed.',
        integrityResult,
      };
    }

    const claim = {
      claimId,
      firReferenceNumber: fir.referenceNumber,
      incidentType: fir.incidentType || 'Road Safety Incident',
      severity: fir.severity || 'Medium',
      reportingMode: fir.reportingMode || 'citizen',
      officerBadgeNumber: fir.officerBadgeNumber || null,
      provider: provider.name,
      providerId: provider.id,
      providerType: provider.type,
      claimType: additionalDetails.claimType || 'Vehicle Accident',
      contactPhone: (additionalDetails.contactPhone || '').trim(),
      notes: (additionalDetails.notes || '').trim(),
      status: 'LOCAL DEMO DRAFT SAVED',
      isDemoRecord: true,
      integrityStatus: integrityResult.status,
      evidenceId: integrityResult.evidenceId || fir.evidenceId || null,
      submittedAt: new Date().toISOString(),
    };

    const stored = await storeClaim(claim);
    if (!stored) {
      return { success: false, error: 'Could not save claim draft to local storage.' };
    }

    return {
      success: true,
      claimId,
      claim,
      integrityResult,
    };
  } catch (err) {
    return {
      success: false,
      error: `Claim draft failed: ${err?.message || 'Unexpected error'}`,
    };
  }
};

export { getAllClaims, getClaimsByFIR };
