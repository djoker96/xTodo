"use client";

import { create } from "zustand";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type AppDialogOptions = {
  title: string;
  description: string;
  ctaLabel?: string;
};

type AppDialogState = AppDialogOptions & {
  open: boolean;
  show: (options: AppDialogOptions) => void;
  close: () => void;
};

const useAppDialog = create<AppDialogState>((set) => ({
  open: false,
  title: "",
  description: "",
  ctaLabel: "Đóng",
  show: (options) => set({ ...options, open: true }),
  close: () => set({ open: false }),
}));

export const showAppDialog = (options: AppDialogOptions) => {
  useAppDialog.getState().show(options);
};

export function AppDialog() {
  const { open, title, description, ctaLabel, close } = useAppDialog();

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) close();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" onClick={close} autoFocus>
            {ctaLabel || "Đóng"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
