"use client";

import { CKEditor } from "@ckeditor/ckeditor5-react";
import {
  ClassicEditor,
  Essentials,
  Paragraph,
  Bold,
  Italic,
  List,
  Link,
  AutoLink,
  Heading,
  Table,
  TableToolbar,
  Image,
  ImageToolbar,
  ImageUpload,
  ImageInsert,
  ImageResize,
  Base64UploadAdapter,
} from "ckeditor5";

import "ckeditor5/ckeditor5.css";

export default function CKEditorComponent({
  value,
  onChange,
}: {
  value: string;
  onChange: (text: string) => void;
}) {
  return (
    <div className="prose max-w-none">
      <CKEditor
        editor={ClassicEditor}
        config={{
          licenseKey: "GPL",
          plugins: [
            Essentials,
            Paragraph,
            Bold,
            Italic,
            List,
            Link,
            AutoLink,
            Heading,
            Table,
            TableToolbar,
            Image,
            ImageToolbar,
            ImageUpload,
            ImageInsert,
            ImageResize,
            Base64UploadAdapter,
          ],
          toolbar: [
            "heading",
            "|",
            "bold",
            "italic",
            "|",
            "bulletedList",
            "numberedList",
            "|",
            "insertTable",
            "insertImage",
            "link",
            "|",
            "undo",
            "redo",
          ],
          table: {
            contentToolbar: ["tableColumn", "tableRow", "mergeTableCells"],
          },
          image: {
            toolbar: [
              "imageTextAlternative",
              "toggleImageCaption",
              "imageStyle:inline",
              "imageStyle:block",
              "imageStyle:side",
            ],
          },
          placeholder: "Nhập mô tả công việc...",
        }}
        data={value || ""}
        onChange={(event, editor) => {
          const data = editor.getData();
          onChange(data);
        }}
      />
      <style>{`
        .ck-editor__editable_inline {
          min-height: 150px;
          padding: 24px !important;
        }
        .ck-editor__editable_inline figure.table {
          margin-left: 0 !important;
          margin-right: auto !important;
        }
      `}</style>
    </div>
  );
}
