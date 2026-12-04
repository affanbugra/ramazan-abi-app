import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Receipt } from 'phosphor-react-native';
import { Button, EmptyState, getOrderStatusConfig, StatusPill, Toast } from '@/components/ui';
import { TabScreen } from '@/components/navigation/TabScreen';
import { useSession } from '@/features/auth/session';
import { useCart } from '@/features/cart/store';
import { NativeAdRow } from '@/features/ads/NativeAdRow';
import { useCategories, useProducts } from '@/features/menu/api';
import { categoryIcon } from '@/features/menu/icons';
import { isOpenOrder, linesForReorder, loadOlderOrders, MY_ORDERS_PAGE, useMyOrders } from '@/features/orders/api';
import { orderSummary, orderTitle } from '@/features/orders/format';
import type { CategoryDoc, OrderDoc, OrderStatus, ProductDoc, WithId } from '@/types/models';
import { addDays, businessDate, dayLabelWithWeekday } from '@/utils/businessDay';
import { formatPrice, formatTime } from '@/utils/format';
import { colors, layout, rounded, spacing, typography } from '@/theme/tokens';
import { text } from '@/theme/text';

const THUMB = 64;

/** Reklam satırı: üstten 4. siparişten sonra, sonra her 5 siparişte bir (4, 9, 14...) */
function adAfter(position: number): boolean {
  return position >= 4 && (position - 4) % 5 === 0;
}

// Geçmiş siparişte etiket yerine renkli nokta + yazı (daha sakin)
const CLOSED_DOT: Partial<Record<OrderStatus, { label: string; color: string }>> = {
  delivered: { label: 'Teslim edildi', color: colors.fresh },
  rejected: { label: 'Reddedildi', color: colors.alert },
  cancelled: { label: 'İptal ettin', color: colors.muted },
  no_show: { label: 'Gelmedin', color: colors.busy },
};

interface Thumbs {
  products: Map<string, WithId<ProductDoc>>;
  categories: Map<string, WithId<CategoryDoc>>;
}

/** Siparişin ilk ürününün güncel fotoğrafı; yoksa kategorinin fotoğrafı; o da yoksa kategori ikonu */
function OrderThumb({ order, thumbs }: { order: OrderDoc; thumbs: Thumbs }) {
  const first = order.items[0];
  const product = first ? thumbs.products.get(first.productId) : undefined;
  const category = thumbs.categories.get(product?.categoryId ?? first?.categoryId ?? '');
  const uri = product?.imageUrl ?? category?.imageUrl ?? null;
  if (uri) return <Image source={{ uri }} style={styles.thumb} contentFit="cover" transition={150} />;
  const Icon = categoryIcon(category?.placeholderIcon);
  return (
    <View style={[styles.thumb, styles.thumbPlaceholder]}>
      <Icon size={28} color={colors.teaDeep} />
    </View>
  );
}

function OrderCard({ order, thumbs, onReorder }: { order: WithId<OrderDoc>; thumbs: Thumbs; onReorder?: () => void }) {
  const open = isOpenOrder(order);
  const status = getOrderStatusConfig(order.status);
  const dot = CLOSED_DOT[order.status];
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/(student)/order/[id]', params: { id: order.id } })}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${orderTitle(order)}, ${status.label}, ${formatPrice(order.total)}`}
    >
      <OrderThumb order={order} thumbs={thumbs} />
      <View style={styles.body}>
        <View style={styles.line1}>
          <Text style={[text.displayM, styles.name]} numberOfLines={1}>
            {orderTitle(order)}
          </Text>
          {order.unreadForUser > 0 ? <View style={styles.unreadDot} accessibilityLabel="Okunmamış mesaj" /> : null}
          <Text style={styles.price}>{formatPrice(order.total)}</Text>
        </View>
        <Text style={[text.small, styles.line2]} numberOfLines={1}>
          {formatTime(order.createdAt)} · {orderSummary(order)}
        </Text>
        <View style={styles.line3}>
          {open || !dot ? (
            <StatusPill label={status.label} variant={status.variant} />
          ) : (
            <View style={styles.status}>
              <View style={[styles.statusDot, { backgroundColor: dot.color }]} />
              <Text style={styles.statusText}>{dot.label}</Text>
            </View>
          )}
          <View style={styles.flex} />
          {onReorder ? (
            <Pressable
              onPress={onReorder}
              hitSlop={6}
              style={({ pressed }) => [styles.reorder, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Tekrar sipariş ver"
            >
              <Text style={styles.reorderText}>Tekrar sipariş ver</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

/** Sipariş gününün başlığı (iş günü, 03:00): Bugün / Dün / 19 Kasım Çarşamba */
function dayHeader(order: OrderDoc): string {
  const d = businessDate(order.createdAt.toDate());
  const today = businessDate();
  if (d === today) return 'Bugün';
  if (d === addDays(today, -1)) return 'Dün';
  return dayLabelWithWeekday(d);
}

export default function OrdersScreen() {
  const session = useSession((s) => s.session);
  const uid = session.status === 'signedIn' ? session.profile.id : null;
  const { items: orders, loading, error } = useMyOrders(uid);
  const { items: products } = useProducts();
  const { items: categories } = useCategories();
  const add = useCart((s) => s.add);
  const [toast, setToast] = useState<string | null>(null);
  const [older, setOlder] = useState<WithId<OrderDoc>[]>([]);
  const [olderDone, setOlderDone] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);

  const thumbs = useMemo<Thumbs>(
    () => ({ products: new Map(products.map((p) => [p.id, p])), categories: new Map(categories.map((c) => [c.id, c])) }),
    [products, categories],
  );

  const all = [...orders, ...older.filter((o) => !orders.some((x) => x.id === o.id))];
  const open = all.filter(isOpenOrder);
  const history = all.filter((o) => !isOpenOrder(o));
  const canLoadOlder = !olderDone && orders.length >= MY_ORDERS_PAGE;

  const reorder = (order: WithId<OrderDoc>) => {
    const { lines, skipped } = linesForReorder(order, products);
    if (lines.length === 0) {
      setToast('Bu siparişteki ürünler artık yok ya da tükendi.');
      return;
    }
    lines.forEach((line) => add(line));
    if (skipped > 0) setToast(`${skipped} ürün artık yok ya da tükendi, onları ekleyemedik.`);
    router.push('/(student)/cart');
  };

  const showOlder = async () => {
    const last = all[all.length - 1];
    if (!uid || !last || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const page = await loadOlderOrders(uid, last.createdAt);
      setOlder((prev) => [...prev, ...page]);
      if (page.length < MY_ORDERS_PAGE) setOlderDone(true);
    } catch {
      setToast('Yüklenemedi. İnternet bağlantını kontrol et.');
    }
    setLoadingOlder(false);
  };

  let lastHeader = '';

  return (
    <View style={styles.flex}>
      <TabScreen title="Siparişlerim">
        <View style={styles.column}>
          {loading ? (
            <ActivityIndicator color={colors.ink} style={styles.statusArea} />
          ) : error ? (
            <Text style={[text.error, styles.statusArea]}>Siparişler yüklenemedi. İnternet bağlantını kontrol et.</Text>
          ) : orders.length === 0 ? (
            <EmptyState
              icon={<Receipt size={40} color={colors.teaDeep} />}
              title="Henüz siparişin yok"
              actionTitle="Menüye göz at"
              onAction={() => router.navigate('/(student)/(tabs)/menu')}
            />
          ) : (
            <>
              {open.length > 0 ? (
                <>
                  <Text style={styles.day}>Açık siparişler</Text>
                  {open.map((o) => (
                    <OrderCard key={o.id} order={o} thumbs={thumbs} />
                  ))}
                </>
              ) : null}
              {history.map((o, i) => {
                const header = dayHeader(o);
                const showHeader = header !== lastHeader;
                lastHeader = header;
                return (
                  <React.Fragment key={o.id}>
                    {showHeader ? <Text style={styles.day}>{header}</Text> : null}
                    <OrderCard order={o} thumbs={thumbs} onReorder={() => reorder(o)} />
                    {adAfter(open.length + i + 1) ? <NativeAdRow /> : null}
                  </React.Fragment>
                );
              })}
              {canLoadOlder ? (
                <Button
                  title="Daha eski siparişler"
                  variant="secondary"
                  loading={loadingOlder}
                  onPress={showOlder}
                  style={styles.older}
                />
              ) : null}
            </>
          )}
        </View>
      </TabScreen>
      <Toast message={toast ?? ''} visible={toast !== null} onDismiss={() => setToast(null)} hapticType="none" />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  column: {
    width: '100%',
    maxWidth: layout.contentMaxWidth,
    alignSelf: 'center',
    paddingBottom: spacing.xl,
  },
  statusArea: {
    padding: spacing.xl,
  },
  day: {
    ...text.caption,
    fontFamily: typography.body.fontFamily.semiBold,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    paddingHorizontal: spacing.gutter,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  card: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginHorizontal: spacing.gutter,
    marginBottom: spacing.xs,
    padding: spacing.xs,
    borderRadius: rounded.card,
    backgroundColor: colors.surface,
  },
  pressed: {
    opacity: 0.7,
  },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: rounded.button,
  },
  thumbPlaceholder: {
    backgroundColor: colors.teaSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    minWidth: 0,
  },
  line1: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  name: {
    flex: 1,
  },
  price: {
    fontFamily: typography.body.fontFamily.semiBold,
    fontSize: typography.body.sizes.body,
    color: colors.ink,
  },
  line2: {
    color: colors.muted,
  },
  line3: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.xxs,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: rounded.pill,
  },
  statusText: {
    fontFamily: typography.body.fontFamily.medium,
    fontSize: typography.body.sizes.small,
    color: colors.ink,
  },
  reorder: {
    borderWidth: 1,
    borderColor: colors.tea,
    borderRadius: rounded.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs + 1,
  },
  reorderText: {
    fontFamily: typography.body.fontFamily.semiBold,
    fontSize: typography.body.sizes.caption + 1,
    color: colors.tea,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: rounded.pill,
    backgroundColor: colors.tea,
  },
  older: {
    marginHorizontal: spacing.gutter,
    marginTop: spacing.sm,
  },
});
