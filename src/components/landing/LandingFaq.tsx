"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { FaqItem } from "./landing-data";

interface LandingFaqProps {
  items: FaqItem[];
}

export default function LandingFaq({ items }: LandingFaqProps) {
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);
  const panelRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    for (const item of items) {
      const panel = panelRefs.current[item.id];
      if (!panel) continue;

      if (openId === item.id) {
        panel.removeAttribute("hidden");
      } else {
        panel.setAttribute("hidden", "until-found");
      }
    }
  }, [items, openId]);

  useEffect(() => {
    const cleanups: Array<() => void> = [];

    for (const item of items) {
      const panel = panelRefs.current[item.id];
      if (!panel) continue;

      const handleBeforeMatch = () => {
        setOpenId(item.id);
      };

      panel.addEventListener("beforematch", handleBeforeMatch);
      cleanups.push(() => {
        panel.removeEventListener("beforematch", handleBeforeMatch);
      });
    }

    return () => {
      for (const cleanup of cleanups) {
        cleanup();
      }
    };
  }, [items]);

  return (
    <div className="divide-y divide-[#dce5f0] border-y border-[#dce5f0]">
      {items.map((item) => {
        const isOpen = openId === item.id;
        const buttonId = `faq-button-${item.id}`;
        const panelId = `faq-panel-${item.id}`;

        return (
          <div key={item.id}>
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenId(isOpen ? null : item.id)}
                className="flex min-h-14 w-full items-center justify-between gap-4 py-4 text-left text-[#091326] transition hover:text-[#1649d8]"
              >
                <span className="text-sm font-semibold sm:text-base">
                  {item.question}
                </span>
                <ChevronDown
                  size={18}
                  aria-hidden="true"
                  className={`shrink-0 text-[#0e7490] transition-transform duration-200 ${
                    isOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
            </h3>

            {/* Apply padding/typography on inner child so hidden="until-found" collapses cleanly */}
            <div
              ref={(el) => {
                panelRefs.current[item.id] = el;
              }}
              id={panelId}
              aria-labelledby={buttonId}
              hidden={!isOpen}
            >
              <div className="landing-prose pb-5 text-sm leading-6 text-slate-600">
                {item.answer}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
