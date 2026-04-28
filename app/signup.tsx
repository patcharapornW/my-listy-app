import { 
  Alert, 
  KeyboardAvoidingView, 
  StyleSheet, 
  Text, 
  View, 
  TextInput, 
  TouchableOpacity, 
  Platform,
  TouchableWithoutFeedback,
  Image,
  ScrollView
} from 'react-native';
import React, { useState } from 'react';
import { router } from 'expo-router';
import { supabase } from '../service/supabase';
import { Feather } from '@expo/vector-icons';

const listy = require('@/assets/images/listy.png');

export default function Signup() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSignup = async () => {
    if (!email || !password || !confirmPassword) {
      Alert.alert("แจ้งเตือน", "กรุณากรอกข้อมูลให้ครบถ้วน");
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert("แจ้งเตือน", "รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน");
      return;
    }
    
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });

    if (error) {
      Alert.alert("ข้อผิดพลาด", error.message);
      setLoading(false);
      return;
    }

    if (data.user) {
      // create profile
      await supabase.from("user_profiles").insert({
        id: data.user.id,
        email: email,
      });
    }
    setLoading(false);
    
    // สำเร็จแล้วไปหน้าหลัก 
    router.replace("/(tabs)");
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        <View style={styles.cardContainer}>
            
            {/* Top Logo */}
            <Image source={listy} style={styles.logo} />
            
            <Text style={styles.title}>สมัครสมาชิก</Text>
            <Text style={styles.subtitle}>สร้างบัญชีของคุณ</Text>
 
            {/* Form */}
            <View style={styles.formContainer}>
              <Text style={styles.label}>อีเมล</Text>
              <TextInput
                style={styles.input}
                placeholder="family@example.com"
                placeholderTextColor="#A0A0A0"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />

              <View style={styles.passwordHeader}>
                <Text style={styles.label}>รหัสผ่าน</Text>
              </View>
              <View style={styles.passwordInputContainer}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="••••••••"
                  placeholderTextColor="#A0A0A0"
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                />
                <TouchableOpacity style={styles.eyeBtn} onPress={() => setShowPassword(!showPassword)}>
                  <Feather name={showPassword ? "eye" : "eye-off"} size={20} color="#999" />
                </TouchableOpacity>
              </View>

              <View style={styles.passwordHeader}>
                <Text style={styles.label}>ยืนยันรหัสผ่าน</Text>
              </View>
              <View style={styles.passwordInputContainer}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="••••••••"
                  placeholderTextColor="#A0A0A0"
                  secureTextEntry={!showPassword}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                />
                <TouchableOpacity style={styles.eyeBtn} onPress={() => setShowPassword(!showPassword)}>
                  <Feather name={showPassword ? "eye" : "eye-off"} size={20} color="#999" />
                </TouchableOpacity>
              </View>

              <TouchableOpacity style={styles.primaryBtn} onPress={handleSignup}>
                <Text style={styles.primaryBtnText}>สมัครสมาชิก</Text>
              </TouchableOpacity>

              <View style={styles.dividerContainer}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>หรือ</Text>
                <View style={styles.dividerLine} />
              </View>

              <TouchableOpacity style={styles.secondaryBtn} onPress={() => router.replace("/login")}>
                <Text style={styles.secondaryBtnText}>เข้าสู่ระบบ</Text>
              </TouchableOpacity>

            </View>
          </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F6F9', 
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  cardContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingTop: 40,
    paddingBottom: 30,
    paddingHorizontal: 30,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 4,
  },
  logo: {
    width: 60, // ปรับให้เล็กลงเล็กน้อยเพราะฟอร์มยาวขึ้น
    height: 60,
    marginBottom: 5,
    resizeMode: 'contain',
  },
  title: {
    fontSize: 32,
    fontFamily: 'Kanit_700Bold',
    color: '#ff80b7',
    letterSpacing: -0.5,
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 12,
    fontFamily: 'Kanit_400Regular',
    color: '#fdaaceff',
    letterSpacing: 1.2,
    marginBottom: 20,
    textTransform: 'uppercase',
  },
  formContainer: {
    width: '100%',
  },
  label: {
    fontSize: 10,
    fontFamily: 'Kanit_700Bold',
    color: '#555',
    letterSpacing: 0.8,
    marginBottom: 5,
  },
  passwordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
    marginTop: 10,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F0F0F0',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    fontSize: 14,
    fontFamily: 'Kanit_400Regular',
    color: '#333',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  passwordInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F0F0F0',
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    fontSize: 14,
    fontFamily: 'Kanit_400Regular',
    color: '#333',
  },
  eyeBtn: {
    paddingHorizontal: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryBtn: {
    backgroundColor: '#ff80b7',
    borderRadius: 30,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 25,
    shadowColor: '#ff80b7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  primaryBtnText: {
    color: 'white',
    fontSize: 16,
    fontFamily: 'Kanit_700Bold',
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 20,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#F0F0F0', 
  },
  dividerText: {
    marginHorizontal: 15,
    color: '#B0B0B0',
    fontSize: 10,
    fontFamily: 'Kanit_700Bold',
    letterSpacing: 0.5,
  },
  secondaryBtn: {
    backgroundColor: '#F2F2F2',
    borderRadius: 30,
    paddingVertical: 10,
    marginBottom: 20,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: '#333333',
    fontSize: 14,
    fontFamily: 'Kanit_700Bold',
  }
});