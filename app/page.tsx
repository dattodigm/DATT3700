"use client";
import dynamic from "next/dynamic";
const TwinScene = dynamic(() => import("@/components/twin/scene"), { ssr: false });
export default function P(){return <div style={{position:"fixed",inset:0}}><TwinScene/></div>}
