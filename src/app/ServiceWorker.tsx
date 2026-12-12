"use client";
import { useEffect } from "react";
import { registrarServiceWorker } from "@/lib/offline";

export default function ServiceWorker() {
  useEffect(() => {
    void registrarServiceWorker();
  }, []);
  return null;
}
