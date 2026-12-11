import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Pencil, Sun, Trash2 } from "lucide-react";
import type { QuizManagedTopic, QuizQuestion, UUID } from "@/types";
import { quizKeys, quizService } from "@/services/quiz";
import { DeleteDialog, QuestionModal, TopicModal } from "@/components/quiz/QuizForms";
import { useQuizWrite } from "@/hooks/useQuiz";
import { pickLang, QUIZ_ICONS } from "@/components/quiz/labels";
import { Button } from "@/components/ui/Button";
import { Section } from "@/components/ui/Section";
import { Spinner } from "@/components/ui/Spinner";
import { EmptyState } from "@/components/ui/EmptyState";
import styles from "./QuizAdminPage.module.css";

const DAILY = "daily";

/** One topic's questions, or the question-of-the-day pool when ``topic`` is undefined. */
function Detail(props: {
  topic: QuizManagedTopic | undefined;
  onBack: () => void;
  onEditTopic: () => void;
}) {
  const { topic, onBack, onEditTopic } = props;
  const { t, i18n } = useTranslation();
  return (
    <>
      <Button variant="ghost" className={`sf-btn--sm ${styles.back}`} onClick={onBack}>
        <ChevronLeft size={16} aria-hidden="true" />
        {t("admin.quizAdmin.back")}
      </Button>
      {topic ? (
        <Questions
          topicId={topic.id}
          title={pickLang(i18n.language, topic.title_it, topic.title_en)}
          onEditTopic={onEditTopic}
        />
      ) : (
        <Questions topicId={null} title={t("quiz.daily.title")} />
      )}
    </>
  );
}

export function QuizAdminPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const topics = useQuery({ queryKey: quizKeys.manageTopics(), queryFn: quizService.manageTopics });
  // undefined: closed; null: a new topic.
  const [editing, setEditing] = useState<QuizManagedTopic | null | undefined>(undefined);

  if (topics.isLoading) return <Spinner />;
  if (!topics.data) return <EmptyState>{t("common.loadError")}</EmptyState>;

  const wanted = params.get("topic");
  const open = topics.data.find((topic) => topic.id === wanted);

  return (
    <>
      {wanted === DAILY || open ? (
        <Detail
          topic={open}
          onBack={() => setParams({})}
          onEditTopic={() => setEditing(open)}
        />
      ) : (
        <TopicList
          topics={topics.data}
          onNew={() => setEditing(null)}
          onOpen={(id) => setParams({ topic: id ?? DAILY })}
        />
      )}
      {editing !== undefined && (
        <TopicModal
          topic={editing}
          nextPosition={topics.data.length}
          onClose={() => setEditing(undefined)}
          onRemoved={() => setParams({})}
        />
      )}
    </>
  );
}

function TopicList({
  topics,
  onNew,
  onOpen,
}: {
  topics: QuizManagedTopic[];
  onNew: () => void;
  onOpen: (id: UUID | null) => void;
}) {
  const { t, i18n } = useTranslation();
  const daily = useQuery({ queryKey: quizKeys.manageDaily(), queryFn: quizService.manageDaily });

  return (
    <Section
      title={t("admin.quiz")}
      actions={
        <Button className="sf-btn--sm" onClick={onNew}>
          {t("admin.quizAdmin.newTopic")}
        </Button>
      }
    >
      {topics.length === 0 && <EmptyState>{t("admin.quizAdmin.noTopics")}</EmptyState>}
      <ul className={styles.rows}>
        <li>
          <button type="button" className={styles.row} onClick={() => onOpen(null)}>
            <Sun size={20} aria-hidden="true" />
            <span className={styles.text}>
              {t("quiz.daily.title")}
              <span className="sf-muted">
                {t("admin.quizAdmin.dailyHint", { count: daily.data?.length ?? 0 })}
              </span>
            </span>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </li>
        {topics.map((topic) => {
          const Icon = QUIZ_ICONS[topic.icon];
          return (
            <li key={topic.id}>
              <button type="button" className={styles.row} onClick={() => onOpen(topic.id)}>
                <Icon size={20} aria-hidden="true" />
                <span className={styles.text}>
                  {pickLang(i18n.language, topic.title_it, topic.title_en)}
                  <span className="sf-muted">
                    {t("admin.quizAdmin.questions", { count: topic.total })}
                  </span>
                </span>
                {!topic.published && (
                  <span className="sf-badge">{t("admin.quizAdmin.draft")}</span>
                )}
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function Actions(props: { onEditTopic?: () => void; onNew: () => void }) {
  const { t } = useTranslation();
  return (
    <>
      {props.onEditTopic && (
        <Button variant="ghost" className="sf-btn--sm" onClick={props.onEditTopic}>
          {t("admin.quizAdmin.editTopic")}
        </Button>
      )}
      <Button className="sf-btn--sm" onClick={props.onNew}>
        {t("admin.quizAdmin.newQuestion")}
      </Button>
    </>
  );
}

/** A topic's questions, or the question-of-the-day pool when ``topicId`` is null. */
function Questions(props: { topicId: UUID | null; title: string; onEditTopic?: () => void }) {
  const { topicId, title, onEditTopic } = props;
  const { t } = useTranslation();
  const questions = useQuery({
    queryKey: topicId ? quizKeys.manageQuestions(topicId) : quizKeys.manageDaily(),
    queryFn: () =>
      topicId ? quizService.manageQuestions(topicId) : quizService.manageDaily(),
  });
  const [editing, setEditing] = useState<QuizQuestion | null | undefined>(undefined);
  const [removing, setRemoving] = useState<UUID | null>(null);
  const remove = useQuizWrite(quizService.removeQuestion, () => setRemoving(null));

  return (
    <Section
      title={title}
      actions={<Actions onEditTopic={onEditTopic} onNew={() => setEditing(null)} />}
    >
      {questions.isLoading && <Spinner />}
      {questions.isError && <EmptyState>{t("common.loadError")}</EmptyState>}
      {questions.data && (
        <QuestionList questions={questions.data} onEdit={setEditing} onRemove={setRemoving} />
      )}
      {editing !== undefined && (
        <QuestionModal
          topicId={topicId}
          question={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
      {removing && (
        <DeleteDialog
          message={t("admin.quizAdmin.deleteQuestion")}
          busy={remove.isPending}
          onConfirm={() => remove.mutate(removing)}
          onClose={() => setRemoving(null)}
        />
      )}
    </Section>
  );
}

function QuestionList(props: {
  questions: QuizQuestion[];
  onEdit: (question: QuizQuestion) => void;
  onRemove: (id: UUID) => void;
}) {
  const { t } = useTranslation();
  if (props.questions.length === 0) {
    return <EmptyState>{t("admin.quizAdmin.noQuestions")}</EmptyState>;
  }

  return (
    <ul className={styles.rows}>
      {props.questions.map((question) => (
        <QuestionRow
          key={question.id}
          question={question}
          onEdit={() => props.onEdit(question)}
          onRemove={() => props.onRemove(question.id)}
        />
      ))}
    </ul>
  );
}

function QuestionRow({
  question,
  onEdit,
  onRemove,
}: {
  question: QuizQuestion;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const { t, i18n } = useTranslation();
  const detail = [question.content_it.options[question.correct_index], question.source_ref];

  return (
    <li className={styles.row}>
      <span className={styles.text}>
        {pickLang(i18n.language, question.content_it, question.content_en).prompt}
        <span className="sf-muted">{detail.filter(Boolean).join(" · ")}</span>
      </span>
      {!question.published && <span className="sf-badge">{t("admin.quizAdmin.draft")}</span>}
      <Button
        variant="ghost"
        className="sf-btn--icon-sm"
        aria-label={t("common.edit")}
        onClick={onEdit}
      >
        <Pencil size={16} aria-hidden="true" />
      </Button>
      <Button
        variant="ghost"
        className="sf-btn--icon-sm sf-btn--icon-danger"
        aria-label={t("common.delete")}
        onClick={onRemove}
      >
        <Trash2 size={16} aria-hidden="true" />
      </Button>
    </li>
  );
}

