/**
 * FloatingChatButton
 *
 * Draggable floating chat button với các tính năng:
 * - Kéo thả tự do (PanResponder)
 * - Phân biệt tap vs drag (threshold 6px)
 * - Tự ẩn vào mép gần nhất sau 5 giây không tương tác
 * - Tap vào phần lộ ra để hiện lại (lần tap đầu chỉ show, lần hai mới open chat)
 * - Persist vị trí qua AsyncStorage
 * - Cleanup đầy đủ khi unmount
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  PanResponder,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, shadow } from "../../theme";

// ─── Constants ───────────────────────────────────────────────────────────────

const BUTTON_SIZE = 44;
const BORDER_SIZE = 6;
const TOTAL_SIZE = BUTTON_SIZE + BORDER_SIZE * 2;
const AUTO_HIDE_DELAY = 5000; // 5 seconds
const PEEK_WIDTH = 24; // how much stays visible when hidden
const DRAG_THRESHOLD = 6; // px moved before treated as drag
const STORAGE_KEY = "@gymgirl_chat_bubble_pos";
const SNAP_DURATION = 250;

// ─── Component ───────────────────────────────────────────────────────────────

interface FloatingChatButtonProps {
  unreadCount?: number;
  tabBarHeight?: number;
  onPress: () => void;
}

export function FloatingChatButton({
  unreadCount = 0,
  tabBarHeight = 88,
  onPress,
}: FloatingChatButtonProps) {
  const insets = useSafeAreaInsets();
  const { width: screenW, height: screenH } = Dimensions.get("window");

  // ── State machine ──────────────────────────────────────────────────────────
  // "visible"  : icon fully shown, user can tap to open chat
  // "hidden"   : icon peeking at edge, first tap just re-shows
  // "revealing": animation playing to come back out
  const [uiState, setUiState] = useState<"visible" | "hidden" | "revealing">(
    "visible"
  );

  // ── Animated position ──────────────────────────────────────────────────────
  const DEFAULT_X = screenW - TOTAL_SIZE - 19;
  const DEFAULT_Y = screenH - tabBarHeight - TOTAL_SIZE - 16;

  const posRef = useRef<{ x: number; y: number }>({
    x: DEFAULT_X,
    y: DEFAULT_Y,
  });

  const animXY = useRef(
    new Animated.ValueXY({ x: DEFAULT_X, y: DEFAULT_Y })
  ).current;

  // ── Refs (avoid stale closure in PanResponder) ─────────────────────────────
  const uiStateRef = useRef<"visible" | "hidden" | "revealing">("visible");
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDraggingRef = useRef(false);

  const setUiStateBoth = (s: "visible" | "hidden" | "revealing") => {
    uiStateRef.current = s;
    setUiState(s);
  };

  // ── Clamp helper ──────────────────────────────────────────────────────────
  const clamp = useCallback(
    (x: number, y: number) => {
      const minX = 0;
      const maxX = screenW - TOTAL_SIZE;
      const minY = insets.top + 8;
      const maxY = screenH - tabBarHeight - TOTAL_SIZE - 8;
      return {
        x: Math.min(Math.max(x, minX), maxX),
        y: Math.min(Math.max(y, minY), maxY),
      };
    },
    [screenW, screenH, insets.top, tabBarHeight]
  );

  // ── Auto-hide timer ───────────────────────────────────────────────────────
  const resetTimer = useCallback(() => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      if (uiStateRef.current !== "visible") return;
      // snap to nearest edge
      const cx = posRef.current.x;
      const midX = screenW / 2;
      const goLeft = cx < midX;
      const targetX = goLeft
        ? -(TOTAL_SIZE - PEEK_WIDTH)
        : screenW - PEEK_WIDTH;

      Animated.timing(animXY.x, {
        toValue: targetX,
        duration: SNAP_DURATION,
        useNativeDriver: false,
      }).start(() => {
        posRef.current.x = targetX;
        setUiStateBoth("hidden");
      });
    }, AUTO_HIDE_DELAY);
  }, [screenW, animXY.x]);

  // ── Persist / load position ───────────────────────────────────────────────
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const saved = JSON.parse(raw) as { x: number; y: number };
        const clamped = clamp(saved.x, saved.y);
        posRef.current = clamped;
        animXY.setValue(clamped);
      })
      .catch(() => {});
  }, []); // only on mount

  const savePos = useCallback(
    (x: number, y: number) => {
      void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ x, y })).catch(
        () => {}
      );
    },
    []
  );

  // ── PanResponder ──────────────────────────────────────────────────────────
  const gestureStart = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const hasDragged = useRef(false);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,

      onPanResponderGrant: (_, gs) => {
        isDraggingRef.current = false;
        hasDragged.current = false;
        gestureStart.current = { x: gs.x0, y: gs.y0 };

        // Reset timer on any touch
        if (hideTimerRef.current) clearTimeout(hideTimerRef.current);

        // If hidden, reveal first
        if (uiStateRef.current === "hidden") {
          setUiStateBoth("revealing");
          // snap back to clamped position
          const clamped = {
            x: posRef.current.x < 0 ? 0 : screenW - TOTAL_SIZE,
            y: posRef.current.y,
          };
          // determine direction
          const goRight = posRef.current.x < 0;
          clamped.x = goRight ? 0 : screenW - TOTAL_SIZE;

          Animated.timing(animXY.x, {
            toValue: clamped.x,
            duration: SNAP_DURATION,
            useNativeDriver: false,
          }).start(() => {
            posRef.current.x = clamped.x;
            setUiStateBoth("visible");
            // reset timer after reveal — next tap will open chat
            if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
            hideTimerRef.current = setTimeout(() => {
              /* will be re-armed by resetTimer() */
            }, 0);
          });
          return; // don't start drag immediately
        }
      },

      onPanResponderMove: (_, gs) => {
        const moved =
          Math.abs(gs.dx) > DRAG_THRESHOLD ||
          Math.abs(gs.dy) > DRAG_THRESHOLD;

        if (moved) {
          isDraggingRef.current = true;
          hasDragged.current = true;
        }

        if (!isDraggingRef.current) return;

        const nx = posRef.current.x + gs.dx;
        const ny = posRef.current.y + gs.dy;
        // Use clamp from captured closure — approximate, full clamp on release
        animXY.setValue({ x: nx, y: ny });
      },

      onPanResponderRelease: (_, gs) => {
        if (hasDragged.current) {
          // Clamp final position
          const finalX = posRef.current.x + gs.dx;
          const finalY = posRef.current.y + gs.dy;
          const clamped = {
            x: Math.min(Math.max(finalX, 0), screenW - TOTAL_SIZE),
            y: Math.min(
              Math.max(finalY, 0),
              screenH - tabBarHeight - TOTAL_SIZE - 8
            ),
          };
          animXY.setValue(clamped);
          posRef.current = clamped;
          savePos(clamped.x, clamped.y);
        }

        isDraggingRef.current = false;

        // Restart auto-hide timer
        if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
        hideTimerRef.current = setTimeout(() => {
          if (uiStateRef.current !== "visible") return;
          const cx = posRef.current.x;
          const goLeft = cx < screenW / 2;
          const targetX = goLeft
            ? -(TOTAL_SIZE - PEEK_WIDTH)
            : screenW - PEEK_WIDTH;
          Animated.timing(animXY.x, {
            toValue: targetX,
            duration: SNAP_DURATION,
            useNativeDriver: false,
          }).start(() => {
            posRef.current.x = targetX;
            setUiStateBoth("hidden");
          });
        }, AUTO_HIDE_DELAY);
      },

      onPanResponderTerminate: () => {
        isDraggingRef.current = false;
      },
    })
  ).current;

  // ── Handle tap (via onPress wrapper) ─────────────────────────────────────
  // PanResponder handles all touch. We infer tap = no drag happened.
  // We expose a manual handler via a regular Pressable approach inside
  // the Animated.View by intercepting release with no drag.
  // Since we use PanResponder, we add logic in onPanResponderRelease:
  // captured above – we don't call onPress there though.
  // Instead, we need a separate mechanism to detect "tap" cleanly.
  // Simplest: use a ref to track if it was a tap, then fire after release.
  const tapPendingRef = useRef(false);

  // Override release to also handle tap
  const handleRelease = useCallback(
    (dx: number, dy: number) => {
      const wasDrag =
        Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD;

      if (!wasDrag && uiStateRef.current === "visible") {
        onPress();
      }
    },
    [onPress]
  );

  // ── Mount / unmount ───────────────────────────────────────────────────────
  useEffect(() => {
    resetTimer();
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [resetTimer]);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <Animated.View
      {...panResponder.panHandlers}
      onTouchEnd={(e) => {
        // Secondary tap detection: if touch ended with minimal movement → tap
        const t = e.nativeEvent;
        const dx = t.locationX - (gestureStart.current.x - (t.pageX - t.locationX));
        const dy = t.locationY - (gestureStart.current.y - (t.pageY - t.locationY));
        // Use hasDragged which is set during pan move
        if (!hasDragged.current) {
          if (uiStateRef.current === "visible") {
            resetTimer();
            onPress();
          } else if (uiStateRef.current === "hidden") {
            // First tap: reveal (already handled in grant), don't open chat
            resetTimer();
          }
        } else {
          resetTimer();
        }
      }}
      style={[
        styles.container,
        {
          transform: animXY.getTranslateTransform(),
        },
      ]}
    >
      {/* Button circle */}
      <View style={styles.button}>
        {/* Chat icon – speech bubble */}
        <View style={styles.iconWrap}>
          <View style={styles.bubbleBox} />
          <View style={styles.bubbleTail} />
          {/* Three dots inside bubble */}
          <View style={styles.dotsRow}>
            <View style={styles.dot} />
            <View style={styles.dot} />
            <View style={styles.dot} />
          </View>
        </View>
        {unreadCount > 0 ? (
          <View style={styles.badge} pointerEvents="none">
            <Text style={styles.badgeText}>
              {unreadCount > 9 ? "9+" : String(unreadCount)}
            </Text>
          </View>
        ) : null}
      </View>
    </Animated.View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    width: TOTAL_SIZE + 10,
    height: TOTAL_SIZE + 10,
    zIndex: 9000,
    elevation: 9000,
  },
  button: {
    width: TOTAL_SIZE,
    height: TOTAL_SIZE,
    borderRadius: TOTAL_SIZE / 2,
    backgroundColor: colors.berry,
    borderWidth: BORDER_SIZE,
    borderColor: "rgba(185,31,85,0.18)",
    alignItems: "center",
    justifyContent: "center",
    ...shadow,
  },
  badge: {
    position: "absolute",
    top: 4,
    right: 4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    zIndex: 20,
    elevation: 9001,
    borderWidth: 1,
    borderColor: "rgba(185,31,85,0.25)",
  },
  badgeText: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 11,
    lineHeight: 13,
  },
  iconWrap: {
    width: BUTTON_SIZE * 0.55,
    height: BUTTON_SIZE * 0.55,
    alignItems: "center",
    justifyContent: "center",
  },
  bubbleBox: {
    width: BUTTON_SIZE * 0.46,
    height: BUTTON_SIZE * 0.32,
    borderRadius: BUTTON_SIZE * 0.12,
    borderWidth: 2.5,
    borderColor: colors.white,
  },
  bubbleTail: {
    position: "absolute",
    left: BUTTON_SIZE * 0.1,
    bottom: 0,
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 2,
    borderTopWidth: 6,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderTopColor: colors.white,
  },
  dotsRow: {
    position: "absolute",
    top: "28%",
    flexDirection: "row",
    gap: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: colors.white,
  },
});
