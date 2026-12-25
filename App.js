import 'react-native-gesture-handler';
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator, CardStyleInterpolators } from '@react-navigation/stack';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { SessionProvider } from './src/context/SessionContext';
import { colors } from './src/theme';

import RoleSelectionScreen from './src/screens/RoleSelectionScreen';
import PoliceLoginScreen from './src/screens/PoliceLoginScreen';
import HomeScreen from './src/screens/HomeScreen';
import CaptureScreen from './src/screens/CaptureScreen';
import QuestionnaireScreen from './src/screens/QuestionnaireScreen';
import AnalysisScreen from './src/screens/AnalysisScreen';
import FIRScreen from './src/screens/FIRScreen';
import DispatchScreen from './src/screens/DispatchScreen';
import CallScreen from './src/screens/CallScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import EvidenceIntegrityScreen from './src/screens/EvidenceIntegrityScreen';
import InsuranceClaimScreen from './src/screens/InsuranceClaimScreen';
import TimelineScreen from './src/screens/TimelineScreen';

const Stack = createStackNavigator();

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || String(error || 'Unexpected application error.'),
    };
  }

  componentDidCatch(error, info) {
    if (__DEV__) {
      console.error('[SAHAAS ErrorBoundary]', error, info?.componentStack);
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorContainer}>
          <View style={styles.errorCard}>
            <Text style={styles.errorTitle}>Screen recovery</Text>
            <Text style={styles.errorBody}>
              SAHAAS encountered a display error. Tap below to restart the interface.
            </Text>
            {this.state.errorMessage ? (
              <Text style={styles.errorCode} selectable>
                {this.state.errorMessage}
              </Text>
            ) : null}
            <TouchableOpacity style={styles.errorBtn} onPress={this.handleReset} activeOpacity={0.8}>
              <Text style={styles.errorBtnText}>Restart interface</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <AppErrorBoundary>
          <SessionProvider>
            <NavigationContainer>
              <StatusBar style="dark" />
              <Stack.Navigator
                initialRouteName="RoleSelection"
                screenOptions={{
                  headerShown: false,
                  cardStyle: { backgroundColor: colors.canvas },
                  gestureEnabled: Platform.OS === 'ios',
                  cardStyleInterpolator: CardStyleInterpolators.forHorizontalIOS,
                }}
              >
                <Stack.Screen
                  name="RoleSelection"
                  component={RoleSelectionScreen}
                  options={{ gestureEnabled: false }}
                />
                <Stack.Screen name="PoliceLogin" component={PoliceLoginScreen} />
                <Stack.Screen name="Home" component={HomeScreen} />
                <Stack.Screen name="Capture" component={CaptureScreen} />
                <Stack.Screen name="Questionnaire" component={QuestionnaireScreen} />
                <Stack.Screen
                  name="Analysis"
                  component={AnalysisScreen}
                  options={{ gestureEnabled: false }}
                />
                <Stack.Screen name="FIR" component={FIRScreen} />
                <Stack.Screen name="Dispatch" component={DispatchScreen} />
                <Stack.Screen name="Call" component={CallScreen} />
                <Stack.Screen name="Dashboard" component={DashboardScreen} />
                <Stack.Screen name="EvidenceIntegrity" component={EvidenceIntegrityScreen} />
                <Stack.Screen name="InsuranceClaim" component={InsuranceClaimScreen} />
                <Stack.Screen name="Timeline" component={TimelineScreen} />
              </Stack.Navigator>
            </NavigationContainer>
          </SessionProvider>
        </AppErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  errorContainer: {
    flex: 1,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  errorCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 20,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  errorBody: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    marginBottom: 12,
  },
  errorCode: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.criticalText,
    backgroundColor: colors.emergencySoft,
    borderWidth: 1,
    borderColor: colors.emergencyBorder,
    borderRadius: 8,
    padding: 10,
    marginBottom: 16,
  },
  errorBtn: {
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: colors.authority,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textInverse,
  },
});
