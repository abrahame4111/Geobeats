import React, { useEffect, useMemo, useReducer, useRef } from "react";
import { BackHandler, Image, PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";

export type GridUser = {
  user_id: string;
  display_name: string;
  profile_image?: string;
};

type Props = {
  users: GridUser[];
  /** The signed-in user: listed first. */
  selfId?: string;
  onSelect: (userId: string) => void;
  /** Android back: close the grid (or whatever sits on top of it). */
  onBack: () => void;
};

const COLS = 3;
const PITCH_X = 108; // centre-to-centre distance between neighbouring icons, before the lens effect
const PITCH_Y = 108;
const BASE = 94; // icon diameter at full size
const MIN_SCALE = 0.22;
const FRICTION = 0.94;

const smooth01 = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

// Lens: icon scale S(t) (t = 0 in the middle of the screen, about 1 at the edge of the lens), plus a position warp built
// from its running integral, so the gap between neighbours shrinks together with the icons and the small outer ones
// pack tightly instead of drifting apart.
const S = (t: number) => Math.max(MIN_SCALE, 1 - 0.16 * smooth01(t / 0.6) - (1 - 0.16 - MIN_SCALE) * smooth01((t - 0.55) / 0.5));
const STEP = 0.01;
const TMAX = 3;
const WARP: number[] = [0];
for (let i = 1; i <= TMAX / STEP; i++) WARP.push(WARP[i - 1] + S((i - 0.5) * STEP) * STEP);
const integral = (t: number) => {
  const f = Math.min(t, TMAX) / STEP;
  const i = Math.floor(f);
  if (i >= WARP.length - 1) return WARP[WARP.length - 1] + (t - TMAX) * MIN_SCALE;
  return WARP[i] + (WARP[i + 1] - WARP[i]) * (f - i);
};

/** Rows of three (last row centred), laid out around the middle of the screen. */
function gridCells(n: number): Array<{ x: number; y: number }> {
  const rows = Math.ceil(n / COLS);
  const out: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / COLS);
    const inRow = Math.min(COLS, n - row * COLS);
    const col = i - row * COLS;
    out.push({ x: (col - (inRow - 1) / 2) * PITCH_X, y: (row - (rows - 1) / 2) * PITCH_Y });
  }
  return out;
}

/**
 * Black full-screen app-screen style grid of everyone at a spot: only the profile pictures, as round icons in rows
 * of three. Drag to scroll (with momentum). A lens effect magnifies the icons around the middle of the screen and
 * shrinks and packs the ones toward the edges, like a smartwatch app screen. Tapping an icon reports it via onSelect.
 */
export default function ClusterGrid({ users, selfId, onSelect, onBack }: Props) {
  const { width: W, height: H } = useWindowDimensions();
  const [, redraw] = useReducer((n: number) => n + 1, 0);

  const ordered = useMemo(() => {
    const me = users.filter((u) => u.user_id === selfId);
    const rest = users.filter((u) => u.user_id !== selfId);
    return [...me, ...rest];
  }, [users, selfId]);
  const cells = useMemo(() => gridCells(ordered.length), [ordered.length]);

  const extent = useMemo(() => {
    const xs = cells.map((c) => Math.abs(c.x));
    const ys = cells.map((c) => Math.abs(c.y));
    return { x: Math.max(0, ...xs), y: Math.max(0, ...ys) };
  }, [cells]);
  const extentRef = useRef(extent);
  extentRef.current = extent;

  const offset = useRef({ x: 0, y: 0 });
  const dragStart = useRef({ x: 0, y: 0 });
  const raf = useRef<number | null>(null);

  const clamp = () => {
    const e = extentRef.current;
    offset.current.x = Math.max(-e.x - 30, Math.min(e.x + 30, offset.current.x));
    offset.current.y = Math.max(-e.y - 30, Math.min(e.y + 30, offset.current.y));
  };
  const stopMomentum = () => {
    if (raf.current != null) cancelAnimationFrame(raf.current);
    raf.current = null;
  };
  useEffect(() => stopMomentum, []);

  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onBackRef.current();
      return true;
    });
    return () => sub.remove();
  }, []);

  const pan = useMemo(
    () =>
      PanResponder.create({
        // Take over once the finger actually moves, so a plain tap still reaches the icon under it.
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) + Math.abs(g.dy) > 6,
        onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dx) + Math.abs(g.dy) > 6,
        onPanResponderGrant: () => {
          stopMomentum();
          dragStart.current = { ...offset.current };
        },
        onPanResponderMove: (_e, g) => {
          offset.current = { x: dragStart.current.x + g.dx, y: dragStart.current.y + g.dy };
          clamp();
          redraw();
        },
        onPanResponderRelease: (_e, g) => {
          let vx = g.vx * 16;
          let vy = g.vy * 16;
          const tick = () => {
            vx *= FRICTION;
            vy *= FRICTION;
            offset.current = { x: offset.current.x + vx, y: offset.current.y + vy };
            clamp();
            redraw();
            if (Math.abs(vx) + Math.abs(vy) > 0.4) raf.current = requestAnimationFrame(tick);
            else raf.current = null;
          };
          raf.current = requestAnimationFrame(tick);
        },
      }),
    []
  );

  const cx = W / 2;
  const cy = H / 2;
  // The lens is an ellipse that follows the screen's shape: icons beyond it are at their smallest.
  const ax = W * 0.7;
  const ay = H * 0.44;

  const items = ordered.map((u, i) => {
    // Grid position relative to the middle of the screen (the grid itself is centred on it).
    const rx = cells[i].x + offset.current.x;
    const ry = cells[i].y + offset.current.y;
    const t = Math.hypot(rx / ax, ry / ay); // 0 in the middle, 1 at the edge of the lens
    const scale = S(t);
    const k = t > 0 ? integral(t) / t : 1;
    const size = BASE * scale;
    return { u, size, left: cx + rx * k - size / 2, top: cy + ry * k - size / 2, scale };
  });

  return (
    <View style={styles.root} testID="cluster-grid" {...pan.panHandlers}>
      <View style={styles.layer} pointerEvents="box-none">
        {items.map(({ u, size, left, top, scale }) => (
          <Pressable
            key={u.user_id}
            onPress={() => onSelect(u.user_id)}
            style={[styles.icon, { width: size, height: size, borderRadius: size / 2, left, top, zIndex: Math.round(scale * 100) }]}
            testID={`grid-user-${u.user_id}`}
          >
            {u.profile_image ? (
              <Image source={{ uri: u.profile_image }} style={styles.img} />
            ) : (
              <View style={[styles.img, styles.fallback]}>
                <Text style={[styles.initial, { fontSize: size * 0.42 }]}>{(u.display_name || "?").slice(0, 1).toUpperCase()}</Text>
              </View>
            )}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, backgroundColor: "#000", zIndex: 40, elevation: 40 },
  layer: { ...StyleSheet.absoluteFillObject },
  icon: { position: "absolute", overflow: "hidden", backgroundColor: "#12121A" },
  img: { width: "100%", height: "100%" },
  fallback: { alignItems: "center", justifyContent: "center", backgroundColor: "#1a0a24" },
  initial: { color: "#B026FF", fontWeight: "900" },
});
