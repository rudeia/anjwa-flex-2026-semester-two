(() => {
  const editor = document.getElementById("reflection-editor");
  const groups = Array.from(editor.querySelectorAll("[data-kind]"));
  const number = document.getElementById("reflection-number");
  const studentName = document.getElementById("reflection-name");
  const activity = document.getElementById("reflection-activity");
  const detail = document.getElementById("reflection-detail");
  const detailNote = document.getElementById("reflection-detail-note");
  const download = document.getElementById("reflection-download");
  const goToQuestions = document.getElementById("reflection-go");
  const status = document.getElementById("reflection-status");

  function updateFields() {
    const selected = editor.elements["reflection-kind"].value;
    for (const group of groups) {
      group.hidden = group.disabled = group.dataset.kind !== selected;
    }
    goToQuestions.hidden = !selected;
    detail.required = activity.value === "기타";
    if (!detail.required) detail.setCustomValidity("");
    detailNote.textContent = detail.required ? "(필수)" : "(선택)";
  }

  editor.addEventListener("change", updateFields);
  goToQuestions.addEventListener("click", () => {
    const activeGroup = groups.find((group) => !group.hidden);
    if (activeGroup) {
      activeGroup.focus({ preventScroll: true });
      activeGroup.scrollIntoView();
    }
  });
  editor.addEventListener("input", (event) => {
    event.target.setCustomValidity?.("");
    status.textContent = "";
  });
  editor.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (download.disabled) return;
    for (const field of [number, studentName, detail]) {
      field.setCustomValidity(field.required && !field.value.trim() ? "내용을 입력해 주세요." : "");
    }
    if (!editor.reportValidity()) return;
    const group = groups.find((item) => !item.disabled);
    const activityName = detail.value.trim();
    const answers = Array.from(group.querySelectorAll("textarea"), (input) => ({
      label: input.labels[0].textContent,
      value: input.value.trim(),
    }));
    download.disabled = true;
    status.textContent = "PDF를 만들고 있습니다.";
    try {
      await window.downloadReflectionPdf({
        studentNumber: number.value.trim(),
        name: studentName.value.trim(),
        activity: [activity.value, activityName].filter(Boolean).join(" · "),
        kind: group.querySelector("legend").textContent,
        answers,
        competencies: Array.from(editor.querySelectorAll('input[name="competency"]:checked'), (box) => box.value),
        scene: document.getElementById("reflection-scene").value.trim(),
      });
      status.textContent = "PDF를 만들었습니다. 파일을 확인한 뒤 아래 제출 안내를 따라 주세요.";
    } catch (error) {
      status.textContent = error.message || "PDF를 만들지 못했습니다. 다시 시도해 주세요.";
    } finally {
      download.disabled = false;
    }
  });

  updateFields();
  window.addEventListener("pageshow", updateFields);
  download.disabled = typeof window.downloadReflectionPdf !== "function";
  if (download.disabled) status.textContent = "PDF 기능을 불러오지 못했습니다. 작성을 시작하기 전에 페이지를 새로고침해 주세요.";
})();
