"use client";

import { useRef, useState } from "react";
import { Menu } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

// Sheet navigasi mondai untuk layar kecil. Isinya (daftar mondai, lembar
// jawaban) dirender pemanggil. Sheet ditutup begitu sebuah tautan di dalamnya
// diklik: di mode baca komponen ini tinggal di layout yang tidak ikut
// dipasang ulang saat pindah mondai, jadi ia tidak tertutup dengan sendirinya.
export function QuestionNavMobile({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  // Ditutup karena tautan: fokus tidak dikembalikan ke tombol pemicu, supaya
  // halaman tidak tergulung balik dari soal tujuan (`#q-<n>`) ke tombol itu.
  const closedByLink = useRef(false);

  return (
    <div className="lg:hidden">
      <Sheet
        open={open}
        onOpenChange={(next) => {
          if (next) closedByLink.current = false;
          setOpen(next);
        }}
      >
        <SheetTrigger render={<button type="button" className="neo-button min-h-10 bg-white px-3 py-2 text-xs text-black" />}>
          <Menu className="size-4" />
          Pilih Mondai & Lembar Jawaban
        </SheetTrigger>
        <SheetContent side="left" className="w-80" finalFocus={() => !closedByLink.current}>
          <SheetHeader>
            <SheetTitle>Navigasi Mondai</SheetTitle>
          </SheetHeader>
          <div
            className="overflow-y-auto px-4 pb-4 space-y-4"
            onClick={(event) => {
              if (!(event.target as Element).closest("a[href]")) return;
              closedByLink.current = true;
              setOpen(false);
            }}
          >
            {children}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
