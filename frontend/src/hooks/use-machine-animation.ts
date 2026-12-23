import { useCallback, useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { getSpeedShare } from '@/lib/hall';
import { advanceMotion, START_MOTION } from '@/lib/motion';
import type { Motion } from '@/lib/motion';
import type { MachineWithState } from '@/lib/types';

// Draws one picture of a machine. It changes the SVG elements directly through refs.
export type DrawMachine = (motion: Motion) => void;

// Called by each drawing in an effect. Returns the cleanup function.
export type RegisterDraw = (
  machineId: string,
  cycleSeconds: number, // length of one work cycle at ideal speed
  draw: DrawMachine,
) => () => void;

interface AnimatedMachine {
  motion: Motion;
  targetRate: number; // set by the live data, the loop only comes closer to it
  cycleSeconds: number;
  draw: DrawMachine;
}

const MAX_STEP_SECONDS = 0.05; // after a short hang, continue slowly instead of jumping
const STILL_PROGRESS = 0.4; // all machines are in the middle of their work here

// For "prefers-reduced-motion": one picture, without any movement
function drawStillPose({ draw, targetRate }: AnimatedMachine): void {
  draw({ progress: STILL_PROGRESS, time: 0, rate: targetRate });
}

// Moves all machines of the hall with ONE loop. The positions are kept in a ref and not in
// state: setState would make React render the whole hall 60 times per second.
export function useMachineAnimation(
  machines: MachineWithState[],
  isCurrent: boolean,
  hallRef: RefObject<Element | null>, // the loop only runs while this is visible
): RegisterDraw {
  const animatedRef = useRef(new Map<string, AnimatedMachine>()); // key = machine ID
  const reducedMotionRef = useRef(false);

  // useCallback: the function never changes, so each drawing registers only once.
  const registerDraw = useCallback<RegisterDraw>((machineId, cycleSeconds, draw) => {
    const animated = animatedRef.current;
    animated.set(machineId, { motion: START_MOTION, targetRate: 0, cycleSeconds, draw });
    return () => animated.delete(machineId);
  }, []);

  // New live data (about once per second) only changes the target speed.
  // The effects of the drawings run before this one, so they are already registered.
  useEffect(() => {
    for (const machine of machines) {
      const animated = animatedRef.current.get(machine.id);
      if (!animated) continue; // no drawing for this machine
      animated.targetRate = getSpeedShare(machine, isCurrent);
      if (reducedMotionRef.current) drawStillPose(animated);
    }
  }, [machines, isCurrent]);

  // The loop. Starts once, when the hall appears.
  useEffect(() => {
    const hall = hallRef.current;
    if (!hall) return;

    const allAnimated = animatedRef.current;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let isHallVisible = false;
    let frameId = 0;
    let lastTime = 0;

    function drawFrame(now: number): void {
      // Measure the time instead of counting frames, so the speed is the same on every screen.
      const seconds = Math.min(MAX_STEP_SECONDS, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      for (const animated of allAnimated.values()) {
        const { motion, targetRate, cycleSeconds } = animated;
        animated.motion = advanceMotion(motion, targetRate, cycleSeconds, seconds);
        animated.draw(animated.motion);
      }
      frameId = requestAnimationFrame(drawFrame); // the browser calls us again for the next frame
    }

    // Starts or stops the loop. Runs whenever one of the conditions has changed.
    function updateLoop(): void {
      cancelAnimationFrame(frameId); // so there is never a second loop
      reducedMotionRef.current = reducedMotion.matches;
      if (reducedMotion.matches) {
        for (const animated of allAnimated.values()) drawStillPose(animated);
      } else if (isHallVisible && document.visibilityState === 'visible') {
        lastTime = performance.now();
        frameId = requestAnimationFrame(drawFrame);
      }
    }

    // The browser tells us when the hall is scrolled in or out of view.
    const observer = new IntersectionObserver((entries) => {
      isHallVisible = entries.at(-1)?.isIntersecting ?? false;
      updateLoop();
    });
    observer.observe(hall);
    document.addEventListener('visibilitychange', updateLoop);
    reducedMotion.addEventListener('change', updateLoop);

    return () => {
      cancelAnimationFrame(frameId); // cleanup function
      observer.disconnect();
      document.removeEventListener('visibilitychange', updateLoop);
      reducedMotion.removeEventListener('change', updateLoop);
    };
  }, [hallRef]);

  return registerDraw;
}
