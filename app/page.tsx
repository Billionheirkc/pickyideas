"use client";

import dynamic from "next/dynamic";

const PickyApp = dynamic(() => import("@/components/PickyApp"), {
  ssr: false,
  loading: () => <div style={{ minHeight: "100dvh", background: "#0e0e0e" }} />,
});

export default function Home() {
  return <PickyApp />;
}
