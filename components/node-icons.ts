import { Eye, Flower2, HelpCircle, ScanFace, Sparkles, Zap } from "lucide-react";
import type { NodeType } from "@/lib/types";

export const nodeIcons: Record<NodeType, typeof Zap> = {
  face_track: ScanFace,
  eye_anime: Eye,
  sue: Flower2,
  kait: Zap,
  sylvie: Sparkles,
  unknown: HelpCircle,
};
export const NODE_ORDER = Object.keys(nodeIcons) as NodeType[];
