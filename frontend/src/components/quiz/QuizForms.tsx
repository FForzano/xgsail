import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import type { QuizIcon, QuizManagedTopic, QuizQuestion, QuizTopicFields, UUID } from "@/types";
import { quizService } from "@/services/quiz";
import { useQuizWrite } from "@/hooks/useQuiz";
import {
  toQuestionFields,
  toQuestionForm,
  parseFigure,
  parseOptionFigures,
  type QuestionForm,
} from "@/components/quiz/questionForm";
import { FigureView } from "@/components/quiz/FigureView";
import { QUIZ_ICONS } from "@/components/quiz/labels";
import { Button } from "@/components/ui/Button";
import { InputField, TextAreaField } from "@/components/ui/InputField";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import styles from "./QuizForms.module.css";

export function DeleteDialog(props: {
  message: string;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return <ConfirmDialog title={t("common.delete")} confirmLabel={t("common.delete")} {...props} />;
}

export function TopicModal({
  topic,
  nextPosition,
  onClose,
  onRemoved,
}: {
  topic: QuizManagedTopic | null;
  nextPosition: number;
  onClose: () => void;
  onRemoved: () => void;
}) {
  const { t } = useTranslation();
  const [form, setForm] = useState<QuizTopicFields>(() => ({
    title_it: topic?.title_it ?? "",
    title_en: topic?.title_en ?? "",
    description_it: topic?.description_it ?? "",
    description_en: topic?.description_en ?? "",
    icon: topic?.icon ?? "boat",
    position: topic?.position ?? nextPosition,
    published: topic?.published ?? false,
  }));
  const set = (patch: Partial<QuizTopicFields>) => setForm((f) => ({ ...f, ...patch }));
  const [confirming, setConfirming] = useState(false);
  const save = useQuizWrite(
    (body: QuizTopicFields) => quizService.saveTopic(topic?.id ?? null, body),
    onClose,
  );
  const remove = useQuizWrite(quizService.removeTopic, () => {
    onClose();
    onRemoved();
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({
      ...form,
      title_en: form.title_en || null,
      description_it: form.description_it || null,
      description_en: form.description_en || null,
    });
  };

  return (
    <Modal
      title={t(topic ? "admin.quizAdmin.editTopic" : "admin.quizAdmin.newTopic")}
      onClose={onClose}
    >
      <form onSubmit={submit}>
        <InputField
          label={t("admin.quizAdmin.titleIt")}
          id="qt-title-it"
          required
          maxLength={80}
          value={form.title_it}
          onChange={(e) => set({ title_it: e.target.value })}
        />
        <InputField
          label={t("admin.quizAdmin.titleEn")}
          id="qt-title-en"
          maxLength={80}
          value={form.title_en ?? ""}
          onChange={(e) => set({ title_en: e.target.value })}
        />
        <InputField
          label={t("admin.quizAdmin.descIt")}
          id="qt-desc-it"
          maxLength={200}
          value={form.description_it ?? ""}
          onChange={(e) => set({ description_it: e.target.value })}
        />
        <InputField
          label={t("admin.quizAdmin.descEn")}
          id="qt-desc-en"
          maxLength={200}
          value={form.description_en ?? ""}
          onChange={(e) => set({ description_en: e.target.value })}
        />
        <Select
          label={t("admin.quizAdmin.icon")}
          id="qt-icon"
          value={form.icon}
          onChange={(e) => set({ icon: e.target.value as QuizIcon })}
        >
          {(Object.keys(QUIZ_ICONS) as QuizIcon[]).map((icon) => (
            <option key={icon} value={icon}>
              {t(`admin.quizAdmin.icons.${icon}`)}
            </option>
          ))}
        </Select>
        <InputField
          label={t("admin.quizAdmin.position")}
          id="qt-position"
          type="number"
          min={0}
          value={form.position}
          onChange={(e) => set({ position: Number(e.target.value) })}
        />
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={form.published}
            onChange={(e) => set({ published: e.target.checked })}
          />
          {t("admin.quizAdmin.published")}
        </label>
        <div className="sf-form__actions">
          {topic && (
            <Button type="button" variant="danger" onClick={() => setConfirming(true)}>
              {t("common.delete")}
            </Button>
          )}
          <Button type="submit" disabled={save.isPending}>
            {t("common.save")}
          </Button>
        </div>
      </form>
      {confirming && topic && (
        <DeleteDialog
          message={t("admin.quizAdmin.deleteTopic")}
          busy={remove.isPending}
          onConfirm={() => remove.mutate(topic.id)}
          onClose={() => setConfirming(false)}
        />
      )}
    </Modal>
  );
}

export function QuestionModal({
  topicId,
  question,
  onClose,
}: {
  topicId: UUID | null;
  question: QuizQuestion | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [form, setForm] = useState<QuestionForm>(() => toQuestionForm(question));
  const set = (patch: Partial<QuestionForm>) => setForm((f) => ({ ...f, ...patch }));
  const setAt = (key: "options" | "optionsEn", i: number, value: string) =>
    setForm((f) => ({ ...f, [key]: f[key].map((o, n) => (n === i ? value : o)) }));
  const [problem, setProblem] = useState<
    "needOptions" | "needEnglish" | "badFigure" | "badOptionFigures" | null
  >(null);
  const save = useQuizWrite(
    (body: Parameters<typeof quizService.saveQuestion>[1]) =>
      quizService.saveQuestion(question?.id ?? null, body),
    onClose,
  );

  const preview = parseFigure(form.figure);
  const optionPreview = parseOptionFigures(form.optionFigures);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const result = toQuestionFields(topicId, form);
    if (typeof result === "string") return setProblem(result);
    setProblem(null);
    save.mutate(result);
  };

  return (
    <Modal
      title={t(question ? "admin.quizAdmin.editQuestion" : "admin.quizAdmin.newQuestion")}
      onClose={onClose}
      size="wide"
    >
      <form onSubmit={submit}>
        <TextAreaField
          label={t("admin.quizAdmin.prompt")}
          id="qq-prompt"
          required
          maxLength={500}
          value={form.prompt}
          onChange={(e) => set({ prompt: e.target.value })}
        />
        <fieldset className={styles.options}>
          <legend>{t("admin.quizAdmin.options")}</legend>
          {form.options.map((option, i) => (
            <div key={i} className={styles.option}>
              <input
                type="radio"
                name="qq-correct"
                checked={form.correct === i}
                aria-label={t("admin.quizAdmin.markRight", { n: i + 1 })}
                onChange={() => set({ correct: i })}
              />
              <input
                className="sf-field__input"
                maxLength={200}
                value={option}
                aria-label={t("admin.quizAdmin.option", { n: i + 1 })}
                placeholder={t("admin.quizAdmin.option", { n: i + 1 })}
                onChange={(e) => setAt("options", i, e.target.value)}
              />
            </div>
          ))}
        </fieldset>
        <TextAreaField
          label={t("admin.quizAdmin.explanation")}
          id="qq-explanation"
          maxLength={1000}
          value={form.explanation}
          onChange={(e) => set({ explanation: e.target.value })}
        />
        <details className={styles.english}>
          <summary>{t("admin.quizAdmin.english")}</summary>
          <TextAreaField
            label={t("admin.quizAdmin.prompt")}
            id="qq-prompt-en"
            maxLength={500}
            value={form.promptEn}
            onChange={(e) => set({ promptEn: e.target.value })}
          />
          {form.optionsEn.map((option, i) => (
            <InputField
              key={i}
              label={t("admin.quizAdmin.option", { n: i + 1 })}
              id={`qq-option-en-${i}`}
              maxLength={200}
              value={option}
              onChange={(e) => setAt("optionsEn", i, e.target.value)}
            />
          ))}
          <TextAreaField
            label={t("admin.quizAdmin.explanation")}
            id="qq-explanation-en"
            maxLength={1000}
            value={form.explanationEn}
            onChange={(e) => set({ explanationEn: e.target.value })}
          />
        </details>
        <details className={styles.english} open={!!form.figure || !!form.optionFigures}>
          <summary>{t("admin.quizAdmin.figure")}</summary>
          <TextAreaField
            label={t("admin.quizAdmin.figureJson")}
            id="qq-figure"
            rows={8}
            maxLength={6000}
            spellCheck={false}
            value={form.figure}
            onChange={(e) => set({ figure: e.target.value })}
          />
          {preview && <FigureView figure={preview} />}
          <TextAreaField
            label={t("admin.quizAdmin.optionFiguresJson")}
            id="qq-option-figures"
            rows={6}
            maxLength={12000}
            spellCheck={false}
            value={form.optionFigures}
            onChange={(e) => set({ optionFigures: e.target.value })}
          />
          {Array.isArray(optionPreview) &&
            optionPreview.map((f, i) => f && <FigureView key={i} figure={f} />)}
        </details>
        <InputField
          label={t("admin.quizAdmin.source")}
          id="qq-source"
          maxLength={100}
          value={form.source}
          onChange={(e) => set({ source: e.target.value })}
        />
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={form.published}
            onChange={(e) => set({ published: e.target.checked })}
          />
          {t("admin.quizAdmin.published")}
        </label>
        {problem && (
          <p className="sf-form__error" role="alert">
            {t(`admin.quizAdmin.${problem}`)}
          </p>
        )}
        <div className="sf-form__actions">
          <Button type="submit" disabled={save.isPending}>
            {t("common.save")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
