(() => {
  "use strict";

  const width = 595.28;
  const height = 841.89;
  const margin = 46;
  const column = width - margin * 2;
  const limit = 10_000_000;
  const scale = 2.5;
  const font = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans CJK KR", "Noto Sans KR", sans-serif';
  const styles = {
    title: { size: 23, weight: 700, line: 33, color: "#162e42" },
    label: { size: 12, weight: 700, line: 21, color: "#174562" },
    body: { size: 11.5, weight: 400, line: 18, color: "#17232b" },
    footer: { size: 9, weight: 400, line: 14, color: "#475663" }
  };
  const graphemes = typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter("ko", { granularity: "grapheme" }) : null;

  function selectFont(context, style) {
    context.font = style.weight + " " + style.size + "px " + font;
  }

  function* wrap(text, context) {
    const charWidths = new Map();
    for (const paragraph of String(text).replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n")) {
      let line = [];
      let lineWidth = 0;
      let lastBreak = 0;
      const segments = graphemes ? graphemes.segment(paragraph) : paragraph;
      for (const segment of segments) {
        const char = graphemes ? segment.segment : segment;
        if (!charWidths.has(char)) charWidths.set(char, context.measureText(char).width);
        const charWidth = charWidths.get(char);
        if (line.length && lineWidth + charWidth > column) {
          const breakAt = lastBreak || line.length;
          yield line.slice(0, breakAt).join("");
          line = line.slice(breakAt);
          lineWidth = line.reduce((sum, item) => sum + charWidths.get(item), 0);
          lastBreak = 0;
        }
        line.push(char);
        lineWidth += charWidth;
        if (/\s/u.test(char)) lastBreak = line.length;
      }
      yield line.join("");
    }
  }

  function layout(data, context) {
    const pages = [[]];
    const bottom = height - 58;
    let y = margin;
    function ensure(space) {
      if (y + space <= bottom) return;
      pages.push([]);
      y = margin;
    }
    function write(value, style) {
      selectFont(context, style);
      for (const text of wrap(value, context)) {
        ensure(style.line);
        pages[pages.length - 1].push({ text, x: margin, y: y + style.size, style });
        y += style.line;
      }
    }
    function section(label, value) {
      if (!String(value ?? "").trim()) return;
      y += 7;
      ensure(styles.label.line + styles.body.line);
      write(label, styles.label);
      write(value, styles.body);
    }
    write(data.title, styles.title);
    for (const { label, value } of data.sections) section(label, value);
    for (const [index, lines] of pages.entries()) {
      lines.push({
        text: (index + 1) + " / " + pages.length, x: margin, y: height - 29, style: styles.footer
      });
    }
    return pages;
  }

  // Mirror each visible line with its Unicode ActualText so a PDF reader can
  // find/copy Korean even on a device that lacks the student's system font.
  function unicodeHex(text) {
    let result = "FEFF";
    for (let i = 0; i < text.length; i++) {
      result += text.charCodeAt(i).toString(16).padStart(4, "0");
    }
    return result;
  }

  function searchableText(lines, context) {
    const commands = ["q", width + " 0 0 " + height + " 0 0 cm", "/PageImage Do", "Q", "BT", "3 Tr"];
    for (const { text, x, y, style } of lines) {
      if (!text.trim()) continue;
      selectFont(context, style);
      const visibleWidth = Math.min(column, context.measureText(text).width);
      // The placeholder has the same horizontal extent as the visible line.
      // Its text content is replaced by the marked span in conforming readers.
      commands.push(
        "/Span << /ActualText <" + unicodeHex(text) + "> >> BDC",
        "/F1 " + style.size + " Tf",
        (visibleWidth / (style.size * 0.667)).toFixed(5) + " 0 0 1 " + x + " " + (height - y).toFixed(2) + " Tm",
        "(A) Tj", "EMC"
      );
    }
    commands.push("ET");
    return commands.join("\n");
  }

  async function rasterize(canvas, context, lines) {
    context.save();
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width / scale, canvas.height / scale);
    for (const { text, x, y, style } of lines) {
      selectFont(context, style);
      context.fillStyle = style.color;
      context.fillText(text, x, y, column);
    }
    context.restore();

    if (typeof CompressionStream === "function") {
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      const gray = new Uint8Array(canvas.width * canvas.height);
      // One channel is sufficient for a printed school form. White space
      // compresses well, while the full eight bits preserve antialiasing.
      for (let i = 0; i < gray.length; i++) gray[i] = pixels[i * 4 + 1];
      const stream = new Blob([gray]).stream().pipeThrough(new CompressionStream("deflate"));
      return { blob: await new Response(stream).blob(), filter: "/FlateDecode", space: "/DeviceGray" };
    }
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(result => result ? resolve(result) : reject(new Error("PDF 페이지를 만들 수 없습니다.")), "image/jpeg", 0.86);
    });
    return { blob, filter: "/DCTDecode", space: "/DeviceRGB" };
  }

  function streamObject(settings, data) {
    const blob = data instanceof Blob ? data : new Blob([data]);
    return new Blob(["<< " + settings + " /Length " + blob.size + " >>\nstream\n", blob, "\nendstream"]);
  }

  async function createDocument(data) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    const context = canvas.getContext("2d", { alpha: false, willReadFrequently: true });
    if (!context) throw new Error("이 브라우저에서는 PDF 페이지를 만들 수 없습니다.");
    try {
      const pages = layout(data, context);
      const header = new Blob(["%PDF-1.7\n", new Uint8Array([37, 226, 227, 207, 211, 10])]);
      const parts = [header];
      const offsets = [0];
      let size = header.size;
      function appendObject(body) {
        const id = offsets.length;
        offsets.push(size);
        const blob = new Blob([id + " 0 obj\n", body, "\nendobj\n"]);
        parts.push(blob);
        size += blob.size;
      }
      function checkSize(bytes) {
        if (bytes >= limit) throw new Error("PDF 파일이 10MB를 넘습니다. 답변 길이를 조정한 뒤 다시 내려받아 주세요.");
      }
      appendObject("<< /Type /Catalog /Pages 2 0 R /Lang (ko-KR) >>");
      const references = pages.map((_, index) => (4 + index * 3) + " 0 R");
      appendObject("<< /Type /Pages /Count " + pages.length + " /Kids [" + references.join(" ") + "] >>");
      appendObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
      for (const [index, lines] of pages.entries()) {
        const imageId = 5 + index * 3;
        const image = await rasterize(canvas, context, lines);
        appendObject("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + width + " " + height +
          "] /Resources << /XObject << /PageImage " + imageId + " 0 R >> /Font << /F1 3 0 R >> >> /Contents " +
          (imageId + 1) + " 0 R >>");
        appendObject(streamObject("/Type /XObject /Subtype /Image /Width " + canvas.width + " /Height " + canvas.height +
          " /ColorSpace " + image.space + " /BitsPerComponent 8 /Filter " + image.filter, image.blob));
        appendObject(streamObject("", searchableText(lines, context)));
        checkSize(size);
      }
      const entries = offsets.slice(1).map(offset => String(offset).padStart(10, "0") + " 00000 n \n");
      parts.push("xref\n0 " + offsets.length + "\n0000000000 65535 f \n" + entries.join("") +
        "trailer\n<< /Size " + offsets.length + " /Root 1 0 R >>\nstartxref\n" + size + "\n%%EOF\n");
      const blob = new Blob(parts, { type: "application/pdf" });
      checkSize(blob.size);
      return { blob, pageCount: pages.length };
    } finally {
      canvas.width = canvas.height = 1;
    }
  }

  async function downloadSchoolPdf(data) {
    const { blob, pageCount } = await createDocument(data);
    const stem = String(data.filename || data.title || "기록").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").slice(0, 110);
    const filename = (stem.replace(/[. ]+$/, "") || "기록") + ".pdf";
    // The same Blob URL download used by the curriculum helper's
    // FileSaveUtils fallback works on file:// as well as HTTPS.
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    try {
      link.click();
    } finally {
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
    return { saved: true, method: "download", filename, pageCount, bytes: blob.size };
  }

  async function downloadReflectionPdf(data) {
    return downloadSchoolPdf({
      title: "개인 자기평가서",
      filename: [data.studentNumber, data.name, "자기평가서"].filter(Boolean).join("_"),
      sections: [
        { label: "학번", value: data.studentNumber },
        { label: "이름", value: data.name },
        { label: "활동명", value: data.activity },
        { label: "작성 양식", value: data.kind },
        ...data.answers,
        { label: "강조하고 싶은 역량", value: data.competencies.join(", ") },
        { label: "강조하고 싶은 장면", value: data.scene }
      ]
    });
  }

  window.downloadSchoolPdf = downloadSchoolPdf;
  window.downloadReflectionPdf = downloadReflectionPdf;
})();
