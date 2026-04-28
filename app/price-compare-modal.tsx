import React, { useEffect, useState } from 'react';
import {
  StyleSheet, Text, View, Modal, TouchableOpacity,
  ScrollView, ActivityIndicator, Dimensions,
} from 'react-native';
import { Ionicons, Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { supabase } from '../service/supabase';
import { useAuth } from '../context/AuthContext';
import type { PurchasedItem } from '../types';

type PriceRecord = {
  id: string;
  name: string;
  price: number | null;
  quantity: string | null;
  purchased_at: string;
  session_name: string;
  buyer_name: string;
  note: string | null;
  category: string | null;
};

type Props = {
  visible: boolean;
  item: PurchasedItem | null;
  onClose: () => void;
};

const { width } = Dimensions.get('window');

export default function PriceCompareModal({ visible, item, onClose }: Props) {
  const { profile } = useAuth();
  const [records, setRecords] = useState<PriceRecord[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible && item) fetchComparisons(item.name);
  }, [visible, item]);

  const fetchComparisons = async (name: string) => {
    setLoading(true);
    // ดึงทุกครั้งที่เคยซื้อสินค้าชื่อนี้
    const { data: rawItems } = await supabase
      .from('shopping_items')
      .select('id, name, price, quantity, purchased_at, session_id, purchased_by, note, category')
      .eq('family_id', profile?.family_id)
      .ilike('name', name)   // case-insensitive match
      .eq('purchased', true)
      .order('purchased_at', { ascending: false });

    if (!rawItems || rawItems.length === 0) {
      setRecords([]);
      setLoading(false);
      return;
    }

    // ดึง session names
    const sessionIds = [...new Set(rawItems.map(i => i.session_id).filter(Boolean))];
    let sessionMap: Record<string, string> = {};
    if (sessionIds.length > 0) {
      const { data: sessions } = await supabase
        .from('shopping_sessions')
        .select('id, name')
        .in('id', sessionIds);
      (sessions || []).forEach(s => { sessionMap[s.id] = s.name; });
    }

    // ดึงชื่อผู้ซื้อ
    const buyerIds = [...new Set(rawItems.map(i => i.purchased_by).filter(Boolean))];
    let buyerMap: Record<string, string> = {};
    if (buyerIds.length > 0) {
      const { data: buyers } = await supabase
        .from('user_profiles')
        .select('id, full_name, email')
        .in('id', buyerIds);
      (buyers || []).forEach(b => {
        buyerMap[b.id] = b.full_name || b.email?.split('@')[0] || 'สมาชิก';
      });
    }

    const built: PriceRecord[] = rawItems.map(i => ({
      id: i.id,
      name: i.name,
      price: i.price,
      quantity: i.quantity,
      purchased_at: i.purchased_at,
      session_name: i.session_id ? (sessionMap[i.session_id] || 'รอบที่ไม่ระบุ') : 'ไม่มีรอบ',
      buyer_name: i.purchased_by ? (buyerMap[i.purchased_by] || 'สมาชิก') : '-',
      note: i.note,
      category: i.category,
    }));

    setRecords(built);
    setLoading(false);
  };

  if (!item) return null;

  // คำนวณราคาเพื่อ compare (เฉพาะที่มีราคา)
  const withPrice = records.filter(r => r.price !== null && r.price !== undefined);
  const prices = withPrice.map(r => r.price as number);
  const minPrice = prices.length > 0 ? Math.min(...prices) : null;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : null;
  const avgPrice = prices.length > 0 ? prices.reduce((a, b) => a + b, 0) / prices.length : null;

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });

  const getPriceTag = (price: number | null) => {
    if (price === null) return null;
    if (minPrice !== null && price === minPrice && prices.length > 1) return 'cheap';
    if (maxPrice !== null && price === maxPrice && prices.length > 1) return 'expensive';
    return 'normal';
  };

  const currentItemRecord = records.find(r => r.id === item.id);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <TouchableOpacity style={styles.backdropTouch} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />

          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
              <Text style={styles.headerEmoji}>🛍️</Text>
              <View>
                <Text style={styles.headerTitle} numberOfLines={1}>{item.name}</Text>
                {item.category && <Text style={styles.headerCategory}>{item.category}</Text>}
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#999" />
            </TouchableOpacity>
          </View>

          {loading ? (
            <ActivityIndicator size="large" color="#e6007e" style={{ marginTop: 40 }} />
          ) : (
            <ScrollView showsVerticalScrollIndicator={false}>
              {/* รายละเอียดรายการนี้ */}
              <View style={styles.detailCard}>
                <Text style={styles.sectionLabel}>รายละเอียดการซื้อล่าสุด</Text>
                <View style={styles.detailRow}>
                  <Feather name="calendar" size={14} color="#999" />
                  <Text style={styles.detailText}>{formatDate(item.purchased_at)}</Text>
                </View>
                {currentItemRecord?.quantity && (
                  <View style={styles.detailRow}>
                    <Feather name="package" size={14} color="#999" />
                    <Text style={styles.detailText}>จำนวน: {currentItemRecord.quantity}</Text>
                  </View>
                )}
                {currentItemRecord?.buyer_name && currentItemRecord.buyer_name !== '-' && (
                  <View style={styles.detailRow}>
                    <Feather name="user" size={14} color="#999" />
                    <Text style={styles.detailText}>ซื้อโดย: {currentItemRecord.buyer_name}</Text>
                  </View>
                )}
                {currentItemRecord?.note && (
                  <View style={styles.detailRow}>
                    <Feather name="file-text" size={14} color="#999" />
                    <Text style={styles.detailText}>บันทึก: {currentItemRecord.note}</Text>
                  </View>
                )}
                {item.price != null && (
                  <View style={[styles.detailRow, styles.priceHighlight]}>
                    <MaterialCommunityIcons name="currency-thb" size={16} color="#e6007e" />
                    <Text style={styles.priceText}>฿{item.price.toFixed(2)}</Text>
                  </View>
                )}
              </View>

              {/* Price Summary (ถ้ามีหลายครั้ง) */}
              {withPrice.length > 1 && (
                <View style={styles.summaryRow}>
                  <View style={[styles.summaryCard, { borderColor: '#4CAF50' }]}>
                    <Text style={styles.summaryEmoji}>💚</Text>
                    <Text style={styles.summaryLabel}>ถูกสุด</Text>
                    <Text style={[styles.summaryPrice, { color: '#4CAF50' }]}>฿{minPrice?.toFixed(2)}</Text>
                  </View>
                  <View style={[styles.summaryCard, { borderColor: '#aaa' }]}>
                    <Text style={styles.summaryEmoji}>📊</Text>
                    <Text style={styles.summaryLabel}>เฉลี่ย</Text>
                    <Text style={[styles.summaryPrice, { color: '#666' }]}>฿{avgPrice?.toFixed(2)}</Text>
                  </View>
                  <View style={[styles.summaryCard, { borderColor: '#ff4444' }]}>
                    <Text style={styles.summaryEmoji}>🔴</Text>
                    <Text style={styles.summaryLabel}>แพงสุด</Text>
                    <Text style={[styles.summaryPrice, { color: '#ff4444' }]}>฿{maxPrice?.toFixed(2)}</Text>
                  </View>
                </View>
              )}

              {/* ประวัติทุกครั้งที่ซื้อ */}
              <Text style={styles.sectionLabel2}>
                ประวัติการซื้อทั้งหมด ({records.length} ครั้ง)
              </Text>

              {records.map((rec, idx) => {
                const tag = getPriceTag(rec.price);
                const isCurrent = rec.id === item.id;
                return (
                  <View key={rec.id} style={[styles.recordCard, isCurrent && styles.recordCardCurrent]}>
                    <View style={styles.recordLeft}>
                      <Text style={styles.recordIdx}>#{records.length - idx}</Text>
                    </View>
                    <View style={styles.recordBody}>
                      <Text style={styles.recordSession} numberOfLines={1}>{rec.session_name}</Text>
                      <Text style={styles.recordDate}>{formatDate(rec.purchased_at)}</Text>
                      {rec.quantity && <Text style={styles.recordQty}>จำนวน: {rec.quantity}</Text>}
                      {rec.buyer_name !== '-' && <Text style={styles.recordQty}>โดย: {rec.buyer_name}</Text>}
                    </View>
                    <View style={styles.recordRight}>
                      {rec.price != null ? (
                        <>
                          <Text style={[
                            styles.recordPrice,
                            tag === 'cheap' && { color: '#4CAF50' },
                            tag === 'expensive' && { color: '#ff4444' },
                          ]}>
                            ฿{rec.price.toFixed(2)}
                          </Text>
                          {tag === 'cheap' && prices.length > 1 && <Text style={styles.tagCheap}>ถูกสุด 🏆</Text>}
                          {tag === 'expensive' && prices.length > 1 && <Text style={styles.tagExp}>แพงสุด</Text>}
                        </>
                      ) : (
                        <Text style={styles.noPrice}>ไม่ระบุ</Text>
                      )}
                      {isCurrent && <Text style={styles.currentTag}>ครั้งนี้</Text>}
                    </View>
                  </View>
                );
              })}

              {records.length === 0 && (
                <Text style={styles.noData}>ไม่พบข้อมูลการซื้อ</Text>
              )}

              <View style={{ height: 30 }} />
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  backdropTouch: { flex: 1 },
  sheet: {
    backgroundColor: '#FAF9F6', borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingHorizontal: 20, paddingBottom: 20, maxHeight: '88%',
  },
  handle: { width: 40, height: 4, backgroundColor: '#ddd', borderRadius: 2, alignSelf: 'center', marginTop: 12, marginBottom: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  headerEmoji: { fontSize: 32 },
  headerTitle: { fontSize: 18, fontFamily: 'Kanit_700Bold', color: '#1a1a1a', maxWidth: width - 120 },
  headerCategory: { fontSize: 11, fontFamily: 'Kanit_400Regular', color: '#e6007e', marginTop: 2 },
  closeBtn: { padding: 6, backgroundColor: '#f0f0f0', borderRadius: 20 },

  detailCard: {
    backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 14,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 2,
  },
  sectionLabel: { fontSize: 10, fontFamily: 'Kanit_700Bold', color: '#aaa', letterSpacing: 1.5, marginBottom: 10 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  detailText: { fontSize: 13, fontFamily: 'Kanit_400Regular', color: '#555' },
  priceHighlight: { backgroundColor: '#fff0f8', borderRadius: 10, padding: 8, marginTop: 4 },
  priceText: { fontSize: 18, fontFamily: 'Kanit_700Bold', color: '#e6007e' },

  summaryRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  summaryCard: {
    flex: 1, backgroundColor: '#fff', borderRadius: 14, padding: 12,
    alignItems: 'center', borderWidth: 1.5,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  summaryEmoji: { fontSize: 18, marginBottom: 4 },
  summaryLabel: { fontSize: 10, fontFamily: 'Kanit_700Bold', color: '#aaa', marginBottom: 4 },
  summaryPrice: { fontSize: 14, fontFamily: 'Kanit_700Bold' },

  sectionLabel2: { fontSize: 10, fontFamily: 'Kanit_700Bold', color: '#aaa', letterSpacing: 1.5, marginBottom: 10 },

  recordCard: {
    flexDirection: 'row', alignItems: 'flex-start', backgroundColor: '#fff',
    borderRadius: 14, padding: 14, marginBottom: 8,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  recordCardCurrent: { borderWidth: 2, borderColor: '#e6007e' },
  recordLeft: { width: 32, alignItems: 'center', paddingTop: 2 },
  recordIdx: { fontSize: 11, fontFamily: 'Kanit_700Bold', color: '#ccc' },
  recordBody: { flex: 1, paddingRight: 8 },
  recordSession: { fontSize: 13, fontFamily: 'Kanit_700Bold', color: '#333' },
  recordDate: { fontSize: 11, fontFamily: 'Kanit_400Regular', color: '#aaa', marginTop: 2 },
  recordQty: { fontSize: 11, fontFamily: 'Kanit_400Regular', color: '#bbb', marginTop: 1 },
  recordRight: { alignItems: 'flex-end', minWidth: 70 },
  recordPrice: { fontSize: 16, fontFamily: 'Kanit_700Bold', color: '#333' },
  tagCheap: { fontSize: 10, fontFamily: 'Kanit_700Bold', color: '#4CAF50', marginTop: 2 },
  tagExp: { fontSize: 10, fontFamily: 'Kanit_700Bold', color: '#ff4444', marginTop: 2 },
  noPrice: { fontSize: 12, fontFamily: 'Kanit_400Regular', color: '#ccc', fontStyle: 'italic' },
  currentTag: { fontSize: 10, fontFamily: 'Kanit_700Bold', color: '#e6007e', marginTop: 3 },
  noData: { textAlign: 'center', color: '#ccc', fontFamily: 'Kanit_400Regular', fontSize: 14, marginTop: 20 },
});
