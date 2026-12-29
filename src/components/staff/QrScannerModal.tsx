"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";

interface QrScannerModalProps {
  open: boolean;
  onClose: () => void;
  onScan: (decodedText: string) => void;
}

export function QrScannerModal({ open, onClose, onScan }: QrScannerModalProps) {
  const [cameraError, setCameraError] = useState<string | null>(null);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    async function startCamera() {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;
        setCameraError(null);
        const scanner = new Html5Qrcode("char-qr-reader");
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          (decodedText) => {
            if (cancelled) return;
            void scanner
              .stop()
              .catch(() => {})
              .finally(() => {
                try {
                  scanner.clear();
                } catch {
                  // Ignore cleanup error
                }
                scannerRef.current = null;
                onScan(decodedText);
                onClose();
              });
          },
          () => {
            // Ignore frame-by-frame decode misses
          }
        );
      } catch (err) {
        if (!cancelled) {
          setCameraError(
            err instanceof Error
              ? err.message
              : "Camera unavailable on this device. Use manual 10-digit phone lookup instead."
          );
        }
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      const active = scannerRef.current;
      scannerRef.current = null;
      if (active) {
        void active
          .stop()
          .catch(() => {})
          .finally(() => {
            try {
              active.clear();
            } catch {
              // Ignore
            }
          });
      }
    };
  }, [open, onClose, onScan]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-[#fed7aa] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#fed7aa] bg-[#fff7ed] px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1f2937]">
            <Camera className="h-4 w-4 text-[#b93815]" />
            <span>Scan Guest Member QR</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="rounded-full p-1 text-[#4b5563] hover:bg-white hover:text-[#1f2937]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5">
          <div
            id="char-qr-reader"
            className="overflow-hidden rounded-2xl border border-gray-200 bg-black min-h-[260px]"
          />
          {cameraError && (
            <div
              role="alert"
              className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
            >
              {cameraError}
            </div>
          )}
          <p className="mt-3 text-center text-xs text-[#4b5563]">
            Point camera at the guest&apos;s Member QR on their Offers tab
            (e.g., <span className="font-mono font-semibold">CHAR-9842</span>).
          </p>
        </div>
      </div>
    </div>
  );
}
