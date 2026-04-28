import {
  StyleSheet,
  Text,
  View,
  SectionList,
  ActivityIndicator,
  TouchableOpacity,
  Platform,
  Alert,
} from 'react-native';
import React, { useState, useCallback } from 'react';
import { supabase } from '../../service/supabase';
import { useAuth } from '../../context/AuthContext';
import { Ionicons, Feather } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import type { PurchasedItem, Session, SectionData } from '../../types';
import PriceCompareModal from '../price-compare-modal';


export default function History() {
  const { profile } = useAuth();
  const [sections, setSections] = useState<SectionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedSessions, setExpandedSessions] = useState<Set<string>>(new Set());
  const [selectedItem, setSelectedItem] = useState<PurchasedItem | null>(null);
  const [priceModalVisible, setPriceModalVisible] = useState(false);

  useFocusEffect(
    useCallback(() => {
      fetchHistory();
    }, [profile?.family_id])
  );

  const fetchHistory = async () => {
    if (!profile?.family_id) return;
    setLoading(true);

    // ดึง items ที่ purchased=true แบบง่ายที่สุด (ไม่ join)
    const { data: allPurchased, error: itemsError } = await supabase
      .from('shopping_items')
      .select('*')
      .eq('family_id', profile.family_id)
      .eq('purchased', true)
      .order('purchased_at', { ascending: false });

    if (itemsError) {
      console.log('items error:', itemsError.message);
      Alert.alert('ดึงรายการไม่ได้', itemsError.message);
    }

    // ดึง sessions ที่จบแล้ว
    const { data: sessionsData, error: sessErr } = await supabase
      .from('shopping_sessions')
      .select('*')
      .eq('family_id', profile.family_id)
      .eq('is_active', false)
      .order('started_at', { ascending: false });

    if (sessErr) {
      console.log('sessions error:', sessErr.message);
    }

    // ดึงชื่อผู้ซื้อแยก (จาก purchased_by ที่ unique)
    const buyerIds = [...new Set((allPurchased || []).map((i: any) => i.purchased_by).filter(Boolean))];
    let buyerMap: Record<string, string> = {};
    if (buyerIds.length > 0) {
      const { data: buyers } = await supabase
        .from('user_profiles')
        .select('id, full_name, email')
        .in('id', buyerIds);
      (buyers || []).forEach((b: any) => {
        buyerMap[b.id] = b.full_name || b.email?.split('@')[0] || 'สมาชิก';
      });
    }

    // แปลง items ให้มี buyer name
    const items: PurchasedItem[] = (allPurchased || []).map((i: any) => ({
      ...i,
      user_profiles: i.purchased_by ? {
        full_name: buyerMap[i.purchased_by] || null,
        email: '',
        avatar_url: null,
      } : null,
    }));

    const sessions = (sessionsData || []);

    // Group items — ใช้ session_id ถ้ามี ถ้าไม่มีให้ match จาก time window
    const itemsBySession = new Map<string, PurchasedItem[]>();
    const legacyItems: PurchasedItem[] = [];

    items.forEach(item => {
      if (item.session_id) {
        // มี session_id โดยตรง
        if (!itemsBySession.has(item.session_id)) {
          itemsBySession.set(item.session_id, []);
        }
        itemsBySession.get(item.session_id)!.push(item);
      } else {
        // ไม่มี session_id → ลอง match จาก time window (purchased_at อยู่ระหว่าง started_at กับ ended_at)
        const purchasedAt = new Date(item.purchased_at).getTime();
        const matched = sessions.find(s => {
          const start = new Date(s.started_at).getTime();
          const end = s.ended_at ? new Date(s.ended_at).getTime() : Date.now();
          return purchasedAt >= start && purchasedAt <= end;
        });

        if (matched) {
          if (!itemsBySession.has(matched.id)) {
            itemsBySession.set(matched.id, []);
          }
          itemsBySession.get(matched.id)!.push(item);
        } else {
          legacyItems.push(item);
        }
      }
    });

    const built: SectionData[] = [];

    // แสดงทุก session ที่จบแล้ว
    sessions.forEach(session => {
      const sessionItems = itemsBySession.get(session.id) || [];
      // ถ้าว่าง ใส่ sentinel เพื่อให้ SectionList render placeholder
      const data = sessionItems.length > 0
        ? sessionItems
        : [{ __empty: true, id: `empty-${session.id}` } as any];
      built.push({ session: session as Session, data });
    });

    // Legacy items ที่ไม่ match session ใดเลย
    if (legacyItems.length > 0) {
      const oldestDate = legacyItems[legacyItems.length - 1]?.purchased_at || new Date().toISOString();
      built.push({
        session: {
          id: 'legacy',
          name: 'รายการก่อนหน้า',
          started_at: oldestDate,
          ended_at: null,
          planned_date: null,
          is_active: false,
        },
        data: legacyItems,
      });
    }


    // Auto-expand first section
    if (built.length > 0) {
      setExpandedSessions(new Set([built[0].session.id]));
    }

    setSections(built);
    setLoading(false);
  };


  const toggleSession = (sessionId: string) => {
    setExpandedSessions(prev => {
      const next = new Set(prev);
      next.has(sessionId) ? next.delete(sessionId) : next.add(sessionId);
      return next;
    });
  };

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString('th-TH', {
      day: 'numeric', month: 'short', year: 'numeric',
    });

  const formatShortDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString('th-TH', {
      day: 'numeric', month: 'short',
    });

  const renderSectionHeader = ({ section }: { section: SectionData & { key: string } }) => {
    const s = section.session;
    const isExpanded = expandedSessions.has(s.id);
    // ไม่นับ sentinel item (__empty)
    const count = section.data.filter((d: any) => !d.__empty).length;

    return (
      <TouchableOpacity
        style={styles.sessionHeader}
        onPress={() => toggleSession(s.id)}
        activeOpacity={0.8}
      >
        <View style={styles.sessionIconBox}>
          <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
        </View>
        <View style={styles.sessionHeaderText}>
          <Text style={styles.sessionName} numberOfLines={1}>{s.name}</Text>
          <Text style={styles.sessionMeta}>
            {formatDate(s.started_at)}
            {s.ended_at ? ` → ${formatDate(s.ended_at)}` : ''}
          </Text>
          {s.planned_date && (
            <Text style={styles.sessionPlanned}>📅 วางแผน: {s.planned_date}</Text>
          )}
          <Text style={styles.sessionCount}>{count} รายการที่ซื้อแล้ว</Text>
        </View>
        <Feather name={isExpanded ? 'chevron-up' : 'chevron-down'} size={18} color="#ccc" />
      </TouchableOpacity>
    );
  };

  const renderItem = ({ item, section }: { item: PurchasedItem; section: SectionData }) => {
    if (!expandedSessions.has(section.session.id)) return null;

    // Placeholder เมื่อ session ว่าง
    if ((item as any).__empty) {
      return (
        <View style={styles.emptySessionCard}>
          <Text style={styles.emptySessionText}>รอบนี้ไม่มีรายการที่ซื้อ</Text>
        </View>
      );
    }

    const buyer =
      item.user_profiles?.full_name ||
      (item.user_profiles?.email ? item.user_profiles.email.split('@')[0] : null) ||
      'บางคน';

    const openPriceModal = () => {
      setSelectedItem(item);
      setPriceModalVisible(true);
    };

    return (
      <TouchableOpacity style={styles.itemCard} onPress={openPriceModal} activeOpacity={0.75}>
        <Ionicons name="checkmark-circle-outline" size={20} color="#d0d0d0" style={{ marginRight: 10, marginTop: 2 }} />
        <View style={styles.itemContent}>
          <Text style={styles.itemName}>{item.name}{item.quantity ? ` (${item.quantity})` : ''}</Text>
          <Text style={styles.itemSub}>
            ซื้อโดย {buyer} • {formatShortDate(item.purchased_at)}
          </Text>
          {item.planned_date ? (
            <Text style={styles.itemPlanned}>📅 {item.planned_date}</Text>
          ) : null}
        </View>
        <View style={styles.priceBadgeCol}>
          {(item as any).price != null ? (
            <View style={styles.priceBadge}>
              <Text style={styles.priceBadgeText}>฿{((item as any).price as number).toFixed(0)}</Text>
            </View>
          ) : (
            <Feather name="chevron-right" size={14} color="#ddd" />
          )}
        </View>
      </TouchableOpacity>
    );
  };


  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>บันทึกการซื้อ</Text>
        <Text style={styles.title}>ประวัติการซื้อ</Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#ff80b7" style={{ marginTop: 30 }} />
      ) : sections.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyEmoji}>📦</Text>
          <Text style={styles.emptyTitle}>ยังไม่มีประวัติ</Text>
          <Text style={styles.emptySubtitle}>
            เมื่อกด "จบรอบ" ข้อมูลจะปรากฏที่นี่
          </Text>
        </View>
      ) : (
        <SectionList
          sections={sections.map(s => ({ ...s, key: s.session.id }))}
          keyExtractor={item => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContainer}
          stickySectionHeadersEnabled={false}
          renderSectionHeader={renderSectionHeader as any}
          renderItem={renderItem as any}
          SectionSeparatorComponent={() => <View style={{ height: 10 }} />}
          ItemSeparatorComponent={() => <View style={{ height: 2 }} />}
        />
      )}

      <PriceCompareModal
        visible={priceModalVisible}
        item={selectedItem}
        onClose={() => { setPriceModalVisible(false); setSelectedItem(null); }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF9F6',
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  header: {
    marginBottom: 20,
  },
  eyebrow: {
    fontSize: 10,
    fontFamily: 'Kanit_700Bold',
    color: '#A0A0A0',
    letterSpacing: 1.5,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Kanit_700Bold',
    color: '#1a1a1a',
    lineHeight: 32,
    marginTop: 5,
  },
  listContainer: {
    paddingBottom: 40,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 60,
  },
  emptyEmoji: {
    fontSize: 52,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: 'Kanit_700Bold',
    color: '#333',
  },
  emptySubtitle: {
    fontSize: 13,
    fontFamily: 'Kanit_400Regular',
    color: '#aaa',
    marginTop: 6,
    textAlign: 'center',
  },
  // Session Header
  sessionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
    borderLeftWidth: 4,
    borderLeftColor: '#4CAF50',
  },
  sessionIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#f0fff4',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  sessionHeaderText: {
    flex: 1,
  },
  sessionName: {
    fontSize: 14,
    fontFamily: 'Kanit_700Bold',
    color: '#1a1a1a',
  },
  sessionMeta: {
    fontSize: 11,
    fontFamily: 'Kanit_400Regular',
    color: '#999',
    marginTop: 2,
  },
  sessionPlanned: {
    fontSize: 11,
    fontFamily: 'Kanit_400Regular',
    color: '#e6007e',
    marginTop: 2,
  },
  sessionCount: {
    fontSize: 11,
    fontFamily: 'Kanit_500Medium',
    color: '#bbb',
    marginTop: 2,
  },
  // Items
  itemCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fafafa',
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginLeft: 16,
    borderRadius: 12,
    borderLeftWidth: 2,
    borderLeftColor: '#eee',
  },
  itemContent: {
    flex: 1,
  },
  itemName: {
    fontSize: 14,
    fontFamily: 'Kanit_500Medium',
    color: '#aaa',
    textDecorationLine: 'line-through',
  },
  itemSub: {
    fontSize: 11,
    fontFamily: 'Kanit_400Regular',
    color: '#bbb',
    marginTop: 2,
  },
  itemPlanned: {
    fontSize: 11,
    fontFamily: 'Kanit_400Regular',
    color: '#dda0dd',
    marginTop: 2,
  },
  emptySessionCard: {
    marginLeft: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: '#fafafa',
    borderRadius: 12,
    borderLeftWidth: 2,
    borderLeftColor: '#eee',
  },
  emptySessionText: {
    fontSize: 13,
    fontFamily: 'Kanit_400Regular',
    color: '#ccc',
    fontStyle: 'italic',
  },
  priceBadgeCol: {
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingLeft: 8,
  },
  priceBadge: {
    backgroundColor: '#fff0f8',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#ffc0d9',
  },
  priceBadgeText: {
    fontSize: 12,
    fontFamily: 'Kanit_700Bold',
    color: '#e6007e',
  },
});
