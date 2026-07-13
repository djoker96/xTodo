"use client";

import dynamic from "next/dynamic";

const CKEditorComponent = dynamic(() => import("./CKEditorComponent"), {
  ssr: false,
  loading: () => (
    <div className="p-4 border rounded-md text-sm text-muted-foreground min-h-[150px]">
      Đang tải trình soạn thảo...
    </div>
  ),
});

export default function TaskEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (text: string) => void;
}) {
  return <CKEditorComponent value={value} onChange={onChange} />;
}
