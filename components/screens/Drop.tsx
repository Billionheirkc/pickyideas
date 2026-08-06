"use client";

import { useEffect, useState } from "react";
import { DROP_MSGS } from "@/lib/mock-data";

const DROP_BOXES = [
  { art: "/assets/box-common.png", delay: "0s" },
  { art: "/assets/box-rare.png", delay: ".38s" },
  { art: "/assets/box-common.png", delay: ".76s" },
];

export default function Drop() {
  const [msgIdx, setMsgIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setMsgIdx((i) => (i + 1) % DROP_MSGS.length), 950);
    return () => clearInterval(id);
  }, []);

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 30, minHeight: "100dvh" }}>
      <div style={{ width: 250 }}>
        <div style={{ display: "flex", gap: 14, justifyContent: "center", alignItems: "flex-end", height: 110 }}>
          {DROP_BOXES.map((b, i) => (
            <div key={i} style={{ width: 70, animation: `boxDrop 1s cubic-bezier(.3,.9,.4,1) both`, animationDelay: b.delay }}>
              <div
                style={{
                  width: "100%",
                  aspectRatio: "520/549",
                  backgroundImage: `url('${b.art}')`,
                  backgroundSize: "contain",
                  backgroundRepeat: "no-repeat",
                  backgroundPosition: "center",
                  filter: "drop-shadow(0 10px 14px rgba(0,0,0,.55))",
                }}
              />
            </div>
          ))}
        </div>
        <div style={{ height: 9, borderRadius: 3, background: "linear-gradient(180deg,#2e2e2e,#191919)", boxShadow: "0 6px 10px rgba(0,0,0,.6)" }} />
      </div>
      <div style={{ fontFamily: "var(--font-baloo)", fontWeight: 700, fontSize: 17, color: "#9fd9ff" }}>{DROP_MSGS[msgIdx]}</div>
    </div>
  );
}
