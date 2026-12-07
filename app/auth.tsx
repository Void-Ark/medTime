import {
  ActivityIndicator,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import React, { useEffect, useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import FontAwesome6 from "@expo/vector-icons/FontAwesome6";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import * as LocalAuthentication from "expo-local-authentication";
import Foundation from "@expo/vector-icons/Foundation";
import { useRouter } from "expo-router";
import { hasPinSet, verifyPin } from "../storage/auth";
import { useTheme } from "../providers/themeProvider";

const Auth = () => {
  const router = useRouter();
  const { colors } = useTheme();
  const [hasBiometrics, setHasBiometrics] = useState(false);
  const [pinAvailable, setPinAvailable] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);

  useEffect(() => {
    checkAuthentication();
  }, []);

  const checkAuthentication = async () => {
    try {
      const compatible = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      const biometricsAvailable = compatible && enrolled;
      setHasBiometrics(biometricsAvailable);

      const pinSet = await hasPinSet();
      setPinAvailable(pinSet);

      // No lock configured — continue to home
      if (!biometricsAvailable && !pinSet) {
        router.replace("/home");
        return;
      }

      // Prefer PIN entry UI when biometrics missing
      if (!biometricsAvailable && pinSet) {
        setShowPin(true);
      }
    } catch (err) {
      console.error("Error checking authentication:", err);
      router.replace("/home");
    } finally {
      setChecking(false);
    }
  };

  const enterHome = () => router.replace("/home");

  const handleBiometricAuth = async () => {
    try {
      setIsAuthenticating(true);
      setError(null);

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Authenticate to access MedTime",
        fallbackLabel: "Use device passcode",
        disableDeviceFallback: false,
      });

      if (result.success) {
        enterHome();
      } else {
        setError("Authentication failed. Try again or use PIN.");
        if (pinAvailable) setShowPin(true);
      }
    } catch (err) {
      setError("Authentication error. Please try again.");
      console.error(err);
      if (pinAvailable) setShowPin(true);
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handlePinSubmit = async () => {
    setIsAuthenticating(true);
    setError(null);
    const ok = await verifyPin(pin);
    setIsAuthenticating(false);
    if (ok) {
      enterHome();
    } else {
      setError("Incorrect PIN.");
      setPin("");
    }
  };

  if (checking) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.splashGradient[0] }]}
      >
        <LinearGradient
          colors={colors.splashGradient}
          style={[styles.gradient, { justifyContent: "center" }]}
        >
          <ActivityIndicator size="large" color="white" />
        </LinearGradient>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.splashGradient[0] }]}
      edges={["top"]}
    >
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={colors.splashGradient}
        style={styles.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
      >
        <View style={styles.iconWrapper}>
          <FontAwesome6
            name="house-medical-circle-check"
            size={100}
            color="#ffffff"
          />
        </View>
        <Text style={styles.heading}>MedTime</Text>

        <View style={styles.box}>
          <Text style={styles.welcome}>Welcome Back!</Text>
          <Text style={styles.text}>
            {showPin
              ? "Enter your PIN to unlock"
              : "Use Face ID / Touch ID to access your medication schedule"}
          </Text>

          {showPin ? (
            <>
              <TextInput
                style={styles.pinInput}
                value={pin}
                onChangeText={(t) =>
                  setPin(t.replace(/[^0-9]/g, "").slice(0, 8))
                }
                placeholder="PIN"
                placeholderTextColor="rgba(255,255,255,0.6)"
                keyboardType="number-pad"
                secureTextEntry
                maxLength={8}
              />
              <Pressable
                onPress={handlePinSubmit}
                style={({ pressed }) => [
                  styles.pressable,
                  pressed && styles.pressablePressed,
                ]}
                disabled={isAuthenticating || pin.length < 4}
              >
                {isAuthenticating ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <>
                    <MaterialIcons name="password" size={24} color="white" />
                    <Text style={styles.buttonText}>Unlock with PIN</Text>
                  </>
                )}
              </Pressable>
              {hasBiometrics && (
                <Pressable
                  onPress={() => {
                    setShowPin(false);
                    setError(null);
                  }}
                  style={{ marginTop: 12 }}
                >
                  <Text style={styles.link}>Use biometrics instead</Text>
                </Pressable>
              )}
            </>
          ) : (
            <>
              <Pressable
                onPress={handleBiometricAuth}
                style={({ pressed }) => [
                  styles.pressable,
                  pressed && styles.pressablePressed,
                ]}
                disabled={isAuthenticating}
              >
                {isAuthenticating ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <>
                    <Ionicons
                      name="finger-print-sharp"
                      size={24}
                      color="white"
                    />
                    <Text style={styles.buttonText}>Authenticate</Text>
                  </>
                )}
              </Pressable>
              {pinAvailable && (
                <Pressable
                  onPress={() => {
                    setShowPin(true);
                    setError(null);
                  }}
                  style={{ marginTop: 12 }}
                >
                  <Text style={styles.link}>Use PIN instead</Text>
                </Pressable>
              )}
            </>
          )}

          {error && (
            <View style={styles.errorContainer}>
              <Foundation name="alert" size={24} color="red" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}
        </View>
      </LinearGradient>
    </SafeAreaView>
  );
};

export default Auth;

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#86f386",
    flex: 1,
  },
  gradient: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 25,
  },
  iconWrapper: {
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 20,
  },
  heading: {
    color: "white",
    fontSize: 45,
  },
  box: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 20,
    padding: 20,
    width: "100%",
    marginTop: 40,
    alignItems: "center",
  },
  welcome: {
    fontSize: 28,
    color: "white",
    marginBottom: 10,
  },
  text: {
    color: "white",
    fontSize: 16,
    textAlign: "center",
    marginBottom: 20,
    opacity: 0.8,
  },
  pinInput: {
    width: "100%",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.5)",
    borderRadius: 10,
    padding: 14,
    color: "white",
    fontSize: 20,
    letterSpacing: 8,
    textAlign: "center",
    marginBottom: 12,
  },
  pressable: {
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    padding: 15,
    borderRadius: 10,
    width: "100%",
  },
  buttonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
  pressablePressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
  link: {
    color: "white",
    textDecorationLine: "underline",
    opacity: 0.9,
  },
  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 107, 107, 0.1)",
    padding: 10,
    borderRadius: 10,
    marginTop: 20,
    gap: 8,
  },
  errorText: {
    color: "#FF6B6B",
    fontSize: 14,
  },
});
