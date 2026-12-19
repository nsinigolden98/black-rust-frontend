import { useEffect, useRef, useState } from 'react';
import { BrandMark } from '@/components/BrandMark';

type PullToRefreshPageProps = {
  enabled: boolean;
  onRefresh: () => void | Promise<void>;
};

export function PullToRefreshPage({ enabled, onRefresh }: PullToRefreshPageProps) {
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const refreshingRef = useRef(false);

  useEffect(() => {
    if (!enabled) {
      setPullDistance(0);
      setRefreshing(false);
      refreshingRef.current = false;
      return;
    }

    const scroller = document.querySelector<HTMLElement>('.main-column');
    if (!scroller) return;

    let startY = 0;
    let distance = 0;
    let tracking = false;
    let finishTimer = 0;

    const reset = () => {
      tracking = false;
      distance = 0;
      setPullDistance(0);
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1 || refreshingRef.current || scroller.scrollTop > 1) return;
      const target = event.target instanceof Element ? event.target : null;
      if (!target || target.closest(
        'input,textarea,select,button,a,[contenteditable="true"],.messages-layout,.chat-messages,.comments-list,.profile-network-list,[data-no-pull-refresh]'
      )) return;
      startY = event.touches[0].clientY;
      tracking = true;
      distance = 0;
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!tracking || event.touches.length !== 1) return;
      if (scroller.scrollTop > 1) {
        reset();
        return;
      }
      const delta = event.touches[0].clientY - startY;
      if (delta <= 0) {
        reset();
        return;
      }
      distance = Math.min(delta * 0.62, 104);
      if (distance > 5 && event.cancelable) event.preventDefault();
      setPullDistance(distance);
    };

    const finish = () => {
      if (!tracking) return;
      tracking = false;
      if (distance >= 72 && !refreshingRef.current) {
        refreshingRef.current = true;
        setRefreshing(true);
        setPullDistance(72);
        void Promise.resolve(onRefresh()).catch(() => undefined).finally(() => {
          finishTimer = window.setTimeout(() => {
            refreshingRef.current = false;
            setRefreshing(false);
            setPullDistance(0);
          }, 380);
        });
      } else {
        setPullDistance(0);
      }
      distance = 0;
    };

    const cancel = () => reset();

    scroller.addEventListener('touchstart', onTouchStart, { passive: true });
    scroller.addEventListener('touchmove', onTouchMove, { passive: false });
    scroller.addEventListener('touchend', finish, { passive: true });
    scroller.addEventListener('touchcancel', cancel, { passive: true });

    return () => {
      scroller.removeEventListener('touchstart', onTouchStart);
      scroller.removeEventListener('touchmove', onTouchMove);
      scroller.removeEventListener('touchend', finish);
      scroller.removeEventListener('touchcancel', cancel);
      if (finishTimer) window.clearTimeout(finishTimer);
    };
  }, [enabled, onRefresh]);

  if (!enabled || (pullDistance <= 0 && !refreshing)) return null;

  return (
    <div
      className={`black-pull-indicator${refreshing ? ' is-refreshing' : ''}`}
      style={{ transform: `translate(-50%, ${Math.max(0, pullDistance)}px)` }}
      role="status"
      aria-live="polite"
    >
      <BrandMark className="black-pull-indicator-mark" />
      <span>{refreshing ? 'Refreshing BLACK…' : pullDistance >= 72 ? 'Release to refresh' : 'Pull to refresh'}</span>
    </div>
  );
}
