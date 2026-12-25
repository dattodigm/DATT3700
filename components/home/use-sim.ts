"use client";

import { useEffect, useRef, useState } from "react";
import { getSim, type GardenSim } from "@/lib/garden/sim";

/** Samples the running simulation a few times a second for DOM readouts. */
export function useSim<T>(select: (sim: GardenSim) => T, initial: T, ms = 120): T {
  const [value, setValue] = useState(initial);
  const fn = useRef(select);
  fn.current = select;
  useEffect(() => {
    let last = "";
    const read = () => {
      const next = fn.current(getSim());
      const key = JSON.stringify(next);
      if (key === last) return;
      last = key;
      setValue(next);
    };
    read();
    const id = window.setInterval(read, ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return value;
}
