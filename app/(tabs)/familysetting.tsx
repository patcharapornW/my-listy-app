import { 
  StyleSheet, 
  Text, 
  View, 
  TouchableOpacity, 
  Alert, 
  TextInput, 
  ScrollView, 
  Image,
  Modal,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import React, { useEffect, useState } from 'react';
import { supabase } from '../../service/supabase';
import { useAuth } from '../../context/AuthContext';
import { Ionicons, Feather, MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Share } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import MemberProfileModal from '../member-profile';
import type { Member } from '../../types';

export default function FamilySetting() {
  const { profile, refreshProfile, session } = useAuth();
  const [familyCode, setFamilyCode] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [pastMembers, setPastMembers] = useState<Member[]>([]);
  const [ownerId, setOwnerId] = useState<string | null>(null);

  // Profile Edit Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [editName, setEditName] = useState("");
  const [editAvatar, setEditAvatar] = useState<string | null>(null);

  // Member Profile Modal State
  const [memberProfileVisible, setMemberProfileVisible] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  const openMemberProfile = (memberId: string) => {
    if (memberId === profile?.id) {
      openProfileModal();
    } else {
      setSelectedMemberId(memberId);
      setMemberProfileVisible(true);
    }
  };

  useEffect(() => {
    fetchFamilyAndMembers();
  }, [profile?.family_id]);

  const fetchFamilyAndMembers = async () => {
    if (!profile?.family_id) return;

    // Fetch Family
    const { data: famData } = await supabase
      .from('families')
      .select('*')
      .eq('id', profile.family_id)
      .single();
      
    if (famData) {
      setFamilyName(famData.name);
      setFamilyCode(famData.join_code);
    }

    // Fetch Members
    const { data: memData } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('family_id', profile.family_id)
      .order('created_at', { ascending: true });

    if (memData) {
      setMembers(memData);
      // Determine owner by who joined first
      if (memData.length > 0) {
        setOwnerId(memData[0].id);
      }
    }

    // Fetch Past Members by checking shopping_items footprint
    const { data: itemsUsers } = await supabase
      .from('shopping_items')
      .select('added_by, purchased_by')
      .eq('family_id', profile.family_id);

    const userIds = new Set<string>();
    itemsUsers?.forEach(u => {
      if (u.added_by) userIds.add(u.added_by);
      if (u.purchased_by) userIds.add(u.purchased_by);
    });
    
    // Remove active members
    if (memData) {
      memData.forEach(m => userIds.delete(m.id));
    }

    if (userIds.size > 0) {
      const { data: pastMemData } = await supabase
        .from('user_profiles')
        .select('*')
        .in('id', Array.from(userIds));
      if (pastMemData) {
        setPastMembers(pastMemData);
      }
    } else {
      setPastMembers([]);
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `เข้ามาร่วมกันซื้อของเข้าบ้านที่ Family Buy App!\nกดลิงก์นี้เพื่อเข้าร่วมครอบครัวเลย: https://my-listy-app.com/join/${familyCode}`,
      });
    } catch (error: any) {
      Alert.alert(error.message);
    }
  };

  const handleSharePast = async (mem: Member) => {
    try {
      await Share.share({
        message: `กลับมาช่วยกันซื้อของเข้าครอบครัวหน่อย!\nรหัสความทรงจำเดิมของเราคือ: https://my-listy-app.com/join/${familyCode}`,
      });
    } catch (error: any) {
      Alert.alert(error.message);
    }
  };

  const handleCopy = async () => {
    try {
      await Clipboard.setStringAsync(familyCode);
      Alert.alert("คัดลอกแล้ว", "รหัสถูกคัดลอกลงในคลิปบอร์ดแล้ว");
    } catch(e) {
      Alert.alert("ข้อผิดพลาด", "ไม่สามารถคัดลอกได้");
    }
  };

  const handleJoinNewFamily = async () => {
    if (!joinCodeInput) return;
    const { data: familyData, error: familyError } = await supabase
      .from('families')
      .select('id')
      .eq('join_code', joinCodeInput.trim().toUpperCase())
      .single();

    if (familyError || !familyData) {
      Alert.alert("ข้อผิดพลาด", "รหัสไม่ถูกต้อง");
      return;
    }

    const { error: profileError } = await supabase
      .from('user_profiles')
      .update({ family_id: familyData.id })
      .eq('id', profile?.id);

    if (!profileError) {
      Alert.alert("สำเร็จ", "เข้าร่วมครอบครัวใหม่แล้ว!");
      setJoinCodeInput("");
      await fetchFamilyAndMembers();
      await refreshProfile();
    }
  };

  const handleLeave = async () => {
    Alert.alert(
      "ออกจากครอบครัว",
      "คุณแน่ใจหรือไม่ว่าต้องการออกจากครอบครัว?",
      [
        { text: "ยกเลิก", style: "cancel" },
        { 
          text: "ออก", 
          style: "destructive",
          onPress: async () => {
            if (profile) {
              await supabase.from('user_profiles').update({ family_id: null }).eq('id', profile.id);
              await refreshProfile();
              router.replace('/connect');
            }
          }
        }
      ]
    );
  };
  
  const handleLogout = async () => {
    Alert.alert(
      "ออกจากระบบ",
      "คุณต้องการออกจากระบบหรือไม่?",
      [
        { text: "ยกเลิก", style: "cancel" },
        { 
          text: "ยืนยัน", 
          style: "destructive",
          onPress: async () => {
            await supabase.auth.signOut();
            router.replace('/login');
          }
        }
      ]
    );
  };

  // --- Profile Editing Functions ---
  const pickImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.2, // Low quality for fast base64 upload
      base64: true,
    });

    if (!result.canceled && result.assets && result.assets[0].base64) {
      const base64Img = `data:image/jpeg;base64,${result.assets[0].base64}`;
      setEditAvatar(base64Img);
    }
  };

  const selectEmoji = (emoji: string) => {
    setEditAvatar(emoji);
  };

  const saveProfile = async () => {
    if (!profile) return;
    const { error } = await supabase
      .from('user_profiles')
      .update({ 
        full_name: editName,
        avatar_url: editAvatar
      })
      .eq('id', profile.id);

    if (error) {
      Alert.alert("ข้อผิดพลาด", "ไม่สามารถอัปเดตโปรไฟล์ได้");
    } else {
      setModalVisible(false);
      await fetchFamilyAndMembers();
      await refreshProfile();
    }
  };

  const openProfileModal = () => {
    setEditName(profile?.full_name || "");
    setEditAvatar(profile?.avatar_url || "🐶");
    setModalVisible(true);
  };

  // Render Avatar View (handles emoji vs image url)
  const renderAvatar = (avatarUrl: string | null, size: number = 40) => {
    if (!avatarUrl) {
      return <View style={[styles.avatarPlaceholder, { width: size, height: size, borderRadius: size/2 }]}><Text style={[styles.emojiText, {fontSize: size/2}]}>🐶</Text></View>;
    }
    if (avatarUrl.length < 10 && !avatarUrl.startsWith('http')) {
      return <View style={[styles.avatarPlaceholder, { width: size, height: size, borderRadius: size/2 }]}><Text style={[styles.emojiText, {fontSize: size/2}]}>{avatarUrl}</Text></View>;
    }
    return <Image source={{ uri: avatarUrl }} style={{ width: size, height: size, borderRadius: size/2 }} />;
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom: 40}}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <TouchableOpacity onPress={() => router.back()}>
              <Feather name="arrow-left" size={24} color="#e6007e" />
            </TouchableOpacity>
            <Text style={styles.appTitle}>FamilyBuy</Text>
            <TouchableOpacity onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={24} color="#999" />
            </TouchableOpacity>
          </View>
          <Text style={styles.mainTitle}>การตั้งค่าครอบครัว</Text>
          <Text style={styles.subTitle}>จัดการสมาชิกส่วนตัวและการตั้งค่า</Text>
        </View>

        {/* Top Avatars Row */}
        <View style={styles.topAvatarsContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {members.map(mem => (
              <TouchableOpacity 
                key={mem.id} 
                style={styles.avatarCircle}
                onPress={() => openMemberProfile(mem.id)}
                activeOpacity={0.75}
              >
                <View style={[styles.avatarImageWrapper, mem.id === profile?.id && styles.avatarHighlight]}>
                   {renderAvatar(mem.avatar_url, 48)}
                </View>
                <Text style={styles.avatarName} numberOfLines={1}>{mem.full_name || mem.email?.split('@')[0] || 'Member'}</Text>
                {mem.id !== profile?.id && <Text style={styles.tapHint}>กดดูโปรไฟล์</Text>}
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.avatarCircle} onPress={handleShare}>
               <View style={styles.inviteCircle}>
                  <Ionicons name="add" size={24} color="#ccc" />
               </View>
               <Text style={styles.avatarName}>เชิญชวน</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* Members Section */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>รายชื่อสมาชิก</Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{members.length} เปิดใช้งานอยู่</Text>
          </View>
        </View>

        <View style={styles.membersList}>
          {members.map(mem => (
            <TouchableOpacity
              key={mem.id}
              style={styles.memberCard}
              onPress={() => openMemberProfile(mem.id)}
              activeOpacity={0.8}
            >
              {renderAvatar(mem.avatar_url, 40)}
              <View style={styles.memberInfo}>
                <Text style={styles.memberName}>{mem.full_name || mem.email?.split('@')[0] || 'Member'}</Text>
                <Text style={styles.memberRole}>{mem.id === ownerId ? 'หัวหน้าครอบครัว' : 'สมาชิก'}</Text>
              </View>
              {mem.id === profile?.id ? (
                <MaterialIcons name="edit" size={20} color="#999" />
              ) : (
                <Ionicons name="chevron-forward" size={18} color="#ddd" />
              )}
            </TouchableOpacity>
          ))}
        </View>

        {/* Past Members Section */}
        {pastMembers.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>สมาชิกที่ไม่ได้อยู่ในกลุ่มแล้ว</Text>
            </View>
            <View style={styles.membersList}>
              {pastMembers.map(mem => (
                <View key={mem.id} style={[styles.memberCard, {opacity: 0.7}]}>
                  {renderAvatar(mem.avatar_url, 40)}
                  <View style={styles.memberInfo}>
                    <Text style={[styles.memberName, {color: '#888'}]}>{mem.full_name || mem.email?.split('@')[0] || 'อดีตสมาชิก'}</Text>
                    <Text style={styles.memberRole}>เคยร่วมซื้อของ</Text>
                  </View>
                  <TouchableOpacity onPress={() => handleSharePast(mem)}>
                     <Feather name="send" size={20} color="#e6007e" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </>
        )}

        {/* Invite via Code */}
        <Text style={styles.sectionTitle}>สลับไปครอบครัวอื่น (ด้วยโค้ด)</Text>
        <View style={styles.joinInputContainer}>
          <TextInput 
            style={styles.joinInput}
            placeholder="กรอกรหัสคำเชิญที่นี่"
            placeholderTextColor="#aaa"
            autoCapitalize="characters"
            value={joinCodeInput}
            onChangeText={setJoinCodeInput}
          />
          <TouchableOpacity style={styles.joinBtn} onPress={handleJoinNewFamily}>
            <Text style={styles.joinBtnText}>เข้าร่วม</Text>
          </TouchableOpacity>
        </View>

        {/* Code Card */}
        <TouchableOpacity activeOpacity={0.9} onPress={handleCopy}>
          <View style={styles.codeCard}>
            <Text style={styles.codeLabel}>รหัสครอบครัวปัจจุบันของคุณ</Text>
            <Text style={styles.codeText}>{familyCode}</Text>
            
            <TouchableOpacity style={styles.shareBtn} onPress={handleShare}>
              <Feather name="share-2" size={16} color="#fff" />
              <Text style={styles.shareBtnText}>ส่งลิงก์คำเชิญ</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>

        {/* Leave Family */}
        <TouchableOpacity style={styles.leaveBtn} onPress={handleLeave}>
          <Ionicons name="log-out-outline" size={18} color="#ff3333" />
          <Text style={[styles.leaveBtnText, {color: '#ff3333'}]}>ถอนตัวจากครอบครัว</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* PROFILE EDIT MODAL */}
      <Modal visible={modalVisible} animationType="slide" transparent={true}>
        <KeyboardAvoidingView style={styles.modalBg} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>แก้ไขโปรไฟล์ตัวเอง</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}><Ionicons name="close" size={24} color="#333"/></TouchableOpacity>
            </View>

            <View style={{alignItems: 'center', marginBottom: 20}}>
               {renderAvatar(editAvatar, 80)}
               <TouchableOpacity style={styles.uploadImageBtn} onPress={pickImage}>
                 <Text style={styles.uploadImageText}>เลือกรูปจากมือถือ</Text>
               </TouchableOpacity>
            </View>

            <Text style={styles.label}>หรือใช้อีโมจิ:</Text>
            <View style={styles.emojiRow}>
              {['🐶', '🐱', '🐻', '🐰', '🦊', '🐼'].map(e => (
                <TouchableOpacity key={e} style={styles.emojiBtn} onPress={() => selectEmoji(e)}>
                  <Text style={{fontSize: 24}}>{e}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>ชื่อของคุณ</Text>
            <TextInput 
              style={styles.inputBox}
              value={editName}
              onChangeText={setEditName}
              placeholder="กรอกชื่อของคุณ"
            />

            <TouchableOpacity style={styles.saveBtn} onPress={saveProfile}>
              <Text style={styles.saveBtnText}>บันทึกข้อมูล</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Member Profile Modal */}
      <MemberProfileModal
        visible={memberProfileVisible}
        memberId={selectedMemberId}
        familyCode={familyCode}
        onClose={() => {
          setMemberProfileVisible(false);
          setSelectedMemberId(null);
        }}
      />

    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAF9F6', paddingHorizontal: 20 },
  header: { paddingTop: 20, paddingBottom: 10 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 25 },
  appTitle: { fontSize: 16, fontFamily: 'Kanit_700Bold', color: '#1a1a1a' },
  mainTitle: { fontSize: 26, fontFamily: 'Kanit_700Bold', color: '#1a1a1a', marginBottom: 4 },
  subTitle: { fontSize: 10, fontFamily: 'Kanit_700Bold', color: '#aaa', letterSpacing: 1 },
  
  topAvatarsContainer: { flexDirection: 'row', marginVertical: 20 },
  avatarCircle: { alignItems: 'center', marginRight: 16 },
  avatarImageWrapper: { padding: 3, borderRadius: 50, borderWidth: 2, borderColor: 'transparent' },
  avatarHighlight: { borderColor: '#e6007e' },
  avatarPlaceholder: { backgroundColor: '#ffe5f0', alignItems: 'center', justifyContent: 'center' },
  emojiText: { fontSize: 20 },
  avatarName: { fontSize: 12, fontFamily: 'Kanit_500Medium', color: '#333', marginTop: 8 },
  tapHint: { fontSize: 9, fontFamily: 'Kanit_400Regular', color: '#e6007e', marginTop: 2 },
  inviteCircle: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#f0f0f0', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#eee', borderStyle: 'dashed', marginTop: 3 },

  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15, marginTop: 10 },
  sectionTitle: { fontSize: 16, fontFamily: 'Kanit_700Bold', color: '#333' },
  badge: { backgroundColor: '#ffe5f0', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  badgeText: { color: '#e6007e', fontSize: 10, fontFamily: 'Kanit_700Bold' },

  membersList: { marginBottom: 30 },
  memberCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 12, borderRadius: 16, marginBottom: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 5, elevation: 1 },
  memberInfo: { flex: 1, marginLeft: 12 },
  memberName: { fontSize: 14, fontFamily: 'Kanit_700Bold', color: '#333' },
  memberRole: { fontSize: 12, fontFamily: 'Kanit_400Regular', color: '#888' },

  joinInputContainer: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 16, padding: 6, marginBottom: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 5, elevation: 1 },
  joinInput: { flex: 1, paddingHorizontal: 16, fontFamily: 'Kanit_400Regular', fontSize: 14 },
  joinBtn: { backgroundColor: '#e6007e', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12 },
  joinBtnText: { color: '#fff', fontFamily: 'Kanit_700Bold', fontSize: 14 },

  codeCard: { backgroundColor: '#e6007e', borderRadius: 24, padding: 24, alignItems: 'center', marginBottom: 20, shadowColor: '#e6007e', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.3, shadowRadius: 15, elevation: 8 },
  codeLabel: { fontSize: 10, fontFamily: 'Kanit_700Bold', color: '#ffb3d9', letterSpacing: 1.5, marginBottom: 5 },
  codeText: { fontSize: 40, fontFamily: 'Kanit_700Bold', color: '#fff', marginBottom: 10 },
  shareBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255, 255, 255, 0.2)', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 24, gap: 8 },
  shareBtnText: { color: '#fff', fontFamily: 'Kanit_700Bold', fontSize: 14 },

  leaveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffe5e5', paddingVertical: 16, borderRadius: 16, gap: 8 },
  leaveBtnText: { color: '#666', fontFamily: 'Kanit_700Bold', fontSize: 14 },

  // Modal styling
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContainer: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, minHeight: 400 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  modalTitle: { fontSize: 18, fontFamily: 'Kanit_700Bold' },
  uploadImageBtn: { marginTop: 10, backgroundColor: '#ffe5f0', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  uploadImageText: { color: '#e6007e', fontSize: 12, fontFamily: 'Kanit_700Bold' },
  emojiRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  emojiBtn: { padding: 10, backgroundColor: '#f5f5f5', borderRadius: 12 },
  label: { fontSize: 12, fontFamily: 'Kanit_700Bold', marginBottom: 8, color: '#333' },
  inputBox: { borderWidth: 1, borderColor: '#eee', borderRadius: 12, padding: 16, fontFamily: 'Kanit_400Regular', marginBottom: 20 },
  saveBtn: { backgroundColor: '#1a1a1a', paddingVertical: 16, borderRadius: 16, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontFamily: 'Kanit_700Bold', fontSize: 16 }
});
