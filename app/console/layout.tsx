import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Control console | The Garden's Response",
  description: "Drive the flowers of The Garden's Response in the browser: servos, motions, moods and recorded sequences.",
};

export default function ConsoleLayout({ children }: { children: ReactNode }) {
  return children;
}
