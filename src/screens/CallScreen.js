import React from 'react';
import { View, StyleSheet, Linking, Alert } from 'react-native';
import { colors, spacing } from '../theme';
import { EMERGENCY_CONTACTS } from '../constants';
import { openEmergencySMSComposer } from '../services/smsService';
import {
  AppScreen,
  AppHeader,
  AppCard,
  AppText,
  StatusBadge,
  SectionHeader,
  MetadataRow,
  PrimaryButton,
  SecondaryButton,
  TextButton,
} from '../components/ui';

/**
 * CallScreen — Honest Emergency Call Coordination Summary.
 *
 * Displays only verifiable dialer-handoff state and the exact incident metadata
 * the caller needs to read aloud to an emergency operator.
 */

export default function CallScreen({ navigation, route }) {
  const { service, fir, callInitiatedAt } = route.params || {};
  const serviceLabel = service?.label || 'Emergency services';
  const serviceNumber = service?.number || EMERGENCY_CONTACTS.national;

  const handleCallAgain = async () => {
    try {
      await Linking.openURL(`tel:${serviceNumber}`);
    } catch {
      Alert.alert('Dialler unavailable', `Please dial ${serviceNumber} manually.`);
    }
  };

  const handleComposeSMS = async () => {
    const res = await openEmergencySMSComposer({ phoneNumber: '', fir });
    if (!res.opened) {
      Alert.alert('SMS composer unavailable', res.error || 'No messaging app available.');
    }
  };

  const hasCoords =
    typeof fir?.location?.latitude === 'number' && typeof fir?.location?.longitude === 'number';

  return (
    <AppScreen
      scroll
      header={
        <AppHeader
          title="Call coordination"
          subtitle="Phone dialler handoff"
          onBack={() => navigation.goBack()}
        />
      }
    >
      {/* Status Summary Card */}
      <AppCard style={styles.sectionGap}>
        <StatusBadge label="Opened in dialler" tone="authority" icon="call-outline" />
        <AppText variant="screenTitle" style={styles.serviceName}>
          {serviceLabel}
        </AppText>
        <AppText variant="brand" color={colors.textPrimary} tabular style={styles.dialNumber}>
          {serviceNumber}
        </AppText>
        <AppText variant="supporting">
          SAHAAS handed off to your phone&apos;s dialler. Confirm connection directly with the emergency operator. Live vehicle dispatch status is not available in this application.
        </AppText>
      </AppCard>

      {/* Operator Read-Out Reference Sheet */}
      <View style={styles.sectionGap}>
        <SectionHeader title="Details for the operator" />
        <AppCard>
          <MetadataRow
            label="Report reference"
            value={fir?.referenceNumber || 'Not available'}
            mono
          />
          <MetadataRow
            label="Incident type"
            value={`${fir?.incidentType || 'Road incident'} · ${fir?.severity || 'Medium'} priority`}
          />
          <MetadataRow
            label="Location"
            value={fir?.location?.address || 'Location unavailable'}
          />
          {hasCoords ? (
            <MetadataRow
              label="GPS coordinates"
              value={`${fir.location.latitude.toFixed(6)}, ${fir.location.longitude.toFixed(6)}`}
              mono
            />
          ) : null}
          <MetadataRow label="Injuries reported" value={fir?.injured ? 'Yes' : 'No'} />
          <MetadataRow label="People involved" value={`${fir?.peopleCount || 1} person(s)`} />
          {fir?.vehicleNumber && fir.vehicleNumber !== 'Not provided' ? (
            <MetadataRow label="Vehicle number" value={fir.vehicleNumber} mono />
          ) : null}
          <MetadataRow
            label="Dialler opened at"
            value={
              callInitiatedAt
                ? new Date(callInitiatedAt).toLocaleTimeString('en-IN')
                : new Date().toLocaleTimeString('en-IN')
            }
            last
          />
        </AppCard>
      </View>

      {/* Coordination Actions */}
      <View style={styles.actionsGap}>
        <PrimaryButton
          title={`Open dialler again (${serviceNumber})`}
          icon="call-outline"
          onPress={handleCallAgain}
        />
        <SecondaryButton
          title="Open SMS composer"
          icon="chatbubble-outline"
          onPress={handleComposeSMS}
        />
        <TextButton
          title="Return to home"
          icon="home-outline"
          onPress={() => navigation.navigate('Home')}
        />
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  sectionGap: {
    marginBottom: spacing[24],
  },
  serviceName: {
    marginTop: spacing[12],
  },
  dialNumber: {
    fontSize: 32,
    lineHeight: 40,
    marginTop: spacing[4],
    marginBottom: spacing[12],
  },
  actionsGap: {
    gap: spacing[12],
  },
});
