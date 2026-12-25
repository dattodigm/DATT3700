"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { Menu } from "lucide-react";
import { Sidebar } from "@/components/sidebar";
import { ControlPanel } from "@/components/controls";
import { CameraMonitor, EmotionMonitor, FaceInfo, TwinMonitor } from "@/components/monitor";
import { SequenceRecorder } from "@/components/recorder";
import { useAppStore } from "@/lib/store";
import { backend, LIVE, mirrorToTwin, type NewDevice, type OscArgs, type SequenceRef } from "@/lib/backend";
import { webcamStream } from "@/lib/garden/webcam";
import type { MotionSequence, NodeType, SequenceEvent } from "@/lib/types";

function eventType(address: string): SequenceEvent["type"] {
  if (address.includes("motor")) return "motor";
  if (address.includes("led")) return "led";
  if (address.includes("preset")) return "preset";
  if (/flower|angle|open|track|state/.test(address)) return "servo";
  return "motion";
}

function cameraError(e: unknown) {
  if (e instanceof DOMException && e.name === "NotAllowedError") return "Camera access was blocked. You can allow it from the address bar.";
  if (e instanceof DOMException && e.name === "NotFoundError") return "No camera was found on this device.";
  return "The camera didn't start. Please try again.";
}

export default function ConsolePage() {
  const store = useAppStore();
  const { devices, setDevices, selectedDevice, selectDevice, emotionTargets, setEmotionTargets, forcedNodeType, setForcedNodeType } = store;

  const [isScanning, setIsScanning] = useState(false);
  const [camera, setCamera] = useState<{ running: boolean; index: number; starting: boolean; error: string | null }>({ running: false, index: 0, starting: false, error: null });
  const [notice, setNotice] = useState<string | null>(null);

  // The menu starts closed where it would cover the page.
  useEffect(() => {
    if (window.matchMedia("(max-width: 1023px)").matches) useAppStore.setState({ sidebarOpen: false });
  }, []);

  const { mutate: refreshDevices } = useSWR("devices", backend.devices, {
    refreshInterval: LIVE ? 5000 : 0,
    onSuccess: (data) => {
      setDevices(data.devices);
      setEmotionTargets(data.emotion_targets);
      if (data.selected && !useAppStore.getState().selectedDevice) selectDevice(data.selected);
    },
  });
  const { data: faceData } = useSWR(!LIVE || camera.running ? "faces" : null, backend.faces, { refreshInterval: 150, dedupingInterval: 100 });
  const { data: cameras = [0], mutate: refreshCameras } = useSWR("cameras", backend.cameras, { revalidateOnFocus: false });
  const { data: sequences = [], mutate: refreshSequences } = useSWR("sequences", backend.sequences);
  useSWR(LIVE ? "camera-state" : null, backend.cameraState, {
    refreshInterval: 2000,
    onSuccess: (s) => setCamera((c) => ({ ...c, running: s.running, index: s.index })),
  });

  useEffect(
    () => () => {
      if (!LIVE) void backend.stopCamera();
    },
    []
  );

  const attempt = useCallback(async (what: string, run: () => Promise<unknown>) => {
    try {
      await run();
      setNotice(null);
      return true;
    } catch (e) {
      console.error(what, e);
      setNotice(`${what} failed.${LIVE ? " Check that the Flask host is running." : ""}`);
      return false;
    }
  }, []);

  // Devices
  const handleScan = async () => {
    setIsScanning(true);
    await attempt("Scan", backend.scan);
    await refreshDevices();
    setIsScanning(false);
  };
  const handleAddDevice = async (d: NewDevice) => {
    await attempt("Adding the device", () => backend.addDevice(d));
    await refreshDevices();
  };
  const handleSelectDevice = async (name: string) => {
    selectDevice(name);
    setForcedNodeType(null);
    if (window.matchMedia("(max-width: 1023px)").matches) useAppStore.setState({ sidebarOpen: false });
    await attempt("Selecting the device", () => backend.selectDevice(name));
  };
  const handleNodeType = (type: NodeType) => {
    const match = type === "unknown" ? undefined : devices.find((d) => d.node_type === type);
    if (match) void handleSelectDevice(match.name);
    else setForcedNodeType(type);
  };
  const handleToggleEmotionTarget = async (name: string, enabled: boolean) => {
    const names = enabled ? [...emotionTargets, name] : [...emotionTargets].filter((t) => t !== name);
    if (await attempt("Changing the emotion routing", () => backend.setEmotionTargets(names))) setEmotionTargets(names);
  };

  // Camera
  const handleStartCamera = async (index: number) => {
    setCamera((c) => ({ ...c, starting: true, error: null }));
    try {
      await backend.startCamera(index);
      setCamera({ running: true, index, starting: false, error: null });
    } catch (e) {
      setCamera((c) => ({ ...c, running: false, starting: false, error: cameraError(e) }));
    }
  };
  const handleStopCamera = async () => {
    await attempt("Stopping the camera", backend.stopCamera);
    setCamera((c) => ({ ...c, running: false }));
  };

  // OSC
  const send = useCallback(
    async (target: string, address: string, args: OscArgs) => {
      if (LIVE) {
        const type = useAppStore.getState().devices.find((d) => d.name === target)?.node_type;
        if (type) mirrorToTwin(type, address, args);
      }
      await attempt("Sending the command", () => backend.send(target, address, args));
    },
    [attempt]
  );
  const handleOSCSend = useCallback(
    (address: string, args: OscArgs) => {
      const { selectedDevice: target, isRecording, addRecordedEvent } = useAppStore.getState();
      if (!target) return;
      if (isRecording) addRecordedEvent({ type: eventType(address), target, address, args });
      void send(target, address, args);
    },
    [send]
  );

  // Sequences
  const timers = useRef<number[]>([]);
  const stopPlayback = useCallback(() => {
    timers.current.forEach((t) => {
      clearTimeout(t);
      clearInterval(t);
    });
    timers.current = [];
    useAppStore.getState().stopPlayback();
  }, []);
  useEffect(() => stopPlayback, [stopPlayback]);

  const play = useCallback(
    (sequence: MotionSequence) => {
      stopPlayback();
      const { startPlayback, setPlaybackProgress, selectedDevice: fallback } = useAppStore.getState();
      startPlayback();
      const total = Math.max(sequence.duration ?? 0, sequence.events.at(-1)?.timestamp ?? 0, 1);
      const began = performance.now();
      timers.current = sequence.events.map((e) =>
        window.setTimeout(() => {
          const target = e.target ?? fallback;
          if (target) void send(target, e.address, e.args);
        }, e.timestamp)
      );
      timers.current.push(window.setInterval(() => setPlaybackProgress(Math.min(100, ((performance.now() - began) / total) * 100)), 100));
      timers.current.push(window.setTimeout(stopPlayback, total + 200));
    },
    [send, stopPlayback]
  );
  const loadSequence = async (ref: SequenceRef) => {
    let found: MotionSequence | null = null;
    await attempt("Loading the sequence", async () => {
      found = await backend.loadSequence(ref);
    });
    return found as MotionSequence | null;
  };
  const handleSaveSequence = async (s: MotionSequence) => {
    await attempt("Saving the sequence", () => backend.saveSequence(s));
    await refreshSequences();
  };
  const handlePlaySaved = async (ref: SequenceRef) => {
    const s = await loadSequence(ref);
    if (!s) return;
    store.loadSequence(s);
    play(s);
  };

  const currentDevice = devices.find((d) => d.name === selectedDevice) ?? null;
  const primary = faceData?.primary ?? null;

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      <Sidebar
        devices={devices}
        sequences={sequences}
        onPlaySequence={handlePlaySaved}
        onScan={handleScan}
        onAddDevice={handleAddDevice}
        onSelectDevice={handleSelectDevice}
        onToggleEmotionTarget={handleToggleEmotionTarget}
        isScanning={isScanning}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-card px-4 sm:px-6">
          <button aria-label="Open menu" onClick={store.toggleSidebar} className="-ml-1 rounded-lg p-2 text-muted-foreground hover:bg-muted lg:hidden">
            <Menu className="h-5 w-5" />
          </button>
          <h1 className="min-w-0 truncate text-sm font-semibold">{currentDevice ? currentDevice.label || currentDevice.name : "No device"}</h1>
          <span className="ml-auto hidden whitespace-nowrap text-xs text-muted-foreground sm:block">{LIVE ? "Connected to the Flask host" : "Simulated in your browser, no hardware connected"}</span>
          <Link href="/" className="whitespace-nowrap rounded-lg bg-secondary px-3 py-2 text-xs font-medium hover:bg-secondary/70 max-sm:ml-auto">
            About the project
          </Link>
        </header>

        {notice && (
          <p role="alert" className="border-b border-destructive/40 bg-destructive/15 px-6 py-2 text-sm">
            {notice}
          </p>
        )}

        <div className="flex-1 overflow-auto p-3 sm:p-5">
          <div className="mx-auto grid grid-cols-[minmax(0,1fr)] max-w-[1500px] items-start gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(340px,400px)]">
            <TwinMonitor />

            <div className="min-w-0 rounded-xl border border-border bg-card lg:row-span-2">
              <ControlPanel
                device={currentDevice}
                forcedNodeType={forcedNodeType}
                onNodeType={handleNodeType}
                facePosition={primary ? { x: primary.x, y: primary.y } : null}
                isTracking={!!primary}
                onOSCSend={handleOSCSend}
                disabled={!currentDevice}
              />
            </div>

            <div className="grid min-w-0 items-start grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5 xl:grid-cols-2">
              <div className="space-y-4 sm:space-y-5">
                <SequenceRecorder onSave={handleSaveSequence} onLoad={loadSequence} onPlay={play} onStop={stopPlayback} availableSequences={sequences} />
                <CameraMonitor
                  cameras={cameras}
                  currentCamera={camera.index}
                  isRunning={camera.running}
                  isStarting={camera.starting}
                  error={camera.error}
                  stream={LIVE ? null : webcamStream()}
                  face={primary}
                  simulated={!LIVE}
                  onStart={handleStartCamera}
                  onStop={handleStopCamera}
                  onRefreshCameras={() => void refreshCameras()}
                />
              </div>
              <div className="space-y-4 sm:space-y-5">
                <EmotionMonitor reactor={faceData?.reactor ?? null} perception={faceData?.perception ?? null} cameraRunning={!!primary} />
                <FaceInfo primary={primary} faces={faceData?.faces ?? []} cameraRunning={!LIVE || camera.running} />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
