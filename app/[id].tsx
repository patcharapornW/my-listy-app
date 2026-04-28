import { 
  StyleSheet, 
  Text, 
  View, 
  TextInput, 
  TouchableOpacity, 
  KeyboardAvoidingView, 
  Platform,
  Alert,
  ActivityIndicator,
  Modal,
  ScrollView
} from 'react-native';
import React, { useState, useEffect } from 'react';
import { supabase } from '../service/supabase';
import { useAuth } from '../context/AuthContext';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons, Feather } from '@expo/vector-icons';

type HistoryItem = {
  id: string;
  price: number;
  purchased_at: string | null;
  created_at: string;
};

export default function EditItem() {
  const { id } = useLocalSearchParams();
  const { profile } = useAuth();
  
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Price History Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [priceHistory, setPriceHistory] = useState<HistoryItem[]>([]);

  useEffect(() => {
    const fetchItem = async () => {
      if (!id) return;
      
      const { data, error } = await supabase
        .from('shopping_items')
        .select('*')
        .eq('id', id)
        .single();
        
      if (error) {
        Alert.alert("ข้อผิดพลาด", "ไม่สามารถโหลดรายละเอียดรายการได้");
        router.back();
      } else if (data) {
        setName(data.name || "");
        setQuantity(data.quantity || "");
        setPrice(data.price ? data.price.toString() : "");
        setNote(data.note || "");
      }
      setLoading(false);
    };

    fetchItem();
  }, [id]);

  const handleSave = async () => {
    if (!name) {
      Alert.alert("ข้อผิดพลาด", "กรุณากรอกชื่อรายการ");
      return;
    }

    setSaving(true);
    const priceNum = price ? parseFloat(price) : null;
    
    const { error } = await supabase
      .from('shopping_items')
      .update({
        name,
        quantity,
        note,
        price: priceNum
      })
      .eq('id', id);

    setSaving(false);

    if (error) {
      Alert.alert("ข้อผิดพลาด", "ไม่สามารถอัปเดตรายการได้");
    } else {
      router.back();
    }
  };
  
  const handleDelete = async () => {
    Alert.alert(
      "ลบรายการ",
      "คุณแน่ใจหรือไม่ว่าต้องการลบรายการนี้?",
      [
        { text: "ยกเลิก", style: "cancel" },
        { 
          text: "ลบ", 
          style: "destructive",
          onPress: async () => {
             await supabase.from('shopping_items').delete().eq('id', id);
             router.back();
          }
        }
      ]
    );
  };

  const openPriceHistory = async () => {
     setModalVisible(true);
     setLoadingHistory(true);
     
     if(profile?.family_id && name) {
       // Search items with exact same name to trace history
       const { data, error } = await supabase
         .from('shopping_items')
         .select('id, price, purchased_at, created_at')
         .eq('family_id', profile.family_id)
         .ilike('name', name)
         .not('price', 'is', null)
         .order('created_at', { ascending: false });
         
       if(data) {
         setPriceHistory(data);
       }
     }
     setLoadingHistory(false);
  };

  // Safe History Calculation
  let percentChange = 0;
  let isIncreased = false;
  let insightText = "ยังไม่มีประวัติราคาที่เพียงพอให้เปรียบเทียบ";
  
  if (priceHistory.length > 1) {
     const latest = priceHistory[0].price;
     // Compaire latest to oldest available or previous
     const previous = priceHistory[1].price;
     
     if (previous > 0) {
       const diff = latest - previous;
       percentChange = (Math.abs(diff) / previous) * 100;
       isIncreased = diff > 0;
       
       if (isIncreased) {
         insightText = `สินค้านี้มีราคาแพงขึ้น ${percentChange.toFixed(1)}% จากครั้งก่อน ควรสำรองตอนลดราคา`;
       } else if (diff < 0) {
         insightText = `สินค้านี้มีราคาถูกลง ${percentChange.toFixed(1)}% จากครั้งก่อน ถือเป็นราคาที่ดี!`;
       } else {
         insightText = "ราคาสินค้าทรงตัว ไม่มีการเปลี่ยนแปลงจากครั้งก่อน";
       }
     }
  } else if (priceHistory.length === 1) {
     insightText = "บันทึกราคาแรกของสินค้านี้แล้ว! ซื้อครั้งหน้าแวะมาเช็คประวัติได้ที่นี่";
  }

  // --- Render logic
  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#ff80b7" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={styles.header}>
        <Text style={styles.eyebrow}>แก้ไขข้อมูล</Text>
        <Text style={styles.title}>รายละเอียด</Text>
        <TouchableOpacity style={styles.closeBtn} onPress={() => router.back()}>
          <Ionicons name="close" size={24} color="#1a1a1a" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} style={styles.form}>
        <Text style={styles.label}>ชื่อรายการ</Text>
        <TextInput 
          style={styles.input}
          placeholder="สิ่งที่เราต้องการคืออะไร?"
          value={name}
          onChangeText={setName}
        />

        <View style={{flexDirection: 'row', gap: 15}}>
          <View style={{flex: 1}}>
            <Text style={styles.label}>จำนวน</Text>
            <TextInput 
              style={styles.input}
              placeholder="1 ชิ้น"
              value={quantity}
              onChangeText={setQuantity}
            />
          </View>
          <View style={{flex: 1}}>
            <Text style={styles.label}>ราคา (฿)</Text>
            <TextInput 
              style={styles.input}
              placeholder="0.00"
              value={price}
              onChangeText={setPrice}
              keyboardType="numeric"
            />
          </View>
        </View>

        <TouchableOpacity style={styles.historyBtn} onPress={openPriceHistory}>
           <Feather name="trending-up" size={18} color="#e6007e" />
           <Text style={styles.historyBtnText}>ดูประวัติและการเปรียบเทียบราคา</Text>
        </TouchableOpacity>

        <Text style={styles.label}>บันทึกเพิ่มเติม</Text>
        <TextInput 
          style={[styles.input, styles.textArea]}
          placeholder="รายละเอียด ยี่ห้อ..."
          value={note}
          onChangeText={setNote}
          multiline
          numberOfLines={3}
        />
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
          <Ionicons name="trash-outline" size={20} color="#ff3333" />
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name="checkmark" size={20} color="#fff" />
              <Text style={styles.saveBtnText}>บันทึกรายการ</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* PRICE HISTORY MODAL */}
      <Modal visible={modalVisible} transparent animationType="slide">
         <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
               {/* Modal Handlebar */}
               <View style={styles.modalHandle} />
               
               {/* Modal Header */}
               <View style={styles.modalHeaderRow}>
                 <View>
                   <Text style={styles.modalTitle}>{name || "ชื่อสินค้า"}</Text>
                   <Text style={styles.modalSub}>Price tracking history</Text>
                 </View>
                 <TouchableOpacity onPress={() => setModalVisible(false)}>
                   <Ionicons name="close" size={24} color="#999" />
                 </TouchableOpacity>
               </View>

               {/* History List */}
               <ScrollView style={styles.historyScroll}>
                 {loadingHistory ? (
                   <ActivityIndicator size="large" color="#e6007e" style={{marginTop: 50}}/>
                 ) : priceHistory.length === 0 ? (
                   <Text style={styles.emptyHistory}>ยังไม่มีประวัติราคาสินค้านี้</Text>
                 ) : (
                   priceHistory.map((hist, index) => {
                     const dateStr = new Date(hist.purchased_at || hist.created_at).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'});
                     
                     // Trend calculation against the previous timeline node
                     const prevHist = priceHistory[index+1];
                     let trendIcon: "minus" | "arrow-up-right" | "arrow-down-right" = "minus";
                     let trendColor = "#999";
                     let bgTrend = "#f5f5f5";
                     let rotate = '0deg';
                     
                     if (prevHist) {
                       if (hist.price > prevHist.price) {
                         trendIcon = "arrow-up-right";
                         trendColor = "#e6007e"; // Pink = price increased (bad)
                         bgTrend = "#ffe5f0";
                       } else if (hist.price < prevHist.price) {
                         trendIcon = "arrow-down-right";
                         trendColor = "#000"; // Black = price decreased (good)
                         bgTrend = "#e5e5e5";
                       }
                     }

                     return (
                      <View key={hist.id} style={styles.historyItemCard}>
                         <View style={{flex: 1}}>
                            <Text style={styles.histLabel}>PURCHASE DATE</Text>
                            <Text style={styles.histDate}>{dateStr}</Text>
                         </View>
                         <View style={{marginRight: 20}}>
                            <Text style={styles.histLabel}>AMOUNT</Text>
                            <Text style={styles.histPrice}>฿{hist.price.toLocaleString()}</Text>
                         </View>
                         <View style={[styles.trendBox, {backgroundColor: bgTrend}]}>
                            <Feather name={trendIcon} size={20} color={trendColor} />
                         </View>
                      </View>
                     );
                   })
                 )}
               </ScrollView>

               {/* Shopping Insight Banner */}
               {!loadingHistory && priceHistory.length > 0 && (
                 <View style={styles.insightBanner}>
                   <View style={styles.insightHeader}>
                      <Feather name="activity" size={16} color="#e6007e" />
                      <Text style={styles.insightTitle}>Shopping Insight</Text>
                   </View>
                   <Text style={styles.insightBody}>
                     {insightText}
                   </Text>
                 </View>
               )}

               <TouchableOpacity style={styles.gotItBtn} onPress={() => setModalVisible(false)}>
                 <Text style={styles.gotItText}>Got it</Text>
               </TouchableOpacity>

            </View>
         </View>
      </Modal>

    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF9F6',
    paddingTop: 60,
  },
  header: {
    paddingHorizontal: 24,
    marginBottom: 20,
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
    right: 24,
    top: 5,
    padding: 5,
  },
  form: {
    flex: 1,
    paddingHorizontal: 24,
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
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  historyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff3f8',
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#ffe5f0',
    gap: 8,
  },
  historyBtnText: {
    color: '#e6007e',
    fontFamily: 'Kanit_700Bold',
    fontSize: 14,
  },
  footer: {
    flexDirection: 'row',
    gap: 16,
    paddingHorizontal: 24,
    paddingBottom: 30,
    paddingTop: 10,
  },
  deleteBtn: {
    backgroundColor: '#ffe5e5',
    width: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 30,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 6,
  },
  saveBtnText: {
    color: '#fff',
    fontFamily: 'Kanit_700Bold',
    fontSize: 16,
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 24,
    minHeight: '75%',
    maxHeight: '90%',
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#e0e0e0',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 30,
  },
  modalTitle: {
    fontSize: 22,
    fontFamily: 'Kanit_700Bold',
    color: '#1a1a1a',
  },
  modalSub: {
    fontSize: 12,
    fontFamily: 'Kanit_400Regular',
    color: '#888',
    marginTop: 2,
  },
  historyScroll: {
    marginBottom: 20,
  },
  historyItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fafafa',
    padding: 16,
    borderRadius: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  histLabel: {
    fontSize: 10,
    fontFamily: 'Kanit_700Bold',
    color: '#aaa',
    letterSpacing: 1,
    marginBottom: 4,
  },
  histDate: {
    fontSize: 16,
    fontFamily: 'Kanit_700Bold',
    color: '#1a1a1a',
  },
  histPrice: {
    fontSize: 16,
    fontFamily: 'Kanit_700Bold',
    color: '#1a1a1a',
  },
  trendBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyHistory: {
    textAlign: 'center',
    fontFamily: 'Kanit_400Regular',
    color: '#999',
    marginTop: 30,
  },
  insightBanner: {
    backgroundColor: '#fff3f8',
    padding: 16,
    borderRadius: 16,
    marginBottom: 20,
  },
  insightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  insightTitle: {
    fontSize: 12,
    fontFamily: 'Kanit_700Bold',
    color: '#1a1a1a',
  },
  insightBody: {
    fontSize: 14,
    fontFamily: 'Kanit_400Regular',
    color: '#666',
    lineHeight: 20,
  },
  gotItBtn: {
    backgroundColor: '#ff80b7',
    paddingVertical: 18,
    borderRadius: 30,
    alignItems: 'center',
  },
  gotItText: {
    color: '#fff',
    fontFamily: 'Kanit_700Bold',
    fontSize: 16,
  }
});
