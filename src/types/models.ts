// PROJE.md Bölüm 5 — Firestore veri modeli. functions/src/models.ts ile AYNI tutulmalı.
import type { Timestamp } from 'firebase/firestore';

export type WithId<T> = T & { id: string };

// users/{uid}
export type UserRole = 'student' | 'admin';
export type UserStatus = 'active' | 'suspended';
export interface UserDoc {
  name: string;
  email: string;
  phone: string; // E.164: "+905321234567"
  photoURL: string | null;
  role: UserRole;
  status: UserStatus;
  inviteCode: string | null;
  pushTokens: string[];
  orderCount: number;
  noShowCount: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  notifPrefs?: NotifPrefs; // yoksa varsayılanlar
  announceAs?: string; // yöneticinin duyurularda görünen adı
  lastDebtReminderAt?: Timestamp | null;
}

/** Bildirim tercihleri. Varsayılan: duyurular açık, kantin açıldı açık, kantin kapandı kapalı. */
export interface NotifPrefs {
  announcements?: boolean;
  shopOpened?: boolean;
  shopClosed?: boolean;
}

// invites/{code}
export type InviteStatus = 'active' | 'used' | 'revoked'; // süresi dolmuşluk expiresAt'ten hesaplanır
export interface InviteDoc {
  code: string;
  label: string;
  status: InviteStatus;
  createdBy: string;
  createdByName: string;
  createdAt: Timestamp;
  expiresAt: Timestamp;
  usedBy: string | null;
  usedByName: string | null;
  usedAt: Timestamp | null;
  revokedAt: Timestamp | null;
}

// categories/{id}
export interface CategoryDoc {
  name: string;
  order: number;
  imageUrl: string | null;
  placeholderIcon: string;
  morning?: boolean; // sabah kategorisi: 18:00-03:00 arası menüde sona geçer
  updatedAt: Timestamp;
}

// products/{id}
export interface Variant {
  id: string;
  name: string;
  price: number;
  available: boolean;
}
export interface ProductDoc {
  categoryId: string;
  name: string;
  order: number;
  imageUrl: string | null;
  typicalPrepMin: number | null;
  available: boolean;
  variants: Variant[];
  updatedAt: Timestamp;
}

// settings/shop
export type BusyLevel = 'calm' | 'normal' | 'busy';
export interface ShopSettings {
  isOpen: boolean;
  prayerBreak?: boolean; // namaz arası: kantin açık ama yeni sipariş alınmaz (eski dokümanda yok = false)
  teaReady?: boolean; // çay demlendi mi (sadece bilgi)
  minAppVersion?: string; // bundan eski uygulamalar sipariş veremez, güncelleme ekranı görür (ör. "1.1.0")
  ordersPaused?: boolean; // kantin açık ama sipariş alınmıyor
  busyLevel: BusyLevel;
  maxActiveOrders: number;
  updatedAt: Timestamp;
  updatedBy: string;
}

// orders/{orderId}
export type OrderStatus = 'pending' | 'preparing' | 'ready' | 'delivered' | 'no_show' | 'cancelled' | 'rejected';
export interface OrderItem {
  productId: string;
  productName: string;
  variantId: string;
  variantName: string;
  displayName?: string; // siparişte görünen ad ("Sucuklu Yumurta"); 1.1 öncesi siparişlerde yok
  categoryId?: string; // 1.2 öncesi siparişlerde yok
  unitPrice: number;
  qty: number;
  note: string | null;
}
export interface OrderDoc {
  orderNo: number;
  userId: string;
  userName: string;
  userPhone: string | null;
  items: OrderItem[];
  note: string | null;
  total: number;
  status: OrderStatus;
  queuePos: number;
  etaMinutes: number | null;
  etaAt: Timestamp | null;
  rejectReason: string | null;
  cancelledBy: 'user' | null;
  createdAt: Timestamp;
  acceptedAt: Timestamp | null;
  readyAt: Timestamp | null;
  closedAt: Timestamp | null;
  updatedAt: Timestamp;
  unreadForUser: number;
  unreadForAdmin: number;
  lastMessageAt: Timestamp | null;
  statsApplied: boolean;
}

// orders/{orderId}/messages/{messageId}
export interface MessageDoc {
  senderId: string;
  senderRole: 'user' | 'admin';
  text: string;
  createdAt: Timestamp;
}

// queue/current
export interface QueueDoc {
  ids: string[];
  updatedAt: Timestamp;
}

// stockItems/{id} — kantinci isteğiyle sade: birim/miktar yok, 0-100 doluluk + katlanabilir grup
export type StockGroup = 'ekmek' | 'et' | 'kahvaltilik' | 'sebze' | 'donuk' | 'diger';
export interface StockItemDoc {
  name: string;
  group: StockGroup;
  level: number; // 0-100 (%20 altı kırmızı + Alınacaklar, %20-50 turuncu, %50 üstü yeşil)
  order: number;
  updatedAt: Timestamp;
  updatedBy: string;
}

// dailyStats/{YYYY-MM-DD}
export interface DailyStats {
  date: string;
  delivered: number;
  noShow: number;
  cancelled: number;
  rejected: number;
  revenue: number;
  prepMinutesSum: number;
  prepCount: number;
  byProduct: Record<string, { name: string; qty: number; revenue: number }>;
  byHour: Record<string, number>;
  byHourRevenue?: Record<string, number>; // 1.2
  byItem?: Record<string, { name: string; productId: string; qty: number; revenue: number }>; // 1.2: çeşit düzeyi
  byCategory?: Record<string, { name: string; qty: number; revenue: number }>; // 1.2
}

// userStats/{uid}/months/{YYYY-MM} — öğrencinin aylık özeti (sunucu yazar)
export interface UserMonthStats {
  month: string;
  spent: number;
  count: number;
  itemNames: Record<string, string>;
  catNames: Record<string, string>;
  days: Record<string, { spent: number; count: number; items: Record<string, number>; cats: Record<string, number> }>;
}

// announcements/{id}
export interface AnnouncementDoc {
  text: string;
  senderName: string;
  senderUid: string;
  pushed: boolean;
  createdAt: Timestamp;
  /** Kalp sayısı (sunucu sayar; kimin attığı tutulmaz/gösterilmez) */
  heartCount?: number;
}

// announcements/{id}/hearts/{uid} — kişi başı bir kalp
export interface HeartDoc {
  uid: string;
  announcementId: string;
  createdAt: Timestamp;
}

// users/{uid}/inbox/{id} — kişiye özel (borç hatırlatması)
export interface InboxDoc {
  kind: 'debt';
  text: string;
  senderName: string;
  createdAt: Timestamp;
}
