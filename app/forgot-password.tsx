import { 
  StyleSheet, 
  Text, 
  View, 
  TextInput, 
  TouchableOpacity, 
  Alert, 
  Platform, 
  KeyboardAvoidingView,
  ScrollView
} from 'react-native';
import React, { useState } from 'react';
import { supabase } from '../service/supabase';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';

export default function ForgotPassword() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // ขั้นตอนที่ 1: ขอรหัส OTP
  const handleRequestOtp = async () => {
    if (!email) {
      Alert.alert("ข้อผิดพลาด", "กรุณากรอกอีเมล");
      return;
    }
    setLoading(true);
    // Supabase จะเปลี่ยนไปส่ง OTP แทนตราบใดที่รูปแบบเทมเพลตในระบบเป็น {{ .Token }}
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    setLoading(false);
    
    if (error) {
      Alert.alert("ข้อผิดพลาด", "ไม่สามารถดำเนินการได้ หรืออีเมลไม่ถูกต้อง");
    } else {
      setStep(2);
    }
  };

  // ขั้นตอนที่ 2: ยืนยัน OTP
  const handleVerifyOtp = async () => {
    if (!otp) {
      Alert.alert("ข้อผิดพลาด", "กรุณากรอกรหัส");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.verifyOtp({ 
      email, 
      token: otp, 
      type: 'recovery' 
    });
    setLoading(false);

    if (error) {
      Alert.alert("ข้อผิดพลาด", "รหัส OTP ไม่ถูกต้องหรือหมดอายุ");
    } else {
      setStep(3);
    }
  };

  // ขั้นตอนที่ 3: ตั้งรหัสผ่านใหม่
  const handleUpdatePassword = async () => {
    if (!newPassword || newPassword !== confirmPassword) {
      Alert.alert("ข้อผิดพลาด", "รหัสผ่านไม่ตรงกัน หรือยังไม่ได้กรอก");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setLoading(false);

    if (error) {
      Alert.alert("ข้อผิดพลาด", "ไม่สามารถอัปเดตรหัสผ่านได้");
    } else {
      Alert.alert("สำเร็จ", "เปลี่ยนรหัสผ่านเรียบร้อยแล้ว กรุณาเข้าสู่ระบบใหม่ด้วยรหัสผ่านใหม่");
      // สั่งออกจากระบบกรณีมีเซสชั่นค้าง เพื่อให้ล็อกอินใหม่แบบเคลียร์ๆ
      await supabase.auth.signOut();
      router.replace('/login');
    }
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => step > 1 ? setStep((prev) => (prev - 1) as 1 | 2) : router.back()}>
            <Feather name="arrow-left" size={24} color="#1a1a1a" />
          </TouchableOpacity>
          <Text style={styles.eyebrow}>
            {step === 1 ? 'กู้คืนบัญชี' : step === 2 ? 'ตรวจสอบยืนยัน' : 'ตั้งค่ารหัสผ่านใหม่'}
          </Text>
          <Text style={styles.title}>
            {step === 1 ? 'ลืมรหัสผ่าน?' : step === 2 ? 'กรอกรหัส OTP' : 'รหัสผ่านใหม่ของคุณ'}
          </Text>
          <Text style={styles.subtitle}>
            {step === 1 
              ? 'ไม่ต้องกังวล! เพียงกรอกอีเมลที่คุณใช้สมัคร เราจะส่งรหัสกู้คืนไปให้'
              : step === 2
              ? `รหัสผ่านแบบใช้ครั้งเดียวถูกส่งไปที่ ${email} แล้ว กรุณาเช็คอินบ็อกซ์ของคุณ`
              : 'กรุณาตั้งรหัสผ่านใหม่ที่ปลอดภัยและจำง่าย'}
          </Text>
        </View>

        <View style={styles.form}>
          
          {/* Form Step 1: Email Request */}
          {step === 1 && (
            <>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>โปรดระบุอีเมลผู้ใช้</Text>
                <View style={styles.inputContainer}>
                  <Feather name="mail" size={20} color="#e6007e" style={styles.inputIcon} />
                  <TextInput 
                    style={styles.input}
                    placeholder="example@mail.com"
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />
                </View>
              </View>

              <TouchableOpacity 
                style={styles.actionBtn} 
                onPress={handleRequestOtp}
                disabled={loading}
              >
                <Text style={styles.actionBtnText}>{loading ? "กำลังส่งข้อมูล..." : "ส่งรหัสกู้คืนไปที่อีเมล"}</Text>
              </TouchableOpacity>
            </>
          )}

          {/* Form Step 2: OTP Entry */}
          {step === 2 && (
            <>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>รหัสยืนยัน OTP</Text>
                <View style={styles.inputContainer}>
                  <Feather name="key" size={20} color="#e6007e" style={styles.inputIcon} />
                  <TextInput 
                    style={[styles.input, {fontSize: 18, letterSpacing: 8, textAlign: 'center'}]}
                    placeholder="123456"
                    value={otp}
                    onChangeText={setOtp}
                    autoCapitalize="none"
                    maxLength={10}
                  />
                </View>
              </View>

              <TouchableOpacity 
                style={styles.actionBtn} 
                onPress={handleVerifyOtp}
                disabled={loading || otp.length < 5}
              >
                <Text style={styles.actionBtnText}>{loading ? "กำลังยืนยัน..." : "ตรวจสอบรหัส OTP"}</Text>
              </TouchableOpacity>
            </>
          )}

          {/* Form Step 3: New Password Input */}
          {step === 3 && (
            <>
              <View style={styles.inputGroup}>
                <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'}}>
                  <Text style={styles.label}>รหัสผ่านใหม่</Text>
                </View>
                <View style={styles.passwordInputContainer}>
                  <Feather name="lock" size={20} color="#e6007e" style={styles.inputIcon} />
                  <TextInput 
                    style={styles.passwordInput}
                    placeholder="••••••••"
                    secureTextEntry={!showPassword}
                    value={newPassword}
                    onChangeText={setNewPassword}
                  />
                  <TouchableOpacity style={styles.eyeBtn} onPress={() => setShowPassword(!showPassword)}>
                    <Feather name={showPassword ? "eye" : "eye-off"} size={20} color="#999" />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>ยืนยันรหัสผ่านใหม่</Text>
                <View style={styles.passwordInputContainer}>
                  <Feather name="check-circle" size={20} color="#e6007e" style={styles.inputIcon} />
                  <TextInput 
                    style={styles.passwordInput}
                    placeholder="••••••••"
                    secureTextEntry={!showPassword}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                  />
                </View>
              </View>

              <TouchableOpacity 
                style={styles.actionBtn} 
                onPress={handleUpdatePassword}
                disabled={loading}
              >
                <Text style={styles.actionBtnText}>{loading ? "กำลังอัปเดต..." : "อัปเดตรหัสผ่านเข้าสู่ระบบ"}</Text>
              </TouchableOpacity>
            </>
          )}

        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF9F6',
  },
  scrollContainer: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 40,
  },
  backBtn: {
    marginBottom: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  eyebrow: {
    fontSize: 10,
    fontFamily: 'Kanit_700Bold',
    color: '#e6007e',
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  title: {
    fontSize: 32,
    fontFamily: 'Kanit_700Bold',
    lineHeight: 38,
    color: '#1a1a1a',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: 'Kanit_400Regular',
    color: '#666',
    lineHeight: 22,
  },
  form: {
    flex: 1,
  },
  inputGroup: {
    marginBottom: 24,
  },
  label: {
    fontSize: 12,
    fontFamily: 'Kanit_700Bold',
    color: '#1a1a1a',
    marginBottom: 8,
    marginLeft: 4,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 56,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  passwordInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingLeft: 16,
    height: 56,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  passwordInput: {
    flex: 1,
    height: '100%',
    fontSize: 16,
    fontFamily: 'Kanit_400Regular',
    color: '#333',
  },
  eyeBtn: {
    paddingHorizontal: 15,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    fontFamily: 'Kanit_400Regular',
    fontSize: 16,
    color: '#1a1a1a',
  },
  actionBtn: {
    backgroundColor: '#1a1a1a',
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  actionBtnText: {
    color: '#fff',
    fontFamily: 'Kanit_700Bold',
    fontSize: 16,
  }
});
