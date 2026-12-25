import React, { useState, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import { DEMO_POLICE_ACCOUNT } from '../constants';
import { useSession } from '../context/SessionContext';
import { colors } from '../theme';
import {
  AppScreen,
  AppHeader,
  AppCard,
  AppText,
  FormField,
  PrimaryButton,
  TextButton,
  StatusBadge,
  Notice,
} from '../components/ui';

/**
 * PoliceLoginScreen — Quiet Institutional Demonstration Login.
 * Preserves local demo authentication (admin / 1234), validation, and password toggle.
 */
export default function PoliceLoginScreen({ navigation }) {
  const { loginAsPolice } = useSession();

  const [badgeNumber, setBadgeNumber] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const passwordInputRef = useRef(null);

  const handleLogin = async () => {
    if (loading) return;
    setError('');

    if (!badgeNumber.trim()) {
      setError('Enter your badge number.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }

    setLoading(true);
    try {
      const res = await loginAsPolice(badgeNumber, password);
      if (!res.success) {
        setError(res.error || 'Unable to sign in. Check your credentials.');
        return;
      }
      navigation.reset({
        index: 0,
        routes: [{ name: 'Home' }],
      });
    } catch {
      setError('Unexpected authentication error. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleFillDemo = () => {
    setBadgeNumber(DEMO_POLICE_ACCOUNT.badgeNumber);
    setPassword(DEMO_POLICE_ACCOUNT.password);
    setError('');
  };

  return (
    <AppScreen
      scroll
      keyboard
      paddingHorizontal={24}
      header={
        <AppHeader
          title="Police authority"
          onBack={() => navigation.goBack()}
          backLabel="Back to role selection"
          right={<StatusBadge label="Demo mode" tone="authority" />}
        />
      }
    >
      <View style={styles.intro}>
        <AppText variant="screenTitle">Sign in</AppText>
        <AppText variant="body" color={colors.textSecondary} style={styles.introSub}>
          Sign in to continue. Your badge identifier will be recorded on incident reports created in this session.
        </AppText>
      </View>

      <AppCard padding={20} style={styles.formCard}>
        <FormField
          label="Badge number"
          value={badgeNumber}
          onChangeText={(txt) => {
            setBadgeNumber(txt);
            if (error) setError('');
          }}
          placeholder="Enter badge number"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
          onSubmitEditing={() => passwordInputRef.current?.focus()}
          editable={!loading}
        />

        <FormField
          label="Password"
          inputRef={passwordInputRef}
          value={password}
          onChangeText={(txt) => {
            setPassword(txt);
            if (error) setError('');
          }}
          placeholder="Enter password"
          secureTextEntry
          showPasswordToggle
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={handleLogin}
          editable={!loading}
          style={styles.passwordField}
        />

        {error ? (
          <Notice tone="error" message={error} style={styles.errorNotice} />
        ) : null}

        <PrimaryButton
          title="Sign in"
          onPress={handleLogin}
          loading={loading}
          style={styles.submitBtn}
        />
      </AppCard>

      {/* Restrained Demonstration Disclosure & Helper */}
      <Notice
        tone="info"
        title="Demonstration authentication"
        message={`Local prototype access only. Not connected to an official police directory. Passwords are not stored on this device. Demo credentials: ${DEMO_POLICE_ACCOUNT.badgeNumber} / ${DEMO_POLICE_ACCOUNT.password}.`}
        style={styles.demoNotice}
      >
        <View style={styles.demoActionRow}>
          <TextButton
            title="Fill demo credentials"
            onPress={handleFillDemo}
            disabled={loading}
            style={styles.fillBtn}
          />
        </View>
      </Notice>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  intro: {
    marginBottom: 24,
  },
  introSub: {
    marginTop: 6,
  },
  formCard: {
    marginBottom: 20,
  },
  passwordField: {
    marginTop: 16,
  },
  errorNotice: {
    marginTop: 16,
  },
  submitBtn: {
    marginTop: 20,
  },
  demoNotice: {
    marginTop: 4,
  },
  demoActionRow: {
    alignItems: 'flex-start',
    marginTop: 6,
    marginLeft: -8,
  },
  fillBtn: {
    minHeight: 36,
  },
});
