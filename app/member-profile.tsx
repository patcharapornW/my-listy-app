import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Modal,
  Alert,
  ActivityIndicator,
  Image,
  Share,
  ScrollView,
  Animated,
} from 'react-native';
import React, { useEffect, useState, useRef } from 'react';
import { supabase } from '../service/supabase';
import { useAuth } from '../context/AuthContext';
import { Ionicons, Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import type { Member as MemberProfile, MemberProfileModalProps } from '../types';

export default function MemberProfileModal({ visible, memberId, familyCode, onClose }: MemberProfileModalProps) {
  const { profile } = useAuth();
  const [member, setMember] = useState<MemberProfile | null>(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [itemCount, setItemCount] = useState(0);
  const [purchaseCount, setPurchaseCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const heartScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (visible && memberId) {
      fetchMemberData(memberId);
    }
  }, [visible, memberId]);

  const fetchMemberData = async (id: string) => {
    setLoading(true);

    // Fetch member profile
    const { data: memData } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', id)
      .single();

    if (memData) setMember(memData);

    // Check if favorited
    const { data: favData } = await supabase
      .from('user_favorites')
      .select('id')
      .eq('user_id', profile?.id)
      .eq('favorite_user_id', id)
      .maybeSingle();

    setIsFavorite(!!favData);

    // Fetch stats
    if (profile?.family_id) {
      const { count: addedCount } = await supabase
        .from('shopping_items')
        .select('*', { count: 'exact', head: true })
        .eq('added_by', id)
        .eq('family_id', profile.family_id);

      const { count: boughtCount } = await supabase
        .from('shopping_items')
        .select('*', { count: 'exact', head: true })
        .eq('purchased_by', id)
        .eq('family_id', profile.family_id)
        .eq('purchased', true);

      setItemCount(addedCount || 0);
      setPurchaseCount(boughtCount || 0);
    }

    setLoading(false);
  };

  const toggleFavorite = async () => {
    if (!profile || !memberId) return;

    // Heart bounce animation
    Animated.sequence([
      Animated.spring(heartScale, { toValue: 1.4, useNativeDriver: true }),
      Animated.spring(heartScale, { toValue: 1, useNativeDriver: true }),
    ]).start();

    if (isFavorite) {
      await supabase
        .from('user_favorites')
        .delete()
        .eq('user_id', profile.id)
        .eq('favorite_user_id', memberId);
      setIsFavorite(false);
    } else {
      await supabase.from('user_favorites').insert({
        user_id: profile.id,
        favorite_user_id: memberId,
      });
      setIsFavorite(true);
    }
  };

  const handleInvite = async () => {
    try {
      await Share.share({
        message: `สวัสดี! มาร่วมซื้อของเข้าบ้านกันใน Family Buy App นะ!\nรหัสเชิญ: ${familyCode}\nดาวน์โหลดแล้วกรอกรหัสนี้ได้เลย 🛒`,
      });
    } catch (e: any) {
      Alert.alert('ข้อผิดพลาด', e.message);
    }
  };

  const renderAvatar = (avatarUrl: string | null, size: number = 80) => {
    if (!avatarUrl) {
      return (
        <View style={[styles.avatarPlaceholder, { width: size, height: size, borderRadius: size / 2 }]}>
          <Text style={{ fontSize: size / 2 }}>🐶</Text>
        </View>
      );
    }
    if (avatarUrl.length < 10 && !avatarUrl.startsWith('http')) {
      return (
        <View style={[styles.avatarPlaceholder, { width: size, height: size, borderRadius: size / 2 }]}>
          <Text style={{ fontSize: size / 2 }}>{avatarUrl}</Text>
        </View>
      );
    }
    return (
      <Image
        source={{ uri: avatarUrl }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
      />
    );
  };

  const isOwnProfile = memberId === profile?.id;

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <TouchableOpacity style={styles.backdropTouchable} activeOpacity={1} onPress={onClose} />
        <View style={styles.sheet}>
          {/* Handle Bar */}
          <View style={styles.handleBar} />

          {/* Close */}
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Ionicons name="close" size={22} color="#999" />
          </TouchableOpacity>

          {loading ? (
            <ActivityIndicator size="large" color="#e6007e" style={{ marginTop: 60 }} />
          ) : (
            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Avatar & Name */}
              <View style={styles.profileHeader}>
                <View style={styles.avatarRing}>
                  {renderAvatar(member?.avatar_url || null, 90)}
                </View>
                <Text style={styles.memberName}>
                  {member?.full_name || member?.email?.split('@')[0] || 'สมาชิก'}
                </Text>
                <Text style={styles.memberEmail}>{member?.email}</Text>

                {isOwnProfile && (
                  <View style={styles.selfBadge}>
                    <Text style={styles.selfBadgeText}>นี่คือโปรไฟล์ของคุณ</Text>
                  </View>
                )}
              </View>

              {/* Stats Cards */}
              <View style={styles.statsRow}>
                <View style={styles.statCard}>
                  <MaterialCommunityIcons name="cart-plus" size={22} color="#e6007e" />
                  <Text style={styles.statNumber}>{itemCount}</Text>
                  <Text style={styles.statLabel}>รายการที่เพิ่ม</Text>
                </View>
                <View style={styles.statCard}>
                  <MaterialCommunityIcons name="check-circle" size={22} color="#4CAF50" />
                  <Text style={styles.statNumber}>{purchaseCount}</Text>
                  <Text style={styles.statLabel}>ครั้งที่ซื้อ</Text>
                </View>
                <View style={styles.statCard}>
                  <MaterialCommunityIcons name="heart" size={22} color={isFavorite ? '#e6007e' : '#ccc'} />
                  <Text style={styles.statNumber}>{isFavorite ? '❤️' : '🤍'}</Text>
                  <Text style={styles.statLabel}>ถูกใจ</Text>
                </View>
              </View>

              {/* Action Buttons (only for other members) */}
              {!isOwnProfile && (
                <View style={styles.actionsContainer}>
                  {/* Favorite Button */}
                  <TouchableOpacity
                    style={[styles.actionBtn, isFavorite && styles.actionBtnActive]}
                    onPress={toggleFavorite}
                    activeOpacity={0.8}
                  >
                    <Animated.View style={{ transform: [{ scale: heartScale }] }}>
                      <Ionicons
                        name={isFavorite ? 'heart' : 'heart-outline'}
                        size={22}
                        color={isFavorite ? '#fff' : '#e6007e'}
                      />
                    </Animated.View>
                    <Text style={[styles.actionBtnText, isFavorite && styles.actionBtnTextActive]}>
                      {isFavorite ? 'ถูกใจแล้ว ❤️' : 'ถูกใจ'}
                    </Text>
                  </TouchableOpacity>

                  {/* Invite Button */}
                  <TouchableOpacity
                    style={styles.inviteBtn}
                    onPress={handleInvite}
                    activeOpacity={0.8}
                  >
                    <Feather name="send" size={20} color="#fff" />
                    <Text style={styles.inviteBtnText}>เชิญเข้าครอบครัว</Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Favorite hint */}
              {!isOwnProfile && (
                <Text style={styles.hintText}>
                  💡 เพิ่มเป็นถูกใจ เพื่อเชิญเข้าครอบครัวใหม่ได้ง่ายในภายหลัง
                </Text>
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  backdropTouchable: {
    flex: 1,
  },
  sheet: {
    backgroundColor: '#FAF9F6',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingBottom: 40,
    minHeight: 480,
  },
  handleBar: {
    width: 40,
    height: 4,
    backgroundColor: '#ddd',
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 8,
  },
  closeBtn: {
    position: 'absolute',
    top: 20,
    right: 20,
    padding: 6,
    backgroundColor: '#f0f0f0',
    borderRadius: 20,
  },
  profileHeader: {
    alignItems: 'center',
    paddingTop: 20,
    paddingBottom: 24,
  },
  avatarRing: {
    padding: 4,
    borderRadius: 55,
    borderWidth: 3,
    borderColor: '#e6007e',
    marginBottom: 14,
    shadowColor: '#e6007e',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  avatarPlaceholder: {
    backgroundColor: '#ffe5f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberName: {
    fontSize: 22,
    fontFamily: 'Kanit_700Bold',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  memberEmail: {
    fontSize: 13,
    fontFamily: 'Kanit_400Regular',
    color: '#999',
  },
  selfBadge: {
    marginTop: 10,
    backgroundColor: '#ffe5f0',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
  },
  selfBadgeText: {
    color: '#e6007e',
    fontSize: 12,
    fontFamily: 'Kanit_700Bold',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  statNumber: {
    fontSize: 20,
    fontFamily: 'Kanit_700Bold',
    color: '#1a1a1a',
  },
  statLabel: {
    fontSize: 10,
    fontFamily: 'Kanit_400Regular',
    color: '#999',
    textAlign: 'center',
  },
  actionsContainer: {
    gap: 12,
    marginBottom: 16,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#e6007e',
    backgroundColor: '#fff',
  },
  actionBtnActive: {
    backgroundColor: '#e6007e',
    borderColor: '#e6007e',
  },
  actionBtnText: {
    fontSize: 16,
    fontFamily: 'Kanit_700Bold',
    color: '#e6007e',
  },
  actionBtnTextActive: {
    color: '#fff',
  },
  inviteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    borderRadius: 20,
    backgroundColor: '#1a1a1a',
  },
  inviteBtnText: {
    fontSize: 16,
    fontFamily: 'Kanit_700Bold',
    color: '#fff',
  },
  hintText: {
    fontSize: 12,
    fontFamily: 'Kanit_400Regular',
    color: '#aaa',
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 10,
  },
});
