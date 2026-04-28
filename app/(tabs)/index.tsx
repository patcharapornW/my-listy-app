import {
  StyleSheet, Text, View, TouchableOpacity, ActivityIndicator,
  Image, ScrollView, Platform, Alert, Modal,
} from 'react-native';
import React, { useEffect, useState } from 'react';
import { supabase } from '../../service/supabase';
import { useAuth } from '../../context/AuthContext';
import { AntDesign, Ionicons, Feather } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import MemberProfileModal from '../member-profile';
import type { Item, Member, Session } from '../../types';

export default function MainList() {
  const { profile } = useAuth();
  const [items, setItems] = useState<Item[]>([]);
  const [boughtItems, setBoughtItems] = useState<Item[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [familyName, setFamilyName] = useState('Family');
  const [familyCode, setFamilyCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeSession, setActiveSession] = useState<Session | null>(null);

  // Date picker states
  const [showDateModal, setShowDateModal] = useState(false);
  const [pickedDate, setPickedDate] = useState<Date>(new Date());
  const [showPicker, setShowPicker] = useState(false);

  // Member profile modal
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [memberModalVisible, setMemberModalVisible] = useState(false);

  const fetchAllData = async () => {
    if (!profile?.family_id) return;
    setLoading(true);

    const { data: famData } = await supabase.from('families').select('name, join_code').eq('id', profile.family_id).single();
    if (famData) { setFamilyName(famData.name); setFamilyCode(famData.join_code || ''); }

    const { data: memData } = await supabase.from('user_profiles').select('id, full_name, avatar_url, email').eq('family_id', profile.family_id);
    if (memData) setMembers(memData);

    const { data: sessionData } = await supabase.from('shopping_sessions').select('*').eq('family_id', profile.family_id).eq('is_active', true).order('started_at', { ascending: false }).limit(1).maybeSingle();
    setActiveSession(sessionData || null);

    if (sessionData) {
      const { data: ai } = await supabase.from('shopping_items').select('*').eq('family_id', profile.family_id).eq('session_id', sessionData.id).eq('purchased', false).order('created_at', { ascending: false });
      if (ai) setItems(ai);
      const { data: ri } = await supabase.from('shopping_items').select('*').eq('family_id', profile.family_id).eq('session_id', sessionData.id).eq('purchased', true).order('purchased_at', { ascending: false }).limit(5);
      if (ri) setBoughtItems(ri);
    } else {
      const { data: ai } = await supabase.from('shopping_items').select('*').eq('family_id', profile.family_id).is('session_id', null).eq('purchased', false).order('created_at', { ascending: false });
      if (ai) setItems(ai);
      const { data: ri } = await supabase.from('shopping_items').select('*').eq('family_id', profile.family_id).is('session_id', null).eq('purchased', true).order('purchased_at', { ascending: false }).limit(5);
      if (ri) setBoughtItems(ri);
    }
    setLoading(false);
  };

  useFocusEffect(React.useCallback(() => { fetchAllData(); }, [profile?.family_id]));
  useEffect(() => {
    fetchAllData();
    const channel = supabase.channel('main-changes').on('postgres_changes', { event: '*', schema: 'public', table: 'shopping_items', filter: `family_id=eq.${profile?.family_id}` }, () => fetchAllData()).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [profile?.family_id]);

  // จบรอบปัจจุบัน (ไม่สร้างใหม่)
  const endCurrentSession = () => {
    Alert.alert('ซื้อครบแล้ว!', 'ยืนยันจบรอบนี้? ข้อมูลจะย้ายไปหน้าประวัติทันที', [
      { text: 'ยกเลิก', style: 'cancel' },
      {
        text: 'ซื้อครบแล้ว ✓',
        style: 'destructive',
        onPress: async () => {
          if (!activeSession) return;
          const { error } = await supabase
            .from('shopping_sessions')
            .update({ is_active: false, ended_at: new Date().toISOString() })
            .eq('id', activeSession.id);
          if (error) {
            Alert.alert('ข้อผิดพลาด', 'ไม่สามารถจบรอบได้: ' + error.message);
            return;
          }
          // ล้าง state ทันที
          setActiveSession(null);
          setItems([]);
          setBoughtItems([]);
          await fetchAllData();
          Alert.alert('เสร็จแล้ว! 🎉', 'รอบนี้จบแล้ว ดูประวัติได้ที่แท็บ "ประวัติ"');
        },
      },
    ]);
  };

  // เปิด modal เลือกวันที่ก่อนเริ่มรอบใหม่
  const openNewSessionModal = () => {
    setPickedDate(new Date());
    setShowPicker(Platform.OS === 'ios');
    setShowDateModal(true);
  };

  const createNewSession = async () => {
    setShowDateModal(false);
    if (!profile?.family_id) {
      Alert.alert('ข้อผิดพลาด', 'ไม่พบข้อมูลครอบครัว');
      return;
    }
    const now = new Date();
    const sessionName = `การซื้อของ ${now.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    const plannedDateStr = pickedDate.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });

    // ลอง insert พร้อม planned_date
    let { data: newSession, error } = await supabase
      .from('shopping_sessions')
      .insert({
        family_id: profile.family_id,
        name: sessionName,
        created_by: profile.id,
        planned_date: pickedDate.toISOString().split('T')[0],
      })
      .select()
      .single();

    // ถ้า error เพราะ planned_date column ไม่มี ลองใหม่โดยไม่ใส่
    if (error && error.message.includes('planned_date')) {
      const fallback = await supabase
        .from('shopping_sessions')
        .insert({
          family_id: profile.family_id,
          name: sessionName,
          created_by: profile.id,
        })
        .select()
        .single();
      newSession = fallback.data;
      error = fallback.error;
    }

    if (error) {
      Alert.alert('เริ่มรอบไม่ได้', error.message);
      return;
    }

    if (newSession) {
      setActiveSession(newSession as Session);
      setItems([]);
      setBoughtItems([]);
      Alert.alert('เริ่มรอบใหม่! 🛒', `วางแผนซื้อ: ${plannedDateStr}`);
    } else {
      Alert.alert('ข้อผิดพลาด', 'ไม่สามารถสร้างรอบได้ กรุณาลองใหม่');
    }
  };

  const markPurchased = async (id: string) => {
    const item = items.find(i => i.id === id);
    if (item) {
      setItems(p => p.filter(i => i.id !== id));
      setBoughtItems(p => [{ ...item, purchased_by: profile?.id || null, purchased_at: new Date().toISOString() }, ...p]);
    }
    await supabase.from('shopping_items').update({ purchased: true, purchased_by: profile?.id, purchased_at: new Date().toISOString() }).eq('id', id);
  };

  const markUnpurchased = async (id: string) => {
    const item = boughtItems.find(i => i.id === id);
    if (item) {
      setBoughtItems(p => p.filter(i => i.id !== id));
      setItems(p => [{ ...item, purchased: false, purchased_by: null, purchased_at: null }, ...p]);
    }
    await supabase.from('shopping_items').update({ purchased: false, purchased_by: null, purchased_at: null }).eq('id', id);
  };

  const getMember = (id: string | null) => members.find(m => m.id === id) || null;

  const renderAvatar = (url: string | null, size = 40) => {
    if (!url) return <View style={[styles.avatarPlace, { width: size, height: size, borderRadius: size / 2 }]}><Text style={{ fontSize: size * 0.4 }}>🐶</Text></View>;
    if (url.length < 10 && !url.startsWith('http')) return <View style={[styles.avatarPlace, { width: size, height: size, borderRadius: size / 2 }]}><Text style={{ fontSize: size * 0.4 }}>{url}</Text></View>;
    return <Image source={{ uri: url }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  };

  const renderActiveItem = ({ item }: { item: Item }) => {
    const adder = getMember(item.added_by);
    return (
      <View style={styles.itemCard}>
        <TouchableOpacity onPress={() => markPurchased(item.id)} style={styles.checkCircle}><View style={styles.circleInner} /></TouchableOpacity>
        <TouchableOpacity style={styles.itemContent} onPress={() => router.push(`/${item.id}`)}>
          <Text style={styles.itemName}>{item.name}{item.quantity ? ` (${item.quantity})` : ''}</Text>
          <Text style={styles.itemSub}>เพิ่มโดย {adder?.full_name || adder?.email?.split('@')[0] || 'สมาชิก'}</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderBoughtItem = ({ item }: { item: Item }) => {
    const buyer = getMember(item.purchased_by);
    return (
      <View style={[styles.itemCard, { opacity: 0.6 }]}>
        <TouchableOpacity onPress={() => markUnpurchased(item.id)} style={[styles.checkCircle, styles.checkFilled]}><Ionicons name="checkmark" size={14} color="#fff" /></TouchableOpacity>
        <TouchableOpacity style={styles.itemContent} onPress={() => router.push(`/${item.id}`)}>
          <Text style={[styles.itemName, { textDecorationLine: 'line-through', color: '#999' }]}>{item.name}</Text>
          <Text style={styles.itemSub}>ซื้อโดย {buyer?.full_name || buyer?.email?.split('@')[0] || 'สมาชิก'}</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const sessionDate = activeSession ? new Date(activeSession.started_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }) : null;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.familySub}>ครอบครัว {familyName}</Text>
          <Text style={styles.familyTitle}>ร่วมกันจ่าย</Text>
        </View>
        <TouchableOpacity onPress={() => router.push('/(tabs)/familysetting')}>
          {renderAvatar(profile?.avatar_url || null, 36)}
        </TouchableOpacity>
      </View>

      {/* Avatars */}
      <View style={styles.activitySection}>
        <Text style={styles.activityTitle}>สมาชิกในครอบครัว</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {members.map(mem => (
            <TouchableOpacity key={mem.id} style={styles.avatarCol} onPress={() => { setSelectedMemberId(mem.id); setMemberModalVisible(true); }}>
              <View style={[styles.avatarWrap, mem.id === profile?.id && styles.avatarHighlight]}>{renderAvatar(mem.avatar_url, 44)}</View>
              <Text style={styles.avatarName}>{mem.full_name || mem.email?.split('@')[0]}</Text>
              {mem.id === profile?.id && <Text style={styles.avatarYou}>คุณ</Text>}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Session Banner */}
      <View style={styles.scrollWrap}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          {loading ? <ActivityIndicator size="large" color="#ff80b7" style={{ marginTop: 50 }} /> : (
            <View style={{ paddingBottom: 120 }}>
              {/* Session card */}
              {activeSession ? (
                <View style={styles.sessionCard}>
                  <View style={styles.sessionCardLeft}>
                    <View style={styles.sessionDotActive} />
                    <View>
                      <Text style={styles.sessionLabel}>รอบปัจจุบัน</Text>
                      <Text style={styles.sessionName}>{activeSession.name}</Text>
                      {activeSession.planned_date && (
                        <Text style={styles.sessionPlanned}>📅 วางแผนซื้อ: {new Date(activeSession.planned_date).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}</Text>
                      )}
                      {sessionDate && <Text style={styles.sessionDate}>เริ่ม {sessionDate}</Text>}
                    </View>
                  </View>
                  <TouchableOpacity style={styles.endBtn} onPress={endCurrentSession}>
                    <Ionicons name="stop-circle-outline" size={14} color="#ff4444" />
                    <Text style={styles.endBtnText}>ซื้อครบแล้ว</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity style={styles.startSessionCard} onPress={openNewSessionModal}>
                  <Feather name="plus-circle" size={20} color="#e6007e" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.startSessionTitle}>ยังไม่มีรอบการซื้อ</Text>
                    <Text style={styles.startSessionSub}>กดเพื่อเริ่มรอบใหม่ และเลือกวันนัดซื้อ</Text>
                  </View>
                  <Feather name="chevron-right" size={18} color="#e6007e" />
                </TouchableOpacity>
              )}

              {/* List header */}
              <View style={styles.listHeaderRow}>
                <Text style={styles.listTitle}>รายการซื้อของ{'\n'}ของเรา</Text>
                <View style={styles.countBox}>
                  <Text style={styles.countNum}>{items.length}</Text>
                  <Text style={styles.countLabel}>รายการ</Text>
                </View>
              </View>

              <View style={styles.activeArea}>
                {items.length === 0 && (
                  <View style={styles.emptyList}>
                    <Text style={{ fontSize: 30 }}>🛒</Text>
                    <Text style={styles.emptyText}>ยังไม่มีรายการ</Text>
                    {!activeSession && <Text style={styles.emptySubText}>เริ่มรอบใหม่ก่อนแล้วค่อยเพิ่ม</Text>}
                  </View>
                )}
                {items.map(item => <View key={item.id}>{renderActiveItem({ item })}</View>)}
              </View>

              {boughtItems.length > 0 && (
                <View style={{ marginTop: 10 }}>
                  <Text style={styles.boughtTitle}>ซื้อแล้วในรอบนี้</Text>
                  <View style={styles.boughtArea}>
                    {boughtItems.map(item => <View key={item.id}>{renderBoughtItem({ item })}</View>)}
                  </View>
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </View>

      {/* FAB */}
      <TouchableOpacity
        style={[styles.fab, !activeSession && styles.fabOff]}
        onPress={() => {
          if (!activeSession) { Alert.alert('ยังไม่มีรอบ', 'กรุณาเริ่มรอบการซื้อใหม่ก่อน'); return; }
          router.push('/additem');
        }}
      >
        <AntDesign name="plus" size={24} color="#fff" />
      </TouchableOpacity>

      {/* Date Picker Modal */}
      <Modal visible={showDateModal} transparent animationType="slide">
        <View style={styles.modalBg}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>เลือกวันที่วางแผนซื้อของ</Text>
            <Text style={styles.modalSub}>เลือกวันที่ครอบครัวจะออกไปซื้อของด้วยกัน</Text>

            {/* iOS: inline picker / Android: show picker button */}
            {Platform.OS === 'ios' ? (
              <DateTimePicker
                value={pickedDate}
                mode="date"
                display="inline"
                minimumDate={new Date()}
                onChange={(_, date) => { if (date) setPickedDate(date); }}
                locale="th"
                style={{ alignSelf: 'center' }}
              />
            ) : (
              <View style={styles.androidDateRow}>
                <Text style={styles.androidDateText}>
                  📅 {pickedDate.toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })}
                </Text>
                <TouchableOpacity style={styles.androidChangeBtn} onPress={() => setShowPicker(true)}>
                  <Text style={styles.androidChangeBtnText}>เปลี่ยน</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Android DateTimePicker dialog */}
            {showPicker && Platform.OS === 'android' && (
              <DateTimePicker
                value={pickedDate}
                mode="date"
                display="default"
                minimumDate={new Date()}
                onChange={(_, date) => {
                  setShowPicker(false);
                  if (date) setPickedDate(date);
                }}
              />
            )}

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setShowDateModal(false)}>
                <Text style={styles.modalCancelText}>ยกเลิก</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalConfirmBtn} onPress={createNewSession}>
                <Text style={styles.modalConfirmText}>เริ่มรอบใหม่ 🛒</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Member Profile Modal */}
      <MemberProfileModal
        visible={memberModalVisible}
        memberId={selectedMemberId}
        familyCode={familyCode}
        onClose={() => { setMemberModalVisible(false); setSelectedMemberId(null); }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAF9F6', paddingTop: Platform.OS === 'ios' ? 50 : 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 16 },
  familySub: { fontSize: 13, fontFamily: 'Kanit_700Bold', color: '#ff80b7' },
  familyTitle: { fontSize: 24, fontFamily: 'Kanit_700Bold', color: '#1a1a1a' },
  activitySection: { paddingHorizontal: 20, marginBottom: 14 },
  activityTitle: { fontSize: 10, fontFamily: 'Kanit_700Bold', color: '#aaa', letterSpacing: 1.5, marginBottom: 8 },
  avatarCol: { alignItems: 'center', marginRight: 16 },
  avatarWrap: { padding: 3, borderRadius: 50, borderWidth: 2, borderColor: 'transparent' },
  avatarHighlight: { borderColor: '#e6007e' },
  avatarPlace: { backgroundColor: '#ffe5f0', alignItems: 'center', justifyContent: 'center' },
  avatarName: { fontSize: 10, fontFamily: 'Kanit_700Bold', color: '#333', marginTop: 4 },
  avatarYou: { fontSize: 9, fontFamily: 'Kanit_400Regular', color: '#e6007e' },
  scrollWrap: { flex: 1 },
  scrollContent: { paddingHorizontal: 20 },

  // Session cards
  sessionCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    borderRadius: 16, padding: 14, marginBottom: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
    borderLeftWidth: 4, borderLeftColor: '#e6007e',
  },
  sessionCardLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  sessionDotActive: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#4CAF50' },
  sessionLabel: { fontSize: 10, fontFamily: 'Kanit_700Bold', color: '#aaa', letterSpacing: 1 },
  sessionName: { fontSize: 13, fontFamily: 'Kanit_700Bold', color: '#1a1a1a' },
  sessionPlanned: { fontSize: 11, fontFamily: 'Kanit_400Regular', color: '#e6007e', marginTop: 2 },
  sessionDate: { fontSize: 11, fontFamily: 'Kanit_400Regular', color: '#bbb' },
  endBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#fff0f0', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10,
    borderWidth: 1, borderColor: '#ffcccc',
  },
  endBtnText: { fontSize: 12, fontFamily: 'Kanit_700Bold', color: '#ff4444' },

  startSessionCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#fff0f8', borderRadius: 16, padding: 16, marginBottom: 16,
    borderWidth: 1.5, borderColor: '#ffd6ec', borderStyle: 'dashed',
  },
  startSessionTitle: { fontSize: 14, fontFamily: 'Kanit_700Bold', color: '#e6007e' },
  startSessionSub: { fontSize: 11, fontFamily: 'Kanit_400Regular', color: '#cc60a0', marginTop: 2 },

  // List
  listHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
  listTitle: { fontSize: 30, fontFamily: 'Kanit_700Bold', color: '#1a1a1a', lineHeight: 36 },
  countBox: { alignItems: 'center' },
  countNum: { fontSize: 22, fontFamily: 'Kanit_700Bold', color: '#e6007e' },
  countLabel: { fontSize: 10, fontFamily: 'Kanit_700Bold', color: '#e6007e', letterSpacing: 1 },
  activeArea: { backgroundColor: '#f5f5f5', borderRadius: 22, padding: 16, marginBottom: 20 },
  emptyList: { alignItems: 'center', paddingVertical: 20 },
  emptyText: { fontFamily: 'Kanit_500Medium', color: '#888', fontSize: 15, marginTop: 6 },
  emptySubText: { fontFamily: 'Kanit_400Regular', color: '#bbb', fontSize: 12, marginTop: 3 },
  itemCard: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  checkCircle: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#e6007e', marginRight: 14, alignItems: 'center', justifyContent: 'center' },
  checkFilled: { backgroundColor: '#d38fb2', borderColor: '#d38fb2' },
  circleInner: { width: 12, height: 12, borderRadius: 6 },
  itemContent: { flex: 1 },
  itemName: { fontSize: 15, fontFamily: 'Kanit_500Medium', color: '#333' },
  itemSub: { fontSize: 11, fontFamily: 'Kanit_400Regular', color: '#999', marginTop: 2 },
  boughtTitle: { fontSize: 10, fontFamily: 'Kanit_700Bold', color: '#aaa', letterSpacing: 1.5, marginBottom: 10 },
  boughtArea: { backgroundColor: '#fafafa', borderRadius: 20, padding: 14, borderWidth: 1, borderColor: '#f0f0f0' },

  fab: {
    position: 'absolute', bottom: 20, right: 20, width: 58, height: 58,
    borderRadius: 29, backgroundColor: '#e6007e', alignItems: 'center', justifyContent: 'center',
    shadowColor: '#e6007e', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 10, elevation: 8,
  },
  fabOff: { backgroundColor: '#ccc', shadowColor: '#ccc' },

  // Date Modal
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 36 },
  modalTitle: { fontSize: 20, fontFamily: 'Kanit_700Bold', color: '#1a1a1a', marginBottom: 4 },
  modalSub: { fontSize: 13, fontFamily: 'Kanit_400Regular', color: '#aaa', marginBottom: 16 },
  androidDateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fafafa', borderRadius: 14, padding: 16, marginBottom: 16 },
  androidDateText: { fontSize: 15, fontFamily: 'Kanit_500Medium', color: '#333' },
  androidChangeBtn: { backgroundColor: '#ffe5f0', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  androidChangeBtnText: { color: '#e6007e', fontFamily: 'Kanit_700Bold', fontSize: 13 },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 20 },
  modalCancelBtn: { flex: 1, backgroundColor: '#f0f0f0', paddingVertical: 14, borderRadius: 16, alignItems: 'center' },
  modalCancelText: { fontFamily: 'Kanit_700Bold', color: '#666', fontSize: 15 },
  modalConfirmBtn: { flex: 2, backgroundColor: '#e6007e', paddingVertical: 14, borderRadius: 16, alignItems: 'center' },
  modalConfirmText: { fontFamily: 'Kanit_700Bold', color: '#fff', fontSize: 15 },
});
