import { useCallback, useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { getSpeedShare } from '@/lib/hall';
import { advanceMotion, START_MOTION } from '@/lib/motion';
import type { Motion } from '@/lib/motion';
import type { MachineWithState } from '@/lib/types';

// Draws one picture of a machine. It changes the SVG elements directly through refs.
export type DrawMachine = (motion: Motion) => void;

// Called by each drawing in an effect. Returns the cleanup function.
// Several drawings can belong to one machine, for example the machine and its conveyor belt.
export type RegisterDraw = (
  machineId: string, // this machine sets the speed
  cycleSeconds: number, // length of one cycle at ideal speed
  draw: DrawMachine,
) => () => void;

interface AnimatedDrawing {
  machineId: string;
  motion: Motion;
  targetRate: number; // set by the live data, the loop only comes closer to it
  cycleSeconds: number;
  draw: DrawMachine;
}

const MAX_STEP_SECONDS = 0.05; // after a short hang, continue slowly instead of jumping
const STILL_PROGRESS = 0.4; // all machines are in the middle of their work here

// For "prefers-reduced-motion": one picture, without any movement
function drawStillPose({ draw, targetRate }: AnimatedDrawing): void {
  draw({ progress: STILL_PROGRESS, time: 0, rate: targetRate });
}

// Moves all machines of the hall with ONE loop. The positions are kept in a ref and not in
// state: setState would make React render the whole hall 60 times per second.
export function useMachineAnimation(
  machines: MachineWithState[],
  isCurrent: boolean,
  hallRef: RefObject<Element | null>,
  closeUp: Element | null, // second picture of a machine, null = not on the page (yet)
): RegisterDraw {
  const drawingsRef = useRef(new Set<AnimatedDrawing>());
  const reducedMotionRef = useRef(false);

  // useCallback: the function never changes, so each drawing registers only once.
  const registerDraw = useCallback<RegisterDraw>((machineId, cycleSeconds, draw) => {
    const drawings = drawingsRef.current;
    const drawing = { machineId, motion: START_MOTION, targetRate: 0, cycleSeconds, draw };
    drawings.add(drawing);
    return () => drawings.delete(drawing);
  }, []);

  // New live data (about once per second) only changes the target speed.
  // The effects of the drawings run before this one, so they are already registered.
  useEffect(() => {
    const rates = new Map(
      machines.map((machine) => [machine.id, getSpeedShare(machine, isCurrent)]),
    );
    drawingsRef.current.forEach((drawing) => {
      drawing.targetRate = rates.get(drawing.machineId) ?? 0;
      if (reducedMotionRef.current) drawStillPose(drawing);
    });
  }, [machines, isCurrent]);

  // The loop. Starts when the hall appears, and again when the close-up is added.
  useEffect(() => {
    const hall = hallRef.current;
    if (!hall) return;

    const drawings = drawingsRef.current;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const visiblePictures = new Set<Element>(); // the hall, the close-up or both
    let frameId = 0;
    let lastTime = 0;

    function drawFrame(now: number): void {
      // Measure the time instead of counting frames, so the speed is the same on every screen.
      const seconds = Math.min(MAX_STEP_SECONDS, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      for (const drawing of drawings) {
        const { motion, targetRate, cycleSeconds } = drawing;
        drawing.motion = advanceMotion(motion, targetRate, cycleSeconds, seconds);
        drawing.draw(drawing.motion);
      }
      frameId = requestAnimationFrame(drawFrame); // the browser calls us again for the next frame
    }

    // Starts or stops the loop. Runs whenever one of the conditions has changed.
    function updateLoop(): void {
      cancelAnimationFrame(frameId); // so there is never a second loop
      reducedMotionRef.current = reducedMotion.matches;
      if (reducedMotion.matches) {
        for (const drawing of drawings) drawStillPose(drawing);
      } else if (visiblePictures.size > 0 && document.visibilityState === 'visible') {
        lastTime = performance.now();
        frameId = requestAnimationFrame(drawFrame);
      }
    }

    // The browser tells us when the hall or the close-up is scrolled in or out of view.
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) visiblePictures.add(target);
        else visiblePictures.delete(target);
      }
      updateLoop();
    });
    observer.observe(hall);
    if (closeUp) observer.observe(closeUp);
    document.addEventListener('visibilitychange', updateLoop);
    reducedMotion.addEventListener('change', updateLoop);

    return () => {
      cancelAnimationFrame(frameId); // cleanup function
      observer.disconnect();
      document.removeEventListener('visibilitychange', updateLoop);
      reducedMotion.removeEventListener('change', updateLoop);
    };
  }, [hallRef, closeUp]);

  return registerDraw;
}
