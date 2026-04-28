// types.tsx — รวม TypeScript types ทั้งหมดของ Family Buy App

// ข้อมูลสมาชิก (ใช้ใน familysetting, index, member-profile)
export type Member = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  email: string | null;
  created_at?: string;
};

// รายการสินค้าในลิสต์ (ใช้ใน index)
export type Item = {
  id: string;
  name: string;
  quantity: string | null;
  added_by: string | null;
  purchased_by: string | null;
  purchased_at: string | null;
  session_id: string | null;
};

// รายการสินค้าที่ซื้อแล้ว พร้อมข้อมูลผู้ซื้อ (ใช้ใน history)
export type PurchasedItem = {
  id: string;
  name: string;
  quantity: string | null;
  category: string | null;
  note: string | null;
  price: number | null;
  purchased_at: string;
  purchased_by: string | null;
  session_id: string | null;
  planned_date: string | null;
  user_profiles: {
    full_name: string | null;
    email: string;
    avatar_url: string | null;
  } | null;
};

// รอบการซื้อของ (ใช้ใน index, history, additem)
export type Session = {
  id: string;
  name: string;
  started_at: string;
  ended_at?: string | null;
  planned_date?: string | null;
  is_active: boolean;
};

// กลุ่มข้อมูลประวัติแต่ละรอบ (ใช้ใน history)
export type SectionData = {
  session: Session;
  data: PurchasedItem[];
};

// Props ของ MemberProfileModal (ใช้ใน member-profile, index, familysetting)
export type MemberProfileModalProps = {
  visible: boolean;
  memberId: string | null;
  familyCode: string;
  onClose: () => void;
};
