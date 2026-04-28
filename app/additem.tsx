import { 
  StyleSheet, 
  Text, 
  View, 
  TextInput, 
  TouchableOpacity, 
  KeyboardAvoidingView, 
  Platform,
  Alert,
  ScrollView
} from 'react-native';
import React, { useState, useEffect } from 'react';
import { supabase } from '../service/supabase';
import { useAuth } from '../context/AuthContext';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { Session } from '../types';

export default function AddItem() {
  const { profile } = useAuth();
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [category, setCategory] = useState("ของสด");
  const [note, setNote] = useState("");
  const [price, setPrice] = useState("");
  const [plannedDate, setPlannedDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeSession, setActiveSession] = useState<Session | null>(null);

  const CATEGORIES = ["ของสด", "ผัก/ผลไม้", "ของใช้ประจำวัน", "อุปกรณ์ทำความสะอาด", "อื่นๆ"];

  useEffect(() => {
    fetchActiveSession();
  }, [profile?.family_id]);

  const fetchActiveSession = async () => {
    if (!profile?.family_id) return;
    const { data } = await supabase
      .from('shopping_sessions')
      .select('id, name, started_at, is_active')
      .eq('family_id', profile.family_id)
      .eq('is_active', true)
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    setActiveSession(data || null);
  };

  const handleAdd = async () => {
    if (!name.trim()) {
      Alert.alert("ข้อผิดพลาด", "กรุณากรอกชื่อรายการ");
      return;
    }
    if (!quantity.trim()) {
      Alert.alert("ข้อผิดพลาด", "กรุณาระบุจำนวน");
      return;
    }
    const qtyNum = parseFloat(quantity);
    if (isNaN(qtyNum) || qtyNum <= 0) {
      Alert.alert("จำนวนไม่ถูกต้อง", "กรุณากรอกตัวเลขที่มากกว่า 0 เท่านั้น");
      return;
    }
    if (!profile?.family_id) {
      Alert.alert("ข้อผิดพลาด", "คุณไม่ได้อยู่ในครอบครัว");
      return;
    }

    setLoading(true);
    const priceNum = price ? parseFloat(price) : null;

    const { error } = await supabase.from('shopping_items').insert({
      family_id: profile.family_id,
      name,
      quantity,
      category,
      note,
      price: priceNum,
      added_by: profile.id,
      session_id: activeSession?.id || null,
      planned_date: plannedDate || null,
    });

    setLoading(false);

    if (error) {
      Alert.alert("ข้อผิดพลาด", "ไม่สามารถเพิ่มรายการได้");
    } else {
      // reset form แต่ยังอยู่หน้าเดิมให้เพิ่มต่อได้ หรือกด back เพื่อกลับ
      setName("");
      setQuantity("1 Unit");
      setNote("");
      setPrice("");
      setPlannedDate("");
      // ไปหน้า list ทันที (กดลูกศรย้อนกลับเพื่อกลับมาเพิ่มใหม่ได้)
      router.replace('/(tabs)/');
    }
  };

  const sessionLabel = activeSession
    ? `รอบ: ${activeSession.name}`
    : 'ไม่มีรอบการซื้อที่ active';

  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={styles.header}>
        <Text style={styles.eyebrow}>เพิ่มข้อมูล</Text>
        <Text style={styles.title}>เพิ่มรายการ</Text>
        <TouchableOpacity style={styles.closeBtn} onPress={() => router.back()}>
          <Ionicons name="close" size={24} color="#1a1a1a" />
        </TouchableOpacity>
      </View>

      {/* Session Tag */}
      <View style={styles.sessionTag}>
        <View style={[styles.sessionDot, !activeSession && styles.sessionDotOff]} />
        <Text style={styles.sessionTagText}>{sessionLabel}</Text>
      </View>

      <ScrollView style={styles.form} showsVerticalScrollIndicator={false}>
        <Text style={styles.label}>ชื่อรายการ</Text>
        <TextInput 
          style={styles.input}
          placeholder="สิ่งที่เราต้องการคืออะไร?"
          value={name}
          onChangeText={setName}
          autoFocus
        />

        <Text style={styles.label}>จำนวน *</Text>
        <TextInput 
          style={styles.input}
          placeholder="ระบุตัวเลข เช่น 1, 2, 0.5"
          value={quantity}
          onChangeText={(text) => setQuantity(text.replace(/[^0-9.]/g, ''))}
          keyboardType="numeric"
        />

        <Text style={styles.label}>หมวดหมู่</Text>
        <View style={styles.categoryWrapper}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScroll}>
            {CATEGORIES.map(cat => (
              <TouchableOpacity
                key={cat}
                style={[styles.categoryChip, category === cat && styles.categoryChipActive]}
                onPress={() => setCategory(cat)}
              >
                <Text style={[styles.categoryChipText, category === cat && styles.categoryChipTextActive]}>{cat}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <Text style={styles.label}>วันที่ต้องการซื้อ (ระบุหรือไม่ก็ได้)</Text>
        <TextInput 
          style={styles.input}
          placeholder="เช่น 30 เม.ย. หรือ ก่อนวันหยุด..."
          value={plannedDate}
          onChangeText={setPlannedDate}
        />

        <Text style={styles.label}>ราคา (฿) - ระบุหรือไม่ก็ได้</Text>
        <TextInput 
          style={styles.input}
          placeholder="0.00"
          value={price}
          onChangeText={setPrice}
          keyboardType="numeric"
        />

        <Text style={styles.label}>บันทึก (ระบุหรือไม่ก็ได้)</Text>
        <TextInput 
          style={[styles.input, styles.textArea]}
          placeholder="เพิ่มรายละเอียด ยี่ห้อ..."
          value={note}
          onChangeText={setNote}
          multiline
          numberOfLines={3}
        />

        <View style={{ height: 120 }} />
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.cancelBtn} onPress={() => router.back()}>
          <Text style={styles.cancelBtnText}>ยกเลิก</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.addBtn} onPress={handleAdd} disabled={loading}>
          <Ionicons name="add" size={20} color="#fff" />
          <Text style={styles.addBtnText}>{loading ? 'กำลังเพิ่ม...' : 'เพิ่มลงในรายการ'}</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF9F6',
    padding: 24,
    paddingTop: 60,
  },
  header: {
    marginBottom: 12,
    position: 'relative',
  },
  eyebrow: {
    fontSize: 10,
    fontFamily: 'Kanit_700Bold',
    color: '#ff80b7',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Kanit_700Bold',
    color: '#1a1a1a',
  },
  closeBtn: {
    position: 'absolute',
    right: 0,
    top: 5,
    padding: 5,
  },
  sessionTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#f0f0f0',
    alignSelf: 'flex-start',
  },
  sessionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4CAF50',
  },
  sessionDotOff: {
    backgroundColor: '#ccc',
  },
  sessionTagText: {
    fontSize: 12,
    fontFamily: 'Kanit_500Medium',
    color: '#555',
  },
  form: {
    flex: 1,
  },
  label: {
    fontSize: 12,
    fontFamily: 'Kanit_700Bold',
    color: '#1a1a1a',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    fontFamily: 'Kanit_400Regular',
    color: '#333',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  categoryWrapper: {
    height: 50,
    marginBottom: 20,
  },
  categoryScroll: {
    gap: 10,
    paddingRight: 20,
    alignItems: 'center',
  },
  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#eee',
  },
  categoryChipActive: {
    backgroundColor: '#ff80b7',
    borderColor: '#ff80b7',
  },
  categoryChipText: {
    fontFamily: 'Kanit_400Regular',
    fontSize: 14,
    color: '#666',
  },
  categoryChipTextActive: {
    color: '#fff',
    fontFamily: 'Kanit_700Bold',
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  footer: {
    flexDirection: 'row',
    gap: 16,
    paddingBottom: 20,
    paddingTop: 10,
    backgroundColor: '#FAF9F6',
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    paddingVertical: 16,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    color: '#fff',
    fontFamily: 'Kanit_700Bold',
    fontSize: 16,
  },
  addBtn: {
    flex: 2,
    backgroundColor: '#ff80b7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 30,
    gap: 8,
    shadowColor: '#ff80b7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  addBtnText: {
    color: '#fff',
    fontFamily: 'Kanit_700Bold',
    fontSize: 16,
  }
});