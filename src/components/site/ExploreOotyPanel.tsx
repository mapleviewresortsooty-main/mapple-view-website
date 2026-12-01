"use client";

import { useState } from "react";
import Image from "next/image";
import Icon from "@/components/ui/Icon";
import { attractions } from "@/lib/ooty";

export default function ExploreOotyPanel({ images }: { images: string[] }) {
  const [active, setActive] = useState(0);
  const current = attractions[active];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Horizontally scrollable strip on phones; vertical list on desktop */}
      <div className="-mx-4 overflow-x-auto px-4 pb-1 lg:hidden">
        <div className="flex w-max gap-2">
          {attractions.map((a, i) => {
            const isActive = i === active;
            return (
              <button
                key={a.title}
                type="button"
                onClick={() => setActive(i)}
                className={`flex shrink-0 items-center gap-2 whitespace-nowrap border px-4 py-3 transition-colors ${
                  isActive
                    ? "border-petrol-300 bg-stone text-ink"
                    : "border-stone/25 text-stone/80 hover:text-stone"
                }`}
              >
                <Icon
                  name={a.icon}
                  className={`text-lg ${isActive ? "text-petrol-500" : "text-petrol-300"}`}
                />
                <span className="text-sm font-medium">{a.title}</span>
                <span className="label-caps text-[10px] text-petrol-400">
                  {a.proximity}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="hidden flex-col gap-2 lg:col-span-5 lg:flex">
        {attractions.map((a, i) => {
          const isActive = i === active;
          return (
            <button
              key={a.title}
              type="button"
              onClick={() => setActive(i)}
              className={`flex items-center gap-4 border-l-2 px-4 py-3 text-left transition-colors ${
                isActive
                  ? "border-petrol-300 bg-stone text-ink"
                  : "border-transparent text-stone/80 hover:bg-stone/10 hover:text-stone"
              }`}
            >
              <Icon
                name={a.icon}
                className={`text-xl ${isActive ? "text-petrol-500" : "text-petrol-300"}`}
              />
              <span className="min-w-0 flex-1 truncate whitespace-nowrap font-display text-base font-medium">{a.title}</span>
              <span
                className={`label-caps shrink-0 text-xs ${
                  isActive ? "text-petrol-500" : "text-petrol-300"
                }`}
              >
                {a.proximity}
              </span>
            </button>
          );
        })}
      </div>
      <div className="relative min-h-[320px] overflow-hidden border border-stone/15 bg-charcoal-light sm:min-h-[400px] lg:col-span-7">
        {/* Every photo stays mounted so the browser fetches them all when the
            section nears the viewport — switching attractions is then
            instant instead of starting a fresh download per click. */}
        {attractions.map((a, i) => (
          <Image
            key={a.title}
            src={images[i] ?? a.image}
            alt={i === active ? a.title : ""}
            aria-hidden={i !== active}
            fill
            sizes="(min-width: 1024px) 55vw, 100vw"
            className={`object-cover transition-opacity duration-500 motion-reduce:transition-none ${
              i === active ? "opacity-100" : "opacity-0"
            }`}
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-t from-charcoal via-charcoal/35 to-transparent" />
        <div className="relative flex h-full min-h-[320px] flex-col justify-end p-6 sm:min-h-[400px] sm:p-8 lg:p-10">
          <h3 className="font-display text-2xl font-normal text-stone sm:text-3xl">
            {current.title}
          </h3>
          <p className="mt-3 max-w-lg text-sm font-normal leading-relaxed text-stone/85">
            {current.desc}
          </p>
        </div>
      </div>
    </div>
  );
}
