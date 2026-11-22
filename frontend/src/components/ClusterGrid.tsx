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

const PITCH_X = 108; // centre-to-centre distance between neighbouring icons, before the lens effect
const PITCH_Y = 108;
const BASE = 94; // icon diameter at full size
const MIN_SCALE = 0.22;
const FRICTION = 0.94;
const MIN_ZOOM = 0.35; // pinch in: smaller icons, more of them inside the lens
const MAX_ZOOM = 2.2; // spread out: bigger icons, fewer of them
const START_MAX_ZOOM = 1.5; // opening zoom for small groups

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

/**
 * Honeycomb layout: the n lattice points closest to a centre, so the cluster is always a round blob that fills the
 * screen in every direction. The centre is whichever of the three lattice centres (a point, the middle of an edge,
 * the middle of a triangle) gives the roundest result: an odd count sits on a middle icon, an even count has none.
 */
function gridCells(n: number): Array<{ x: number; y: number }> {
  if (n <= 0) return [];
  const s3 = Math.sqrt(3) / 2;
  const pts: Array<{ x: number; y: number }> = [];
  for (let r = -8; r <= 8; r++) for (let q = -8; q <= 8; q++) pts.push({ x: q + r / 2, y: r * s3 });
  const centres = [{ x: 0, y: 0 }, { x: 0.5, y: 0 }, { x: 0.5, y: s3 / 3 }];
  let best: Array<{ x: number; y: number }> = [];
  let bestCost = Infinity;
  for (const c of centres) {
    const d = (p: { x: number; y: number }) => Math.hypot(p.x - c.x, p.y - c.y);
    const pick = [...pts]
      .sort((a, b) => Math.round(d(a) * 1000) - Math.round(d(b) * 1000) || Math.atan2(a.y - c.y, a.x - c.x) - Math.atan2(b.y - c.y, b.x - c.x))
      .slice(0, n);
    const cost = pick.reduce((s, p) => s + d(p) * d(p), 0);
    if (cost < bestCost - 0.001) { bestCost = cost; best = pick; }
  }
  const mx = best.reduce((s, p) => s + p.x, 0) / best.length;
  const my = best.reduce((s, p) => s + p.y, 0) / best.length;
  return best
    .map((p) => ({ x: (p.x - mx) * PITCH_X, y: (p.y - my) * PITCH_Y }))
    .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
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
  // Pinch zoom: scales both the icon size and the spacing between icons around the middle of the screen.
  // Starts zoomed so the whole blob fills the screen; it stays round and re-spaces as the zoom changes.
  const maxR = useMemo(() => cells.reduce((m, c) => Math.max(m, Math.hypot(c.x, c.y)), 0), [cells]);
  const zoom = useRef(Math.max(MIN_ZOOM, Math.min(START_MAX_ZOOM, (W * 0.5) / (maxR + BASE * 0.4))));
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);

  const clamp = () => {
    const e = extentRef.current;
    const ex = e.x * zoom.current;
    const ey = e.y * zoom.current;
    offset.current.x = Math.max(-ex - 30, Math.min(ex + 30, offset.current.x));
    offset.current.y = Math.max(-ey - 30, Math.min(ey + 30, offset.current.y));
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
        // Take over once the finger actually moves (or a second finger lands), so a plain tap still reaches the icon.
        onMoveShouldSetPanResponder: (e, g) => e.nativeEvent.touches.length >= 2 || Math.abs(g.dx) + Math.abs(g.dy) > 6,
        onMoveShouldSetPanResponderCapture: (e, g) => e.nativeEvent.touches.length >= 2 || Math.abs(g.dx) + Math.abs(g.dy) > 6,
        onPanResponderGrant: () => {
          stopMomentum();
          pinch.current = null;
          dragStart.current = { ...offset.current };
        },
        onPanResponderMove: (e, g) => {
          const t = e.nativeEvent.touches;
          if (t.length >= 2) {
            // Two fingers: pinch to zoom (spread = zoom in, pinch = zoom out).
            const d = Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
            if (!pinch.current) pinch.current = { dist: Math.max(d, 1), zoom: zoom.current };
            zoom.current = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, pinch.current.zoom * (d / pinch.current.dist)));
            clamp();
            redraw();
            return;
          }
          if (pinch.current) {
            // Back to one finger: carry on scrolling from where the pinch left the grid.
            pinch.current = null;
            dragStart.current = { x: offset.current.x - g.dx, y: offset.current.y - g.dy };
          }
          offset.current = { x: dragStart.current.x + g.dx, y: dragStart.current.y + g.dy };
          clamp();
          redraw();
        },
        onPanResponderTerminate: () => {
          pinch.current = null;
        },
        onPanResponderRelease: (_e, g) => {
          if (pinch.current) {
            pinch.current = null;
            return;
          }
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
    const z = zoom.current;
    const rx = cells[i].x * z + offset.current.x;
    const ry = cells[i].y * z + offset.current.y;
    const t = Math.hypot(rx / ax, ry / ay); // 0 in the middle, 1 at the edge of the lens
    const scale = S(t);
    const k = t > 0 ? integral(t) / t : 1;
    const size = BASE * z * scale;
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
