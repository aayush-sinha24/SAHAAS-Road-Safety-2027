import React, { useState } from 'react';
import { View, StyleSheet, Linking, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '../theme';
import { EMERGENCY_CONTACTS } from '../constants';
import { useSession } from '../context/SessionContext';
import { openEmergencySMSComposer } from '../services/smsService';
import { approveDemoDispatchRecommendation } from '../services/soteaiService';
import { appendAuditEvent } from '../services/evidenceService';
import {
  AppScreen,
  AppHeader,
  AppCard,
  AppText,
  StatusBadge,
  Notice,
  SectionHeader,
  MetadataRow,
  Divider,
  SecondaryButton,
  DestructiveButton,
  SuccessButton,
} from '../components/ui';

const EMERGENCY_SERVICES = [
  {
    id: 'national',
    label: 'National emergency (ERSS)',
    number: EMERGENCY_CONTACTS.national,
    sublabel: 'Unified police, fire, and ambulance',
    icon: 'alert-circle-outline',
    primary: true,
    description: 'Opens your phone dialler for national helpline 112.',
  },
  {
    id: 'police',
    label: 'Police control room',
    number: EMERGENCY_CONTACTS.police,
    sublabel: 'Official police helpline',
    icon: 'shield-outline',
    primary: false,
    description: 'Opens your phone dialler for 100. Share your reference number and GPS location with the operator.',
  },
  {
    id: 'ambulance',
    label: 'Ambulance / EMS',
    number: EMERGENCY_CONTACTS.ambulance,
    sublabel: 'Emergency medical services',
    icon: 'medkit-outline',
    primary: false,
    description: 'Opens your phone dialler for 108 medical assistance.',
  },
  {
    id: 'fire',
    label: 'Fire and rescue',
    number: EMERGENCY_CONTACTS.fire,
    sublabel: 'Official fire helpline',
    icon: 'flame-outline',
    primary: false,
    description: 'Opens your phone dialler for 101 fire and rescue.',
  },
];

export default function DispatchScreen({ navigation, route }) {
  const { language, fir } = route.params || {};
  const { session } = useSession();

  const [busyId, setBusyId] = useState(null);
  const [approvingDemo, setApprovingDemo] = useState(false);
  const [demoApproved, setDemoApproved] = useState(false);
  const [smsStatus, setSmsStatus] = useState('');

  const confirmAndCall = (service) => {
    if (busyId) return;
    Alert.alert(
      `Call ${service.label} (${service.number})?`,
      `This opens your phone dialler for official emergency number ${service.number}. SAHAAS does not automatically dispatch vehicles.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `Open dialler (${service.number})`,
          onPress: () => initiateCall(service),
        },
      ]
    );
  };

  const initiateCall = async (service) => {
    setBusyId(service.id);
    try {
      const telUrl = `tel:${service.number}`;
      const supported = await Linking.canOpenURL(telUrl);
      if (!supported) {
        Alert.alert(
          'Dialler unavailable',
          `This device cannot open the phone dialler automatically. Please dial ${service.number} manually.`
        );
        return;
      }

      await Linking.openURL(telUrl);

      if (fir?.referenceNumber) {
        await appendAuditEvent(fir.referenceNumber, {
          type: 'emergency_call_initiated',
          title: `Emergency call initiated (${service.number})`,
          detail: `User opened phone dialler for ${service.label}`,
          actorRole: session?.role || null,
          actorBadge: session?.badgeNumber || null,
        });
      }

      navigation.navigate('Call', {
        language,
        service,
        fir,
        callInitiatedAt: new Date().toISOString(),
      });
    } catch {
      Alert.alert(
        'Dialler error',
        `Could not launch dialler. Please dial ${service.number} manually from your phone app.`
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenSMSComposer = async () => {
    const res = await openEmergencySMSComposer({ phoneNumber: '', fir });
    if (res.opened) {
      setSmsStatus(
        'SMS composer opened. A message is only sent if you confirm inside your messaging app.'
      );
    } else {
      setSmsStatus('');
      Alert.alert('SMS composer unavailable', res.error || 'Could not open messaging app.');
    }
  };

  const handleApproveDemoRecommendation = async () => {
    const rec = fir?.ambulanceRecommendation;
    if (!rec || approvingDemo || demoApproved) return;
    setApprovingDemo(true);
    try {
      const res = await approveDemoDispatchRecommendation({
        recommendationId: rec.recommendationId,
        dispatcherId: session?.badgeNumber || 'SAHAAS-DEMO-OPERATOR',
      });
      if (res.approved) {
        setDemoApproved(true);
        Alert.alert(
          'Demo approval recorded',
          'Human-in-the-loop approval recorded in demonstration mode. This does not dispatch a real ambulance. Call 108 or 112 for real emergencies.'
        );
      } else {
        Alert.alert('Demo approval failed', res.error || 'Could not record demo approval.');
      }
    } finally {
      setApprovingDemo(false);
    }
  };

  const rec = fir?.ambulanceRecommendation || null;
  const hasCoords =
    typeof fir?.location?.latitude === 'number' && typeof fir?.location?.longitude === 'number';

  return (
    <AppScreen
      scroll
      header={
        <AppHeader
          title="Emergency coordination"
          subtitle={fir?.referenceNumber ? `Ref ${fir.referenceNumber}` : 'Official helplines'}
          onBack={() => navigation.goBack()}
        />
      }
    >
      {/* Honest Coordination Notice */}
      <Notice
        tone="info"
        title="Manual dialler handoff"
        message="Selecting a helpline asks for confirmation and opens your native phone dialler. SAHAAS does not automatically dispatch vehicles."
        style={styles.sectionGap}
      />

      {/* Incident Location Reference */}
      <AppCard style={styles.sectionGap}>
        <View style={styles.locRow}>
          <Ionicons name="location-outline" size={20} color={colors.authority} style={styles.locIcon} />
          <View style={styles.locBody}>
            <AppText variant="meta">Incident location</AppText>
            <AppText variant="bodyMedium" style={styles.locAddress}>
              {fir?.location?.address || 'Location unavailable'}
            </AppText>
            {hasCoords ? (
              <AppText variant="meta" tabular style={styles.locCoords}>
                {fir.location.latitude.toFixed(5)}, {fir.location.longitude.toFixed(5)}
              </AppText>
            ) : null}
          </View>
        </View>
      </AppCard>

      {/* Optional SoteAI Synthetic Demo Recommendation */}
      {rec ? (
        <View style={styles.sectionGap}>
          <SectionHeader
            title="SoteAI dispatch recommendation"
            action={<StatusBadge label="Demo resources" tone="warning" />}
          />
          <AppCard>
            <MetadataRow label="Simulated unit" value={rec.ambulanceId} mono />
            <MetadataRow
              label="Demonstration estimate"
              value={typeof rec.etaMinutes === 'number' ? `Approx. ${rec.etaMinutes} min` : 'Unavailable'}
            />
            <MetadataRow label="Assessment" value={rec.reasons} last />

            <Notice
              tone="neutral"
              message="Synthetic SoteAI demonstration fleet only. Not live Indian ambulance availability or live traffic data. Human review required."
              style={styles.demoDisclaimer}
            />

            {demoApproved ? (
              <SuccessButton
                title="Approved in demo (not live)"
                icon="checkmark-circle-outline"
                compact
                disabled
                style={styles.demoBtn}
              />
            ) : (
              <SecondaryButton
                title="Approve recommendation in demo"
                icon="checkmark-outline"
                compact
                loading={approvingDemo}
                onPress={handleApproveDemoRecommendation}
                style={styles.demoBtn}
              />
            )}
          </AppCard>
        </View>
      ) : null}

      {/* Official Helplines */}
      <View style={styles.sectionGap}>
        <SectionHeader title="Official helplines" meta="Tap to confirm" />
        <View style={styles.listGap}>
          {EMERGENCY_SERVICES.map((service) => (
            <AppCard key={service.id}>
              <View style={styles.serviceTop}>
                <Ionicons
                  name={service.icon}
                  size={22}
                  color={service.primary ? colors.emergency : colors.authority}
                  style={styles.serviceIcon}
                />
                <View style={styles.serviceBody}>
                  <AppText variant="cardTitle">{service.label}</AppText>
                  <AppText variant="meta">{service.sublabel}</AppText>
                </View>
                <AppText
                  variant="sectionHeading"
                  color={service.primary ? colors.criticalText : colors.textPrimary}
                  tabular
                >
                  {service.number}
                </AppText>
              </View>

              <AppText variant="supporting" style={styles.serviceDesc}>
                {service.description}
              </AppText>

              <Divider style={styles.cardDivider} />

              {service.primary ? (
                <DestructiveButton
                  title={`Open emergency dialler (${service.number})`}
                  icon="call-outline"
                  compact
                  loading={busyId === service.id}
                  disabled={busyId !== null && busyId !== service.id}
                  onPress={() => confirmAndCall(service)}
                />
              ) : (
                <SecondaryButton
                  title={`Open dialler (${service.number})`}
                  icon="call-outline"
                  compact
                  loading={busyId === service.id}
                  disabled={busyId !== null && busyId !== service.id}
                  onPress={() => confirmAndCall(service)}
                />
              )}
            </AppCard>
          ))}
        </View>
      </View>

      {/* Manual SMS Composer */}
      <View style={styles.sectionGap}>
        <SectionHeader title="SMS draft" />
        <AppCard>
          <AppText variant="supporting">
            Automated SMS delivery is not configured in this prototype. Open a prefilled draft in your phone&apos;s messaging app to review and send manually to a family member or officer.
          </AppText>

          <SecondaryButton
            title="Open SMS composer"
            icon="chatbubble-outline"
            compact
            style={styles.smsBtn}
            onPress={handleOpenSMSComposer}
          />

          {smsStatus ? (
            <Notice tone="success" message={smsStatus} style={styles.smsNotice} />
          ) : null}
        </AppCard>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  sectionGap: {
    marginBottom: spacing[24],
  },
  locRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[12],
  },
  locIcon: {
    marginTop: 2,
  },
  locBody: {
    flex: 1,
  },
  locAddress: {
    marginTop: 2,
  },
  locCoords: {
    marginTop: 4,
  },
  demoDisclaimer: {
    marginTop: spacing[12],
  },
  demoBtn: {
    marginTop: spacing[12],
  },
  listGap: {
    gap: spacing[12],
  },
  serviceTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[12],
  },
  serviceIcon: {
    width: 24,
    textAlign: 'center',
  },
  serviceBody: {
    flex: 1,
  },
  serviceDesc: {
    marginTop: spacing[8],
  },
  cardDivider: {
    marginVertical: spacing[12],
  },
  smsBtn: {
    marginTop: spacing[12],
  },
  smsNotice: {
    marginTop: spacing[12],
  },
});
