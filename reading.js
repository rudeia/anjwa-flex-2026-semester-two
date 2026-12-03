(() => {
  const editor = document.getElementById("reading-editor");
  const groups = Array.from(editor.querySelectorAll("[data-reading-path]"));
  const button = editor.querySelector('button[type="submit"]');
  const status = editor.querySelector('[role="status"]');
  const fields = editor.elements;
  const reviewReference = document.getElementById("reading-review-reference");
  const reviewPreview = document.getElementById("reading-review-preview");
  const emptyReview = reviewPreview.textContent;

  function updateReviewPreview() {
    const review = fields.review.value;
    reviewPreview.textContent = review.trim() ? review : emptyReview;
  }

  function updatePath() {
    for (const group of groups) {
      group.hidden = group.disabled = group.dataset.readingPath !== fields.readingPath.value;
    }
  }

  fields.review.addEventListener("input", updateReviewPreview);
  reviewReference.addEventListener("toggle", updateReviewPreview);
  editor.addEventListener("change", updatePath);
  editor.addEventListener("input", (event) => {
    event.target.setCustomValidity?.("");
    status.textContent = "";
  });
  editor.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    for (const field of editor.querySelectorAll('input[type="text"]:enabled, textarea:enabled')) {
      field.setCustomValidity(field.required && !field.value.trim() ? "내용을 입력해 주세요." : "");
    }
    if (!editor.reportValidity()) return;
    const selected = groups.find((group) => !group.disabled);
    const number = fields.studentNumber.value.trim();
    const name = fields.studentName.value.trim();
    const sections = [
      { label: "학번", value: number },
      { label: "이름", value: name },
      { label: "책 제목", value: fields.bookTitle.value.trim() },
      { label: "저자", value: fields.author.value.trim() },
      { label: "연계 교과목", value: fields.subject.value.trim() },
      { label: "교과 연계 독후감", value: fields.review.value.trim() },
      { label: "선택 활동", value: selected.querySelector("legend").textContent },
      ...Array.from(selected.querySelectorAll("textarea"), (field) => ({
        label: field.labels[0].textContent,
        value: field.value.trim(),
      })),
    ];
    button.disabled = true;
    status.textContent = "PDF를 만들고 있습니다.";
    try {
      await window.downloadSchoolPdf({ title: "교과 연계 진로 독서", filename: number + "_" + name + "_진로독서", sections });
      status.textContent = "PDF를 만들었습니다. 파일을 확인한 뒤 진로 독서 제출 폼에 첨부해 주세요.";
    } catch (error) {
      status.textContent = error.message || "PDF를 만들지 못했습니다. 다시 시도해 주세요.";
    } finally {
      button.disabled = false;
    }
  });
  updatePath();
  updateReviewPreview();
  window.addEventListener("pageshow", () => {
    updatePath();
    updateReviewPreview();
  });
  button.disabled = typeof window.downloadSchoolPdf !== "function";
  if (button.disabled) status.textContent = "PDF 기능을 불러오지 못했습니다. 작성을 시작하기 전에 페이지를 새로고침해 주세요.";
})();
